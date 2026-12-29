import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LensAssessment from '../person/LensAssessment'
import StudentGate from '@/components/auth/StudentGate'
import { StudentContext } from '@/contexts/StudentContext'
import { ApiError } from '@/lib/axios'
import { authService } from '@/services/authService'
import { educatorApi } from '@/services/educatorApi'
import { lensApi } from '@/services/lensApi'
import { render } from '@/test/utils'

vi.mock('@/services/authService')
vi.mock('@/services/educatorApi')
vi.mock('@/services/lensApi')

const student = {
  id: 's1',
  name: 'Asha',
  username: 'asha',
  yob: 2012,
  role: 'STUDENT',
  createdAt: '',
}
const item = (n: number, text: string) => ({
  itemKey: `EBA_N_${n}`,
  domainCode: 'N' as const,
  ebaAnchor: null,
  displayOrder: n,
  text,
})
const results = (score?: number) => ({
  scoringModel: 'EVIDENCE_STEP' as const,
  results: [
    {
      legacyKey: 'NATURALISTIC',
      band: 'GREEN',
      bandLabel: 'Strong',
      guidance: 'Strong note',
      top3: true,
      score,
    },
  ],
})
const open = (about: typeof student | null) =>
  render(
    <StudentContext.Provider value={about}>
      <LensAssessment />
    </StudentContext.Provider>
  )
const agree = async () =>
  (await screen.findAllByRole('button', { name: 'Completely agree' }))[1]

describe('Lens page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(authService.getUser).mockReturnValue(student)
    vi.mocked(lensApi.submitAnswer).mockResolvedValue(undefined)
    vi.mocked(lensApi.fetchMyAnswers).mockResolvedValue([])
    vi.mocked(lensApi.fetchInstrument).mockResolvedValue({
      instrument: {
        code: 'EBA_OBS',
        version: '1.0.0',
        respondentType: 'OBSERVER',
        name: { en: 'EBA Observer' },
        languages: ['en', 'mr', 'kok'],
        itemsPerScreen: 8,
        format: 'TEXT',
        stages: ['Secondary'],
        maxPointsPerDomain: 40,
      },
      language: 'en',
      requestedLocale: 'en',
      domains: [{ code: 'N', name: 'Naturalist' }],
      responseScale: [
        { code: 1, points: 5, label: 'Completely agree' },
        { code: 5, points: 0, label: 'Completely disagree' },
      ],
      bands: [],
      items: [item(1, 'Notices plants'), item(2, 'Sorts seeds')],
    })
    // Not in the order of the statements
    vi.mocked(lensApi.fetchQuestions).mockResolvedValue([
      { id: 'act-2', itemKey: 'EBA_N_2' },
      { id: 'act-1', itemKey: 'EBA_N_1' },
    ])
  })

  it("saves a teacher's answer about the student and shows number and band", async () => {
    const user = userEvent.setup()
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue(results(77.3))
    open(student)

    await user.click(await agree())
    expect(lensApi.submitAnswer).toHaveBeenCalledWith('act-2', 1, 's1')
    expect(await screen.findByText('1 of 2 answered')).toBeInTheDocument()
    expect(await agree()).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText(/77 · Strong/)).toBeInTheDocument()
  })

  it('shows a student their band without a number', async () => {
    const user = userEvent.setup()
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue(results())
    open(null)

    await user.click(await agree())
    expect(lensApi.submitAnswer).toHaveBeenCalledWith('act-2', 1, undefined)
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText('Strong note')).toBeInTheDocument()
    expect(educatorApi.fetchLensResults).toHaveBeenCalledWith('s1')
    expect(screen.queryByText(/·|undefined/)).toBeNull()
  })

  it('never shows a parent the numbers cached for a teacher on the same tab', async () => {
    const user = userEvent.setup()
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const signedInAs = (id: string, role: string) => {
      vi.mocked(authService.getUser).mockReturnValue({ ...student, id, role })
      sessionStorage.setItem(`chosen-student-${id}`, 's1')
    }
    vi.mocked(educatorApi.fetchMyChildren).mockResolvedValue([
      { ...student, hasAccess: true },
    ])
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue(results(77.3))
    signedInAs('t1', 'TEACHER')
    const teacher = render(
      <QueryClientProvider client={client}>
        <StudentGate answering>old page</StudentGate>
      </QueryClientProvider>
    )
    await screen.findByText('old page')
    await vi.waitFor(() => expect(client.isFetching()).toBe(0))
    teacher.unmount()

    // The parent's own results are still loading
    vi.mocked(educatorApi.fetchLensResults).mockReturnValue(
      new Promise(() => {})
    )
    signedInAs('p1', 'PARENT')
    render(
      <QueryClientProvider client={client}>
        <StudentGate answering='new-scoring'>
          <LensAssessment />
        </StudentGate>
      </QueryClientProvider>
    )
    await user.click(await agree())
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(await screen.findByText('Loading results...')).toBeInTheDocument()
    expect(screen.queryByText(/77/)).toBeNull()
  })

  it('says the answers wait for the switch while the old scoring is on', async () => {
    const user = userEvent.setup()
    vi.mocked(educatorApi.fetchLensResults).mockResolvedValue({
      ...results(55),
      scoringModel: 'LEGACY_SUM',
    })
    open(student)
    await user.click(await agree())
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(
      await screen.findByText(/Results appear once URF switches it on/)
    ).toBeInTheDocument()
    expect(screen.queryByText(/55/)).toBeNull()
  })

  it('does not mark an answer that was not saved', async () => {
    const user = userEvent.setup()
    vi.mocked(lensApi.submitAnswer).mockRejectedValue(
      new ApiError('No access to this student', { status: 403 })
    )
    open(student)
    await user.click(await agree())
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This answer was not saved: No access to this student'
    )
    expect(await agree()).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Finish' })).toBeDisabled()
  })

  it('saves quick clicks one after the other, so the last one counts', async () => {
    const user = userEvent.setup()
    let finishFirst = () => {}
    vi.mocked(lensApi.submitAnswer).mockReturnValueOnce(
      new Promise(resolve => {
        finishFirst = () => resolve(undefined)
      })
    )
    open(student)
    await user.click(await agree())
    const disagree = screen.getAllByRole('button', {
      name: 'Completely disagree',
    })[1]
    await user.click(disagree)
    expect(lensApi.submitAnswer).toHaveBeenCalledTimes(1)

    finishFirst()
    await vi.waitFor(() =>
      expect(disagree).toHaveAttribute('aria-pressed', 'true')
    )
    expect(vi.mocked(lensApi.submitAnswer).mock.calls.map(c => c[1])).toEqual([
      1, 5,
    ])
  })

  it('shows the answers saved before the page was opened', async () => {
    vi.mocked(lensApi.fetchMyAnswers).mockResolvedValue([
      // A session note, then the newest answer first
      { activityId: null, responseData: {} },
      { activityId: 'act-2', responseData: { optionValue: 1 } },
      { activityId: 'act-2', responseData: { optionValue: 5 } },
      { activityId: 'another-sheet', responseData: { optionValue: 1 } },
    ])
    open(student)
    expect(await screen.findByText('1 of 2 answered')).toBeInTheDocument()
    expect(await agree()).toHaveAttribute('aria-pressed', 'true')
    expect(lensApi.fetchMyAnswers).toHaveBeenCalledWith('s1')
    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled()
  })

  it('says so when the saved answers do not load', async () => {
    vi.mocked(lensApi.fetchMyAnswers).mockRejectedValue(new Error('No network'))
    open(student)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your saved answers could not be loaded: No network'
    )
  })

  it('refuses to open when a statement has no stored question', async () => {
    vi.mocked(lensApi.fetchQuestions).mockResolvedValue([])
    open(student)
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/)
  })
})
