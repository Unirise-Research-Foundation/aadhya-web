import { LivelihoodStage, NepStage } from '@/types/lens-instrument';

/**
 * Project O (Every Child Counts) contract helpers:
 * Luhn base-36 Student ID validation, NEP/livelihood stage computation, and ASSESSMENT consent gating.
 * Exact parity with Every_Child_Counts_Reference_Model.js & Lens_Questionnaire_Prototype.html.
 * Owner: AB (Data & Consent).
 */

export const ID_FORMAT_REGEX = /^([A-Z]{2})-(\d{2})-([A-Z]{3})-(\d{5})-(\d)$/;

export class ConsentRequiredError extends Error {
  public readonly statusCode = 403;
  public readonly code = 'CONSENT_REQUIRED';

  constructor(message: string) {
    super(message);
    this.name = 'ConsentRequiredError';
  }
}

/**
 * Computes the Luhn check digit over STATE-RTO-SCHOOL-SERIAL with letters read in base 36 (A=10..Z=35).
 */
export function checkDigit(body: string): string {
  const digits = body
    .replace(/[^0-9A-Z]/gi, '')
    .toUpperCase()
    .split('')
    .map((c) => parseInt(c, 36).toString())
    .join('');

  let total = 0;
  digits
    .split('')
    .reverse()
    .forEach((ch, i) => {
      let n = Number(ch);
      if (i % 2 === 0) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      total += n;
    });

  return String((10 - (total % 10)) % 10);
}

export interface ParsedStudentId {
  state: string;
  rto: string;
  school: string;
  serial: number;
  check: string;
}

export function parseStudentId(id: string): ParsedStudentId | null {
  const m = ID_FORMAT_REGEX.exec(String(id).trim().toUpperCase());
  if (!m) return null;
  return {
    state: m[1],
    rto: `${m[1]}-${m[2]}`,
    school: m[3],
    serial: Number(m[4]),
    check: m[5],
  };
}

export function validateStudentId(rawId: string): {
  ok: boolean;
  errors: string[];
  parts: ParsedStudentId | null;
} {
  const id = String(rawId).trim().toUpperCase();
  const parts = parseStudentId(id);
  if (!parts) {
    return {
      ok: false,
      errors: ['Not in the format STATE-RTO-SCHOOL-SERIAL-CHECK, e.g. GA-05-DEM-00107-1'],
      parts: null,
    };
  }
  const errors: string[] = [];
  const body = id.slice(0, id.lastIndexOf('-'));
  const expected = checkDigit(body);
  if (expected !== parts.check) {
    errors.push(`Check digit should be ${expected}: a character is mistyped`);
  }
  if (parts.serial === 0) {
    errors.push('Serial 00000 is never issued');
  }
  return { ok: errors.length === 0, errors, parts };
}

export function computeStages(
  birthYear: number,
  schoolYear = 2026
): { age: number; nepStage: NepStage; livelihoodStage: LivelihoodStage } {
  const age = schoolYear - birthYear;
  const nepStage: NepStage =
    age < 8
      ? 'Foundational'
      : age < 11
        ? 'Preparatory'
        : age < 14
          ? 'Middle'
          : age < 18
            ? 'Secondary'
            : 'Post-Secondary';
  const livelihoodStage: LivelihoodStage =
    age < 14 ? 'young' : age < 18 ? 'getting_ready' : 'ready';
  return { age, nepStage, livelihoodStage };
}

export interface ConsentRecord {
  studentId: string;
  school?: string;
  scopes?: string[];
  sample?: boolean;
  withdrawnAt?: string | null;
}

const REQUIRED_ASSESSMENT_SCOPES = new Set(['ASSESSMENT', 'MI_OBSERVER_ASSESSMENT']);

/**
 * Enforces Project O ASSESSMENT / MI_OBSERVER_ASSESSMENT consent (Tech Spec §10.3).
 * Synthetic DEM records with `sample: true` are permitted for demonstration runs.
 */
export function assertAssessmentConsent(record: ConsentRecord | null | undefined): {
  allowed: true;
  isSample: boolean;
} {
  if (!record) {
    throw new ConsentRequiredError('No consent record found for student');
  }
  if (record.withdrawnAt) {
    throw new ConsentRequiredError(`Consent for ${record.studentId} was withdrawn at ${record.withdrawnAt}`);
  }
  const idCheck = validateStudentId(record.studentId);
  if (!idCheck.ok) {
    throw new ConsentRequiredError(`Invalid student ID for consent: ${idCheck.errors.join('; ')}`);
  }

  const isDem = idCheck.parts?.school === 'DEM' || record.school === 'DEM';
  if (isDem && record.sample === true) {
    return { allowed: true, isSample: true };
  }

  const scopes = record.scopes ?? [];
  const hasScope = scopes.some((s) => REQUIRED_ASSESSMENT_SCOPES.has(s));
  if (!hasScope) {
    throw new ConsentRequiredError(
      `Student ${record.studentId} lacks active ASSESSMENT or MI_OBSERVER_ASSESSMENT consent`
    );
  }

  return { allowed: true, isSample: false };
}
