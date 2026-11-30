import { describe, expect, it } from 'vitest'
import {
  DOMAIN_ORDER,
  InstrumentDefinition,
  InstrumentItem,
} from '@/types/lens-instrument'
import {
  bandForAvgCode,
  computePreviewScore,
  pointsForCode,
} from '@/lib/mi-scoring'
import {
  startAssessmentDtoSchema,
  studentIdSchema,
} from '@/schemas/lens-assessment'

function make64Items(): InstrumentItem[] {
  const items: InstrumentItem[] = []
  let order = 1
  for (const domainCode of DOMAIN_ORDER) {
    for (let i = 1; i <= 8; i++) {
      items.push({
        itemKey: `MI_${domainCode}_${i}`,
        displayOrder: order++,
        domainCode,
        text: { en: `${domainCode} item ${i}` },
      })
    }
  }
  return items
}

const TEST_INSTRUMENT: InstrumentDefinition = {
  code: 'MI_SELF',
  version: '1.0',
  respondentType: 'SELF',
  name: { en: 'Multiple Intelligences Self' },
  languages: ['en', 'mr', 'kok'],
  itemsPerScreen: 5,
  format: 'TEXT',
  stages: ['Middle', 'Secondary'],
  maxPointsPerDomain: 40,
  scoringRule: 'ZERO_FLOOR_V1',
}

describe('Lens ZERO_FLOOR_V1 preview scoring and Zod schemas', () => {
  const items = make64Items()

  it('maps responseCode 1..5 with ZERO_FLOOR_V1 (5 -> 0, 1 -> 5)', () => {
    expect(pointsForCode(1)).toBe(5)
    expect(pointsForCode(2)).toBe(4)
    expect(pointsForCode(3)).toBe(3)
    expect(pointsForCode(4)).toBe(2)
    expect(pointsForCode(5)).toBe(0)
    expect(bandForAvgCode(1.5)).toBe('GREEN')
    expect(bandForAvgCode(4.5)).toBe('RED')
  })

  it('computes 0% RED for all-5 and flags straight-lining', () => {
    const answers = Object.fromEntries(items.map(i => [i.itemKey, 5]))
    const res = computePreviewScore({
      instrument: TEST_INSTRUMENT,
      items,
      answers,
    })
    expect(res.domains.every(d => d.points === 0 && d.pct === 0 && d.band === 'RED')).toBe(true)
    expect(res.qualityFlags.straightLining).toBe(true)
  })

  it('validates Project O Student ID Luhn check digit and StartAssessmentDto', () => {
    expect(studentIdSchema.safeParse('GA-05-DEM-00107-1').success).toBe(true)
    expect(studentIdSchema.safeParse('GA-05-DEM-00107-9').success).toBe(false)
    const dto = startAssessmentDtoSchema.safeParse({
      instrumentCode: 'MI_SELF',
      subjectPersonId: 'person-1',
      subjectStudentId: 'GA-05-DEM-00107-1',
      respondentRole: 'SELF',
      observerCode: 'SELF',
      language: 'en',
    })
    expect(dto.success).toBe(true)
  })
})
