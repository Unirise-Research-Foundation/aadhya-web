import {
  AnswerInput,
  BandCode,
  BandDefinition,
  DOMAIN_ORDER,
  DomainCode,
  DomainScoreResult,
  InstrumentDefinition,
  InstrumentItem,
  QualityFlags,
  ResponseCode,
  ScoringOptions,
  ScoringResult,
} from '@/types/lens-instrument';

/**
 * Browser-safe frontend preview mirror of ScoringService (drop-in for aadhya-web/src/lib/mi-scoring.ts).
 * Zero Node.js imports; produces identical outputs to ScoringService on shared fixtures.
 * Owners: ANA (Frontend) & SRS (Scoring Parity).
 */

export const WEB_DEFAULT_BANDS: readonly BandDefinition[] = [
  {
    code: 'GREEN',
    minAvgCode: 1,
    maxAvgCode: 2,
    inclusiveMax: true,
    label: 'Strong',
    guidance: 'Dominant in EBA settings. Prioritise for pathway planning.',
  },
  {
    code: 'YELLOW',
    minAvgCode: 2,
    maxAvgCode: 3,
    inclusiveMax: true,
    label: 'Emerging',
    guidance: 'Emerging strength. Support with EBA activities; re-assess in 6 months.',
  },
  {
    code: 'LIGHT_RED',
    minAvgCode: 3,
    maxAvgCode: 4,
    inclusiveMax: true,
    label: 'Limited',
    guidance: 'Little seen so far. Try other settings or allow more time.',
  },
  {
    code: 'RED',
    minAvgCode: 4,
    maxAvgCode: 5,
    inclusiveMax: true,
    label: 'Not yet dominant',
    guidance: 'Not a leading area for now. Not a deficit; re-assess later.',
  },
];

export function pointsForCode(code: number): number {
  if (!Number.isInteger(code) || code < 1 || code > 5) {
    throw new RangeError(`Invalid responseCode ${code}; expected integer 1..5`);
  }
  return code === 5 ? 0 : 6 - code;
}

export function bandForAvgCode(
  avgCode: number,
  bands: readonly BandDefinition[] = WEB_DEFAULT_BANDS
): BandCode {
  for (const band of bands) {
    if (avgCode <= band.maxAvgCode + 1e-9) {
      return band.code;
    }
  }
  return bands[bands.length - 1].code;
}

export function computePreviewScore(params: {
  instrument: Pick<InstrumentDefinition, 'code' | 'version' | 'maxPointsPerDomain'>;
  items: readonly InstrumentItem[];
  answers: AnswerInput;
  bands?: readonly BandDefinition[];
  options?: ScoringOptions;
}): ScoringResult {
  const { instrument, items, answers, bands = WEB_DEFAULT_BANDS, options = {} } = params;
  const allowSkippedItems = options.allowSkippedItems ?? false;
  const straightLineThresholdPct = options.straightLineThresholdPct ?? 90;
  const scoringRuleVersion = options.scoringRuleVersion ?? 'ZERO_FLOOR_V1';
  const lowObservabilityUnsureRatio = options.lowObservabilityUnsureRatio ?? 0.5;
  const highSpreadStdDevThreshold = options.highSpreadStdDevThreshold ?? 1.5;
  const nearTop3PctMargin = options.nearTop3PctMargin ?? 5;
  const maxPointPerItem = 5;

  const byDisplayOrder = new Map<number, InstrumentItem>();
  const byItemKey = new Map<string, InstrumentItem>();
  for (const item of items) {
    byDisplayOrder.set(item.displayOrder, item);
    byItemKey.set(item.itemKey, item);
  }

  const answerMap = new Map<string, ResponseCode>();
  if (Array.isArray(answers)) {
    for (const entry of answers) {
      const key =
        entry.itemKey && byItemKey.has(entry.itemKey)
          ? entry.itemKey
          : entry.displayOrder !== undefined && byDisplayOrder.has(entry.displayOrder)
            ? byDisplayOrder.get(entry.displayOrder)!.itemKey
            : null;
      if (key && entry.responseCode !== null && entry.responseCode !== undefined) {
        const c = Number(entry.responseCode);
        pointsForCode(c);
        answerMap.set(key, c as ResponseCode);
      }
    }
  } else {
    for (const [k, v] of Object.entries(answers)) {
      if (v === null || v === undefined) continue;
      const key = byItemKey.has(k)
        ? k
        : Number.isInteger(Number(k)) && byDisplayOrder.has(Number(k))
          ? byDisplayOrder.get(Number(k))!.itemKey
          : null;
      if (key) {
        const c = Number(v);
        pointsForCode(c);
        answerMap.set(key, c as ResponseCode);
      }
    }
  }

  const missingDisplayOrders: number[] = [];
  const answeredCodes: ResponseCode[] = [];
  for (const item of items) {
    const code = answerMap.get(item.itemKey);
    if (code === undefined) {
      missingDisplayOrders.push(item.displayOrder);
    } else {
      answeredCodes.push(code);
    }
  }
  missingDisplayOrders.sort((a, b) => a - b);

  if (!allowSkippedItems && missingDisplayOrders.length > 0) {
    const err = new Error(
      `Assessment is incomplete; missing displayOrders: ${missingDisplayOrders.join(', ')}`
    ) as Error & { statusCode: number; code: string; missingDisplayOrders: number[] };
    err.statusCode = 422;
    err.code = 'INCOMPLETE';
    err.missingDisplayOrders = missingDisplayOrders;
    throw err;
  }

  const rawResults: Array<Omit<DomainScoreResult, 'rank' | 'inTop3' | 'nearTop3'>> =
    DOMAIN_ORDER.map((code) => {
      const domainItems = items.filter((it) => it.domainCode === code);
      let pts = 0;
      let codeSum = 0;
      let answeredCount = 0;
      let unsureCount = 0;
      const domainCodes: number[] = [];

      for (const item of domainItems) {
        const resp = answerMap.get(item.itemKey);
        if (resp !== undefined) {
          pts += pointsForCode(resp);
          codeSum += resp;
          answeredCount += 1;
          if (resp === 3) unsureCount += 1;
          domainCodes.push(resp);
        }
      }

      const domainMax = allowSkippedItems
        ? answeredCount * maxPointPerItem
        : domainItems.length > 0
          ? domainItems.length * maxPointPerItem
          : instrument.maxPointsPerDomain;

      const rawAvg = answeredCount > 0 ? codeSum / answeredCount : null;
      const avgCode = rawAvg !== null ? Math.round(rawAvg * 1000) / 1000 : null;
      const band = avgCode !== null ? bandForAvgCode(avgCode, bands) : null;
      const pct = domainMax > 0 ? Math.round((pts / domainMax) * 100) : 0;

      const observabilityPct =
        answeredCount > 0 ? Math.round(((answeredCount - unsureCount) / answeredCount) * 100) : 0;
      const lowObservability =
        answeredCount > 0 && unsureCount / answeredCount >= lowObservabilityUnsureRatio - 1e-9;

      let codeStdDev: number | null = null;
      if (rawAvg !== null && answeredCount > 0) {
        const variance =
          domainCodes.reduce((acc, c) => acc + Math.pow(c - rawAvg, 2), 0) / answeredCount;
        codeStdDev = Math.round(Math.sqrt(variance) * 1000) / 1000;
      }
      const highContextualSpecificity =
        codeStdDev !== null && codeStdDev >= highSpreadStdDevThreshold - 1e-9;

      const bandPctMismatch =
        band !== null && ((pct >= 70 && band !== 'GREEN') || (pct < 70 && band === 'GREEN'));

      return {
        code,
        points: pts,
        maxPoints: domainMax,
        pct,
        avgCode,
        band,
        answeredCount,
        totalItems: domainItems.length,
        unsureCount,
        observabilityPct,
        lowObservability,
        codeStdDev,
        highContextualSpecificity,
        bandPctMismatch,
      };
    });

  const sorted = rawResults.slice().sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return DOMAIN_ORDER.indexOf(a.code) - DOMAIN_ORDER.indexOf(b.code);
  });

  const thirdPlace = sorted[Math.min(2, sorted.length - 1)];
  const thirdPlacePoints = thirdPlace.points;
  const thirdPlacePct = thirdPlace.pct;
  let currentRank = 1;
  const ranked: DomainScoreResult[] = sorted.map((entry, idx) => {
    if (idx > 0 && entry.points < sorted[idx - 1].points) {
      currentRank = idx + 1;
    }
    const inTop3 = entry.points >= thirdPlacePoints;
    const nearTop3 = !inTop3 && thirdPlacePct - entry.pct <= nearTop3PctMargin;
    return {
      ...entry,
      rank: currentRank,
      inTop3,
      nearTop3,
    };
  });

  const top3 = ranked.filter((d) => d.inTop3).map((d) => d.code);
  const counts = new Map<ResponseCode, number>();
  for (const c of answeredCodes) counts.set(c, (counts.get(c) ?? 0) + 1);
  let dominantCode: ResponseCode | null = null;
  let maxCount = 0;
  for (const [c, n] of counts.entries()) {
    if (n > maxCount) {
      maxCount = n;
      dominantCode = c;
    }
  }
  const dominantCodePct =
    answeredCodes.length > 0 ? Math.round((maxCount / answeredCodes.length) * 1000) / 10 : 0;

  const inDomainOrder = (pred: (d: DomainScoreResult) => boolean): DomainCode[] => {
    const set = new Set(ranked.filter(pred).map((d) => d.code));
    return DOMAIN_ORDER.filter((c) => set.has(c));
  };
  const totalAnswered = ranked.reduce((s, d) => s + d.answeredCount, 0);
  const totalUnsure = ranked.reduce((s, d) => s + d.unsureCount, 0);

  const qualityFlags: QualityFlags = {
    straightLining: answeredCodes.length > 0 && dominantCodePct >= straightLineThresholdPct,
    dominantCode,
    dominantCodePct,
    allUnsure: answeredCodes.length > 0 && dominantCode === 3 && maxCount === answeredCodes.length,
    skippedCount: missingDisplayOrders.length,
    missingDisplayOrders,
    overallObservabilityPct:
      totalAnswered > 0 ? Math.round(((totalAnswered - totalUnsure) / totalAnswered) * 100) : 0,
    lowObservabilityDomains: inDomainOrder((d) => d.lowObservability),
    highSpreadDomains: inDomainOrder((d) => d.highContextualSpecificity),
    nearTop3Domains: inDomainOrder((d) => d.nearTop3),
    bandPctMismatchDomains: inDomainOrder((d) => d.bandPctMismatch),
  };

  return {
    instrument: `${instrument.code}@${instrument.version}`,
    scoringRuleVersion,
    maxPointsPerDomain: instrument.maxPointsPerDomain,
    domains: ranked,
    top3,
    top3Tie: top3.length > 3,
    qualityFlags,
  };
}
