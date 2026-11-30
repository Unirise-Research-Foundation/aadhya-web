import { z } from 'zod';
import { checkDigit } from '@/lib/lens-project-o';

/**
 * Zod schemas mirroring Tech Spec §7.3 DTOs and §7.1 / Build Guide §7.1 contracts.
 * Owner: AB (Data & Contract).
 */

export const domainCodeSchema = z.enum(['L', 'LM', 'S', 'BK', 'M', 'IP', 'IA', 'N']);
export const respondentRoleSchema = z.enum(['SELF', 'TEACHER', 'PARENT', 'FACILITATOR']);
export const languageCodeSchema = z.enum(['en', 'mr', 'kok']);
export const nepStageSchema = z.enum([
  'Foundational',
  'Preparatory',
  'Middle',
  'Secondary',
  'Post-Secondary',
]);
export const instrumentFormatSchema = z.enum(['TEXT', 'PICTORIAL', 'AUDIO', 'OBSERVATION']);
export const bandCodeSchema = z.enum(['GREEN', 'YELLOW', 'LIGHT_RED', 'RED']);

export const responseCodeSchema = z.number().int().min(1).max(5);

export const STUDENT_ID_REGEX = /^([A-Z]{2})-(\d{2})-([A-Z]{3})-(\d{5})-(\d)$/;

export const studentIdSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(STUDENT_ID_REGEX, 'Student ID must match STATE-RTO-SCHOOL-SERIAL-CHECK')
  .refine((id) => {
    const idx = id.lastIndexOf('-');
    return id.slice(idx + 1) === checkDigit(id.slice(0, idx));
  }, 'Student ID Luhn check digit is invalid');

export const startAssessmentDtoSchema = z
  .object({
    instrumentCode: z.string().min(1).max(32),
    subjectPersonId: z.string().min(1),
    subjectStudentId: studentIdSchema.optional(),
    respondentRole: respondentRoleSchema,
    observerCode: z.string().trim().min(1).max(16),
    language: languageCodeSchema.default('en'),
    schoolName: z.string().trim().max(120).optional(),
    nepStage: nepStageSchema.optional(),
  })
  .strict();

export const submitAnswerDtoSchema = z
  .object({
    assessmentId: z.string().min(1),
    activityId: z.string().min(1),
    responseCode: responseCodeSchema,
  })
  .strict();

export const completeAssessmentDtoSchema = z
  .object({
    assessmentId: z.string().min(1),
  })
  .strict();

const domainNumberRecordSchema = z.object({
  L: z.number(),
  LM: z.number(),
  S: z.number(),
  BK: z.number(),
  M: z.number(),
  IP: z.number(),
  IA: z.number(),
  N: z.number(),
});

const domainBandRecordSchema = z.object({
  L: bandCodeSchema,
  LM: bandCodeSchema,
  S: bandCodeSchema,
  BK: bandCodeSchema,
  M: bandCodeSchema,
  IP: bandCodeSchema,
  IA: bandCodeSchema,
  N: bandCodeSchema,
});

export const lensSourceSchema = z.object({
  role: respondentRoleSchema,
  observerCode: z.string().min(1).max(16),
  completed: z.string().min(1),
  instrument: z.string().min(1),
  format: instrumentFormatSchema,
  nepStage: nepStageSchema,
  language: languageCodeSchema,
  maxPoints: z.number().int().positive(),
  scores: domainNumberRecordSchema,
  pct: domainNumberRecordSchema,
  bands: domainBandRecordSchema,
  top3: z.array(domainCodeSchema).min(1),
  observabilityPct: domainNumberRecordSchema.optional(),
});

const weightedCombinedSchema = z.object({
  pct: domainNumberRecordSchema,
  top3: z.array(domainCodeSchema).min(1),
  effectiveWeights: z.object({
    L: z.record(z.number().min(0).max(1)),
    LM: z.record(z.number().min(0).max(1)),
    S: z.record(z.number().min(0).max(1)),
    BK: z.record(z.number().min(0).max(1)),
    M: z.record(z.number().min(0).max(1)),
    IP: z.record(z.number().min(0).max(1)),
    IA: z.record(z.number().min(0).max(1)),
    N: z.record(z.number().min(0).max(1)),
  }),
});

const discrepancyAnalysisSchema = z.object({
  raterMeans: z.record(z.number().min(0).max(100)),
  elevationShifts: z.array(
    z.object({
      pair: z.tuple([z.string(), z.string()]),
      shiftPct: z.number().min(-100).max(100),
      flagged: z.boolean(),
    })
  ),
  patternFlags: z.array(
    z.object({
      domain: domainCodeSchema,
      maxCenteredDiffPct: z.number().min(0).max(200),
      detail: z.string(),
    })
  ),
  profileCorrelations: z.array(
    z.object({
      pair: z.tuple([z.string(), z.string()]),
      correlation: z.number().min(-1).max(1).nullable(),
    })
  ),
  classification: z.enum([
    'single_source',
    'convergent',
    'elevation_shift_only',
    'contextual_divergence',
  ]),
});

export const lensProfileSchema = z.object({
  studentId: studentIdSchema,
  profileDate: z.string().min(1),
  sources: z.array(lensSourceSchema),
  combined: z
    .object({
      points: domainNumberRecordSchema,
      pct: domainNumberRecordSchema,
      top3: z.array(domainCodeSchema).min(1),
      agreement: z.enum(['high', 'medium', 'low']),
      flags: z.array(z.string()),
      weighted: weightedCombinedSchema.optional(),
      discrepancyAnalysis: discrepancyAnalysisSchema.optional(),
    })
    .nullable(),
});

export const trajectoryLensResultSchema = z.object({
  code: z.string().min(1),
  date: z.string().min(1),
  instrumentVersion: z.string().min(1),
  nepStage: nepStageSchema,
  format: z.string().min(1),
  respondent: z.string().min(1),
  max: z.number().int().positive(),
  scores: domainNumberRecordSchema,
});
