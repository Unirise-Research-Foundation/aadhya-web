/**
 * Core domain types for Project A (Lens) — aadhya-server & aadhya-web parity.
 * Owners: AB (Data & Contract), SRS (Scoring & Validity), ANA (Instrument).
 */

export type DomainCode = 'L' | 'LM' | 'S' | 'BK' | 'M' | 'IP' | 'IA' | 'N';

/** Fixed tie-break display order per Tech Spec §6.2. */
export const DOMAIN_ORDER: readonly DomainCode[] = [
  'L',
  'LM',
  'S',
  'BK',
  'M',
  'IP',
  'IA',
  'N',
] as const;

export type TrajectoryDomainCode =
  | 'lin'
  | 'log'
  | 'spa'
  | 'kin'
  | 'mus'
  | 'inter'
  | 'intra'
  | 'nat';

export const LENS_TO_TRAJECTORY_DOMAIN: Record<DomainCode, TrajectoryDomainCode> = {
  L: 'lin',
  LM: 'log',
  S: 'spa',
  BK: 'kin',
  M: 'mus',
  IP: 'inter',
  IA: 'intra',
  N: 'nat',
};

export type EbaAnchor = 'ENVIRONMENT' | 'BIODIVERSITY' | 'AGRICULTURE';

export type NepStage =
  | 'Foundational'
  | 'Preparatory'
  | 'Middle'
  | 'Secondary'
  | 'Post-Secondary';

export type LivelihoodStage = 'young' | 'getting_ready' | 'ready';

export type InstrumentFormat = 'TEXT' | 'PICTORIAL' | 'AUDIO' | 'OBSERVATION';

export type RespondentRole = 'SELF' | 'TEACHER' | 'PARENT' | 'FACILITATOR';

export type BandCode = 'GREEN' | 'YELLOW' | 'LIGHT_RED' | 'RED';

export type ResponseCode = 1 | 2 | 3 | 4 | 5;

export type LanguageCode = 'en' | 'mr' | 'kok';

export interface LocalizedText {
  en: string;
  mr?: string;
  kok?: string;
}

export interface InstrumentDefinition {
  code: string;
  version: string;
  respondentType: 'SELF' | 'OBSERVER';
  name: LocalizedText;
  languages: LanguageCode[];
  translationStatus?: Record<string, string>;
  itemsPerScreen: number;
  format: InstrumentFormat;
  respondents?: RespondentRole[];
  stages: NepStage[];
  maxPointsPerDomain: number;
  scoringRule?: string;
}

export interface DomainDefinition {
  code: DomainCode;
  name: LocalizedText;
}

export interface ResponseScaleEntry {
  code: ResponseCode;
  points: number;
  label: LocalizedText;
}

export interface BandDefinition {
  code: BandCode;
  minAvgCode: number;
  maxAvgCode: number;
  inclusiveMax: boolean;
  label: string;
  guidance: string;
  color?: string;
}

export interface InstrumentItem {
  itemKey: string;
  domainCode: DomainCode;
  ebaAnchor?: EbaAnchor | null;
  displayOrder: number;
  text: LocalizedText | string;
  stages?: NepStage[];
  format?: InstrumentFormat;
  inSessionSet?: boolean;
}

export interface DomainShadeNote {
  shade: string;
  domainCode: DomainCode;
  text: LocalizedText;
  status?: string;
  source?: string;
}

export interface InstrumentSeed {
  instrument: InstrumentDefinition;
  domains: DomainDefinition[];
  responseScale: ResponseScaleEntry[];
  bands: BandDefinition[];
  items: InstrumentItem[];
  sessionSet?: {
    status: string;
    purpose: string;
    itemKeys: string[];
  };
  shadeNotes?: {
    status: string;
    rule: string;
    notes: DomainShadeNote[];
  };
  samplePersonas?: {
    note: string;
    examples: string[];
  };
}

export type AnswerInput =
  | Record<string, ResponseCode | number | null | undefined>
  | Array<{ itemKey?: string; displayOrder?: number; responseCode: ResponseCode | number | null | undefined }>;

export interface ScoringOptions {
  /** Default false per Tech Spec §6.4 (throws 422 IncompleteAssessmentError). When true, skips unanswered items without penalty. */
  allowSkippedItems?: boolean;
  /** Default 12 per Build Guide §4.5 / Tech Spec §9.3. */
  mismatchPointThreshold?: number;
  /** Default 90 (%) for non-blocking straight-lining quality flag. */
  straightLineThresholdPct?: number;
  /** Default 'ZERO_FLOOR_V1'. */
  scoringRuleVersion?: string;
  /** Default 0.5 (unsureCount / answeredCount >= 0.5 flags LOW_OBSERVABILITY). */
  lowObservabilityUnsureRatio?: number;
  /** Default 1.5 (population SD of response codes >= 1.5 flags high contextual specificity). */
  highSpreadStdDevThreshold?: number;
  /** Default 5 (% points below 3rd-place pct cutoff flagged as nearTop3). */
  nearTop3PctMargin?: number;
}

export interface DomainScoreResult {
  code: DomainCode;
  points: number;
  maxPoints: number;
  pct: number;
  avgCode: number | null;
  band: BandCode | null;
  rank: number;
  inTop3: boolean;
  answeredCount: number;
  totalItems: number;
  unsureCount: number;
  observabilityPct: number;
  lowObservability: boolean;
  codeStdDev: number | null;
  highContextualSpecificity: boolean;
  nearTop3: boolean;
  bandPctMismatch: boolean;
}

export interface QualityFlags {
  straightLining: boolean;
  dominantCode: ResponseCode | null;
  dominantCodePct: number;
  allUnsure: boolean;
  skippedCount: number;
  missingDisplayOrders: number[];
  overallObservabilityPct: number;
  lowObservabilityDomains: DomainCode[];
  highSpreadDomains: DomainCode[];
  nearTop3Domains: DomainCode[];
  bandPctMismatchDomains: DomainCode[];
}

export interface ScoringResult {
  instrument: string;
  scoringRuleVersion: string;
  maxPointsPerDomain: number;
  domains: DomainScoreResult[];
  top3: DomainCode[];
  top3Tie: boolean;
  qualityFlags: QualityFlags;
}

export interface LensSource {
  role: RespondentRole;
  observerCode: string;
  completed: string;
  instrument: string;
  format: InstrumentFormat;
  nepStage: NepStage;
  language: LanguageCode;
  maxPoints: number;
  scores: Record<DomainCode, number>;
  pct: Record<DomainCode, number>;
  bands: Record<DomainCode, BandCode>;
  top3: DomainCode[];
  avgCodes?: Record<DomainCode, number>;
  observabilityPct?: Record<DomainCode, number>;
  qualityFlags?: QualityFlags;
}

export interface LensProfileOptions {
  mismatchPointThreshold?: number;
  patternMismatchPctThreshold?: number;
  elevationShiftPctThreshold?: number;
  roleWeights?: Partial<Record<RespondentRole, number>>;
  minObservabilityWeight?: number;
  straightLineWeightMultiplier?: number;
}

export interface WeightedCombinedSummary {
  pct: Record<DomainCode, number>;
  top3: DomainCode[];
  effectiveWeights: Record<DomainCode, Record<string, number>>;
}

export interface ElevationShiftEntry {
  pair: [string, string];
  shiftPct: number;
  flagged: boolean;
}

export interface PatternFlagEntry {
  domain: DomainCode;
  maxCenteredDiffPct: number;
  detail: string;
}

export interface ProfileCorrelationEntry {
  pair: [string, string];
  correlation: number | null;
}

export interface DiscrepancyAnalysis {
  raterMeans: Record<string, number>;
  elevationShifts: ElevationShiftEntry[];
  patternFlags: PatternFlagEntry[];
  profileCorrelations: ProfileCorrelationEntry[];
  classification:
    | 'single_source'
    | 'convergent'
    | 'elevation_shift_only'
    | 'contextual_divergence';
}

export interface CombinedLensSummary {
  points: Record<DomainCode, number>;
  pct: Record<DomainCode, number>;
  top3: DomainCode[];
  agreement: 'high' | 'medium' | 'low';
  flags: string[];
  weighted?: WeightedCombinedSummary;
  discrepancyAnalysis?: DiscrepancyAnalysis;
}

export interface LensProfile {
  studentId: string;
  profileDate: string;
  sources: LensSource[];
  combined: CombinedLensSummary | null;
}

export interface TrajectoryLensResult {
  code: string;
  date: string;
  instrumentVersion: string;
  nepStage: NepStage;
  format: string;
  respondent: string;
  max: number;
  scores: Record<DomainCode, number>;
}

export interface SharedStatementsResponse {
  instrument: string;
  set: 'full' | 'session';
  statements: Array<{
    itemKey: string;
    domainCode: DomainCode;
    ebaAnchor?: EbaAnchor | null;
    displayOrder: number;
    text: LocalizedText;
    stages: NepStage[];
    format: InstrumentFormat;
    inSessionSet: boolean;
  }>;
  shadeNotes: DomainShadeNote[];
}
