import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, Route, Routes } from 'react-router-dom'
import { render } from '@/test/utils'
import { ApiError } from '@/lib/axios'
import AssessmentActivities from '@/pages/educator/AssessmentActivities'
import Assessments from '@/pages/educator/Assessments'
import ChildProfile from '@/pages/educator/ChildProfile'
import { authService } from '@/services/authService'
import { educatorApi } from '@/services/educatorApi'

vi.mock('@/services/authService')
vi.mock('@/services/educatorApi')

const signInAs = (role: string) =>
  vi.mocked(authService.getUser).mockReturnValue({
    id: 'u1',
    name: 'Ravi',
    username: 'ravi',
    yob: 1990,
    role,
  })

const openStudent = () => {
  vi.mocked(educatorApi.fetchChildById).mockResolvedValue({
    id: 's1',
    name: 'Asha',
    username: 'asha',
    yob: 2012,
  })
  render(
    <Routes>
      <Route path='/children/:childId' element={<ChildProfile />} />
    </Routes>,
    { initialEntries: ['/children/s1'] }
  )
}

describe('student page', () => {
  it('shows the Lens results the server sends', async () => {
    vi.mocked(educatorApi.fetchLensReport).mockResolvedValue({
      totalActiveStatements: 64,
      answeredCount: 8,
      domains: [
        {
          legacyKey: 'MUSICAL',
          score: 77.3,
          bandLabel: 'Strong',
          guidance: 'Dominant.',
          reCheckDue: false,
        },
        {
          legacyKey: 'LINGUISTIC',
          score: null,
          bandLabel: 'Under Research',
          guidance: 'More observations needed.',
          reCheckDue: false,
        },
      ],
    })
    openStudent()
    expect(await screen.findByText('8 of 64 statements answered')).toBeVisible()
    expect(
      screen.getByRole('row', { name: /musical 77.3 Strong/ })
    ).toBeVisible()
    expect(
      screen.getByRole('row', { name: /linguistic - Under Research/ })
    ).toBeVisible()
  })

  it('shows progress when the report needs every answer', async () => {
    vi.mocked(educatorApi.fetchLensReport).mockRejectedValue(
      new ApiError('incomplete', {
        status: 422,
        data: { answeredCount: 3, requiredCount: 64 },
      })
    )
    openStudent()
    expect(await screen.findByText(/^3 of 64 Lens statements/)).toBeVisible()
  })

  it('reports a failure instead of zero answers', async () => {
    vi.mocked(educatorApi.fetchLensReport).mockRejectedValue(new Error('down'))
    openStudent()
    expect(
      await screen.findByText('Lens results could not be loaded.')
    ).toBeVisible()
  })
})

describe('changing student', () => {
  const report = (legacyKey: string) => ({
    totalActiveStatements: 64,
    domains: [
      {
        legacyKey,
        score: null,
        bandLabel: null,
        guidance: null,
        reCheckDue: false,
      },
    ],
  })

  it('never shows the results of the student before, however late they arrive', async () => {
    let finishFirst = (_: ReturnType<typeof report>) => {}
    vi.mocked(educatorApi.fetchChildById).mockImplementation(async id => ({
      id,
      name: id === 's1' ? 'Asha' : 'Bela',
      username: id,
      yob: 2012,
    }))
    vi.mocked(educatorApi.fetchLensReport).mockImplementation(id =>
      id === 's1'
        ? new Promise(resolve => (finishFirst = resolve))
        : Promise.resolve(report('SPATIAL'))
    )
    render(
      <>
        <Link to='/children/s2'>next</Link>
        <Routes>
          <Route path='/children/:childId' element={<ChildProfile />} />
        </Routes>
      </>,
      { initialEntries: ['/children/s1'] }
    )
    await userEvent.click(screen.getByText('next'))
    expect(await screen.findByText('Bela')).toBeVisible()
    finishFirst(report('MUSICAL'))
    await new Promise(resolve => setTimeout(resolve))
    expect(screen.getByText('Bela')).toBeVisible()
    expect(screen.getByText('spatial')).toBeVisible()
    expect(screen.queryByText('musical')).toBeNull()
  })

  it('clears the results of the student before when the next ones fail', async () => {
    vi.mocked(educatorApi.fetchChildById).mockImplementation(async id => ({
      id,
      name: id === 's1' ? 'Asha' : 'Bela',
      username: id,
      yob: 2012,
    }))
    vi.mocked(educatorApi.fetchLensReport).mockImplementation(async id => {
      if (id === 's2') throw new Error('down')
      return report('MUSICAL')
    })
    render(
      <>
        <Link to='/children/s2'>next</Link>
        <Routes>
          <Route path='/children/:childId' element={<ChildProfile />} />
        </Routes>
      </>,
      { initialEntries: ['/children/s1'] }
    )
    await screen.findByText('musical')
    await userEvent.click(screen.getByText('next'))
    expect(await screen.findByText('Bela')).toBeVisible()
    expect(screen.queryByText('musical')).toBeNull()
    expect(screen.getByText('Lens results could not be loaded.')).toBeVisible()
  })

  it.each([
    [403, /Old link/],
    [404, 'Child not found.'],
    [500, 'This student could not be loaded.'],
  ])('explains a %i for the student', async (status, text) => {
    vi.mocked(educatorApi.fetchChildById).mockRejectedValue(
      new ApiError('refused', { status })
    )
    vi.mocked(educatorApi.fetchLensReport).mockRejectedValue(new Error('no'))
    render(
      <Routes>
        <Route path='/children/:childId' element={<ChildProfile />} />
      </Routes>,
      { initialEntries: ['/children/s1'] }
    )
    expect(await screen.findByText(text)).toBeVisible()
  })
})

describe('assessment pages', () => {
  const activity = { id: 'a1', type: 'mcq', domain: 'intelligence' }
  const assessment = { id: 'x1', name: 'Lens', description: 'd' }

  it('reports a load error on each page, not an empty list', async () => {
    signInAs('URF_ADMIN')
    vi.mocked(educatorApi.fetchAssessments)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce([assessment])
    const list = render(<Assessments />)
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByText(/^No assessments/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Lens')).toBeVisible()
    list.unmount()

    vi.mocked(educatorApi.fetchAssessmentById).mockResolvedValue(assessment)
    vi.mocked(educatorApi.fetchActivities)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce([activity])
    render(
      <Routes>
        <Route path='/x/:assessmentId' element={<AssessmentActivities />} />
      </Routes>,
      { initialEntries: ['/x/x1'] }
    )
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByText(/^No activities/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('mcq')).toBeVisible()
  })

  it('offers the attributes of the chosen domain', async () => {
    signInAs('URF_ADMIN')
    vi.mocked(educatorApi.fetchAssessmentById).mockResolvedValue(assessment)
    vi.mocked(educatorApi.fetchActivities).mockResolvedValue([activity])
    const user = userEvent.setup()
    render(
      <Routes>
        <Route path='/x/:assessmentId' element={<AssessmentActivities />} />
      </Routes>,
      { initialEntries: ['/x/x1'] }
    )
    await user.click(
      await screen.findByRole('button', { name: /Add Activity/ })
    )
    const attribute = screen.getByLabelText<HTMLSelectElement>('Attribute')
    await user.selectOptions(attribute, 'musical')
    await user.selectOptions(screen.getByLabelText('Domain'), 'physical')
    expect(attribute.value).toBe('')
    expect(
      within(attribute)
        .getAllByRole('option')
        .slice(1)
        .map(option => option.textContent)
    ).toEqual([
      'Vision',
      'Hearing',
      'Speech',
      'Intellectual',
      'Smell',
      'Touch',
      'Movement',
    ])
  })

  it.each([
    ['TEACHER', 0],
    ['FACILITATOR', 0],
    ['URF_ADMIN', 3],
  ])('gives %s %i change buttons on each page', async (role, count) => {
    signInAs(role)
    vi.mocked(educatorApi.fetchAssessments).mockResolvedValue([assessment])
    vi.mocked(educatorApi.fetchAssessmentById).mockResolvedValue(assessment)
    vi.mocked(educatorApi.fetchActivities).mockResolvedValue([activity])

    const list = render(<Assessments />)
    await screen.findByText('Lens')
    // One more button opens the activities, for everyone
    expect(screen.getAllByRole('button')).toHaveLength(count + 1)
    list.unmount()

    render(
      <Routes>
        <Route path='/x/:assessmentId' element={<AssessmentActivities />} />
      </Routes>,
      { initialEntries: ['/x/x1'] }
    )
    await screen.findByText('mcq')
    // One more button goes back
    expect(screen.getAllByRole('button')).toHaveLength(count + 1)
  })
})
