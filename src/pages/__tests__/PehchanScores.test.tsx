import type { ComponentType, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { render } from '@/test/utils'
import { StudentContext } from '@/contexts/StudentContext'
import { ApiError } from '@/lib/axios'
import Dashboard from '@/pages/person/pehchan/Dashboard'
import Intelligence from '@/pages/person/pehchan/Intelligence'
import Physical from '@/pages/person/pehchan/Physical'
import Stats from '@/pages/person/pehchan/Stats'
import CareersOverview from '@/pages/person/pehchan/careers/CareersOverview'
import IntelligenceSkills from '@/pages/person/pehchan/careers/IntelligenceSkills'
import NsqfRoles from '@/pages/person/pehchan/careers/NsqfRoles'
import SkillsVocations from '@/pages/person/pehchan/careers/SkillsVocations'
import AllStrengths from '@/pages/person/pehchan/plan/AllStrengths'
import IntelligenceProfile from '@/pages/person/pehchan/plan/IntelligenceProfile'
import LearningStyles from '@/pages/person/pehchan/plan/LearningStyles'
import PlanOverview from '@/pages/person/pehchan/plan/PlanOverview'
import TopStrengths from '@/pages/person/pehchan/plan/TopStrengths'
import { useIntelligenceScores } from '@/hooks/useProfileScores'
import { getTopIntelligences } from '@/lib/mi-scoring'
import { activitiesApi } from '@/services/activitiesApi'
import { authService } from '@/services/authService'
import { educatorApi, type LensBand } from '@/services/educatorApi'
import type { DotData } from '@/types/dot'

vi.mock('@/services/activitiesApi')
vi.mock('@/services/authService')
vi.mock('@/services/educatorApi')
// The real one picks what to show by measured size, which is 0 here
vi.mock('@/components/dots/Dot', () => ({
  Dot: ({ data }: { data: DotData }) => (
    <div>
      <p>{data.smallText}</p>
      {[data.largeText ?? []].flat().map(t => (
        <p key={t}>{t}</p>
      ))}
      {data.media as ReactNode}
    </div>
  ),
}))
const { draw } = vi.hoisted(() => ({
  draw: vi.fn(async (_id: string, _diagram: string) => ({
    svg: '<svg></svg>',
  })),
}))
vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: draw } }))

const student = {
  id: 's1',
  name: 'Asha',
  username: 'asha',
  yob: 2012,
  role: 'STUDENT',
  createdAt: '',
}
const band = (
  legacyKey: string,
  name: string,
  bandLabel: string,
  score?: number
): LensBand => ({
  legacyKey,
  band: name,
  bandLabel,
  guidance: `${bandLabel} note`,
  top3: name !== 'UNDER_RESEARCH',
  score,
})
const results = (score?: number) => [
  band('LINGUISTIC', 'UNDER_RESEARCH', 'Under Research'),
  band('MUSICAL', 'GREEN', 'Strong', score),
  band('SPATIAL', 'RED', 'Not yet dominant', score && 23),
]

const physicalResults = (vision?: number) => ({
  scoringModel: 'EVIDENCE_STEP' as const,
  results: [
    ['vision', 'YELLOW', 'Emerging', vision],
    ['hearing', 'GREEN', 'Strong', vision && 88],
    ['movement', 'UNDER_RESEARCH', 'Under Research', vision && null],
  ].map(([attribute, name, bandLabel, score]) => ({
    attribute: attribute as string,
    band: name as string,
    bandLabel: bandLabel as string,
    guidance: `${bandLabel} physical note`,
    score: score as number | null | undefined,
  })),
})

const showsScores = [
  ['dashboard', Dashboard],
  ['stats', Stats],
  ['all strengths', AllStrengths],
  ['full profile', IntelligenceProfile],
  ['top strengths', TopStrengths],
  ['intelligence', Intelligence],
] as const
const usesStrengths = [
  ['plan overview', PlanOverview],
  ['learning styles', LearningStyles],
  ['careers overview', CareersOverview],
  ['skills', IntelligenceSkills],
  ['vocations', SkillsVocations],
  ['roles', NsqfRoles],
] as const

const open = (Page: ComponentType, forStudent = false) =>
  render(
    <StudentContext.Provider value={forStudent ? student : null}>
      <Page />
    </StudentContext.Provider>
  )
const drawn = () => draw.mock.calls.map(([, diagram]) => diagram).join('\n')

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(authService.getUser).mockReturnValue(student)
  vi.mocked(activitiesApi.fetchMyResponses).mockResolvedValue([])
  vi.mocked(activitiesApi.fetchIntelligences).mockResolvedValue({
    intelligences: { musical: 71, linguistic: 62, spatial: 53 },
  })
  vi.mocked(educatorApi.fetchPhysicalResults).mockResolvedValue(
    physicalResults()
  )
})

const newScoring = (score?: number) => {
  const refused = new ApiError('Scores are not shown here', { status: 403 })
  vi.mocked(activitiesApi.fetchIntelligences).mockRejectedValue(refused)
  vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
    scoringModel: 'EVIDENCE_STEP',
    results: results(score),
  })
}

describe('new scoring', () => {
  it.each(showsScores)(
    '%s: bands, no chart, for a student',
    async (_n, Page) => {
      newScoring()
      open(Page)
      expect((await screen.findAllByText('Strong note'))[0]).toBeInTheDocument()
      expect(educatorApi.fetchLensResults).toHaveBeenCalledWith('s1')
      expect(draw).not.toHaveBeenCalled()
    }
  )

  it.each(showsScores)(
    '%s: number and band for a teacher',
    async (_n, Page) => {
      newScoring(77.3)
      open(Page, true)
      expect((await screen.findAllByText(/77 · Strong/))[0]).toBeInTheDocument()
      expect(activitiesApi.fetchIntelligences).not.toHaveBeenCalled()
    }
  )

  it.each(usesStrengths)('%s: uses only clear strengths', async (_n, Page) => {
    newScoring()
    open(Page)
    await waitFor(() => expect(draw).toHaveBeenCalled())
    expect(drawn()).not.toMatch(/Linguistic|Spatial/i)
  })

  it.each([...usesStrengths, ...showsScores.slice(4, 5)])(
    '%s: says so when no strength is clear yet',
    async (_n, Page) => {
      newScoring()
      vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
        scoringModel: 'EVIDENCE_STEP',
        results: results().slice(0, 1),
      })
      open(Page)
      expect(
        (await screen.findAllByText(/^No clear strengths yet/))[0]
      ).toBeInTheDocument()
      expect(draw).not.toHaveBeenCalled()
    }
  )

  it('shows a student the three physical bands and no number', async () => {
    newScoring()
    open(Physical)
    expect(
      (await screen.findAllByText('Emerging physical note'))[0]
    ).toBeInTheDocument()
    expect(educatorApi.fetchPhysicalResults).toHaveBeenCalledWith('s1')
    expect(screen.queryByText(/·/)).toBeNull()
    expect(screen.getAllByText('Hearing')[0]).toBeInTheDocument()
    // No band, so no page either
    expect(screen.queryByText('Speech')).toBeNull()
  })

  it('shows a teacher the physical number and band', async () => {
    newScoring(77.3)
    vi.mocked(educatorApi.fetchPhysicalResults).mockResolvedValue(
      physicalResults(64)
    )
    open(Physical, true)
    expect((await screen.findAllByText(/64 · Emerging/))[0]).toBeInTheDocument()
  })

  it.each([
    ['dashboard', Dashboard],
    ['stats', Stats],
    ['full profile', IntelligenceProfile],
  ])('%s: names the physical bands', async (_n, Page) => {
    newScoring()
    open(Page)
    expect(
      (
        await screen.findAllByText(
          'Physical: Vision (Emerging), Hearing (Strong), Movement (Under Research).'
        )
      )[0]
    ).toBeInTheDocument()
  })

  it('orders bands from strong to weak and never calls Limited a strength', async () => {
    newScoring()
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
      scoringModel: 'EVIDENCE_STEP',
      results: [
        band('SPATIAL', 'LIGHT_RED', 'Limited'),
        band('MUSICAL', 'YELLOW', 'Emerging'),
        band('LINGUISTIC', 'GREEN', 'Strong'),
      ],
    })
    open(AllStrengths)
    const notes = await screen.findAllByText(/^(Limited|Emerging|Strong) note$/)
    expect(notes.map(n => n.textContent)).toEqual([
      'Strong note',
      'Emerging note',
      'Limited note',
    ])
    expect(
      screen.getByText('Your clearest strengths so far: Linguistic, Musical.')
    ).toBeInTheDocument()
  })

  it('puts a strong area before an emerging one when there are no numbers', async () => {
    newScoring()
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
      scoringModel: 'EVIDENCE_STEP',
      results: [
        band('SPATIAL', 'YELLOW', 'Emerging'),
        band('MUSICAL', 'GREEN', 'Strong'),
      ],
    })
    const Ranked = () => {
      const { data } = useIntelligenceScores()
      return getTopIntelligences(data?.ranking ?? {}).map(t => (
        <p key={t.domain}>{t.domain}</p>
      ))
    }
    open(Ranked)
    const names = await screen.findAllByText(/MUSICAL|SPATIAL/)
    expect(names.map(n => n.textContent)).toEqual(['MUSICAL', 'SPATIAL'])
  })

  it('names the best physical area for someone who sees bands only', async () => {
    newScoring()
    open(Stats)
    expect(
      await screen.findByText('Hearing is your strongest physical area.')
    ).toBeInTheDocument()
  })

  it.each([
    ['physical', Physical],
    ['stats', Stats],
  ])('%s: asks for new results each time it opens', async (_n, Page) => {
    newScoring()
    // Keeps results for 5 minutes, as in the app
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
    })
    const visit = async () => {
      const page = render(
        <QueryClientProvider client={client}>
          <Page />
        </QueryClientProvider>
      )
      await screen.findAllByText(/^Physical: |Emerging physical note/)
      await waitFor(() => expect(client.isFetching()).toBe(0))
      page.unmount()
    }
    await visit()
    vi.clearAllMocks()
    newScoring()
    await visit()
    expect(educatorApi.fetchPhysicalResults).toHaveBeenCalledTimes(1)
    expect(
      Page === Physical
        ? activitiesApi.fetchMyResponses
        : educatorApi.fetchLensResults
    ).toHaveBeenCalledTimes(1)
  })

  it('shows one area as its band', async () => {
    newScoring()
    render(
      <Routes>
        <Route
          path='/pehachan/intelligence/:attribute'
          element={<Intelligence />}
        />
      </Routes>,
      { initialEntries: ['/pehachan/intelligence/musical'] }
    )
    expect((await screen.findAllByText('Strong note'))[0]).toBeInTheDocument()
    expect(screen.queryByText(/score is/)).toBeNull()
  })
})

describe('old scoring', () => {
  it.each([...showsScores, ...usesStrengths])(
    '%s: still draws the chart for a student',
    async (_n, Page) => {
      open(Page)
      if (Page === Stats) {
        expect((await screen.findAllByText('71'))[0]).toBeInTheDocument()
      } else {
        await waitFor(() => expect(draw).toHaveBeenCalled())
        // The roles chart names jobs, not intelligences
        if (Page !== NsqfRoles) expect(drawn()).toMatch(/Musical/i)
      }
      expect(educatorApi.fetchLensResults).not.toHaveBeenCalled()
    }
  )

  it.each([
    ['dashboard', Dashboard],
    ['stats', Stats],
    ['full profile', IntelligenceProfile],
  ])('%s: calls no physical area strong without a band', async (_n, Page) => {
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
      scoringModel: 'LEGACY_SUM',
      results: ['MUSICAL', 'SPATIAL', 'LINGUISTIC'].map(key =>
        band(key, 'UNDER_RESEARCH', 'Under Research', 71)
      ),
    })
    vi.mocked(educatorApi.fetchPhysicalResults).mockResolvedValue({
      scoringModel: 'LEGACY_SUM',
      results: ['vision', 'hearing', 'movement'].map(attribute => ({
        attribute,
        band: 'UNDER_RESEARCH',
        bandLabel: 'Under Research',
        guidance: '',
        score: 55,
      })),
    })
    open(Page, true)
    await screen.findAllByText(/^Physical: Vision \(Under Research\)/)
    expect(
      screen.queryByText(/strongest physical|On the physical side/)
    ).toBeNull()
  })

  it('draws the chosen student for a teacher and refuses a parent', async () => {
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
      scoringModel: 'LEGACY_SUM',
      results: [band('MUSICAL', 'UNDER_RESEARCH', 'Under Research', 71)],
    })
    const teacher = open(Dashboard, true)
    await waitFor(() => expect(drawn()).toMatch(/Intelligence\{71\}/))
    teacher.unmount()

    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
      scoringModel: 'LEGACY_SUM',
      results: [band('MUSICAL', 'UNDER_RESEARCH', 'Under Research')],
    })
    open(Dashboard, true)
    expect(
      (await screen.findAllByText(/not shown to parents/))[0]
    ).toBeInTheDocument()
  })
})
