import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { render } from '../../test/utils'
import Home from '../person/Home'
import { assessmentsApi } from '../../services/assessmentsApi'

vi.mock('../../services/assessmentsApi', () => ({
  assessmentsApi: {
    fetchAssessments: vi.fn(),
  },
}))

const navigate = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', async importOriginal => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}))

describe('Home Page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays loading indicator while fetching assessments', () => {
    vi.mocked(assessmentsApi.fetchAssessments).mockImplementation(
      () => new Promise(() => {})
    )
    render(<Home />)

    expect(screen.getByRole('status')).toHaveTextContent(/loading assessments/i)
  })

  it('renders Vision Showcase and loaded assessments from API', async () => {
    vi.mocked(assessmentsApi.fetchAssessments).mockResolvedValueOnce([
      {
        id: 'assess-1',
        name: 'Multiple Intelligences',
        description: 'Explore eight intelligences',
        introduction: 'MI Intro',
        conclusion: 'Done',
      },
    ])

    render(<Home />)

    await waitFor(() => {
      expect(assessmentsApi.fetchAssessments).toHaveBeenCalledTimes(1)
    })
    expect(screen.getByLabelText('Vision Showcase')).toBeInTheDocument()
    expect(screen.getByLabelText('Multiple Intelligences')).toBeInTheDocument()
  })

  it('opens the Lens page from the Lens card and the old page from other cards', async () => {
    const base = {
      description: 'd',
      introduction: 'i',
      conclusion: 'c',
      activities: [],
    }
    vi.mocked(assessmentsApi.fetchAssessments).mockResolvedValueOnce([
      { ...base, id: 'lens-id', name: 'Lens Card', code: 'LENS_PEHCHAN_64' },
      { ...base, id: 'other-id', name: 'Other Card', code: null },
    ])
    render(<Home />)

    fireEvent.click(await screen.findByLabelText('Lens Card'))
    expect(navigate).toHaveBeenLastCalledWith('/lens')
    fireEvent.click(screen.getByLabelText('Other Card'))
    expect(navigate).toHaveBeenLastCalledWith('/assessment/other-id/start')
  })

  it.each([
    ['click', () => fireEvent.click(screen.getByLabelText('Logout'))],
    [
      'keyboard',
      () => {
        for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: 'Tab' })
        fireEvent.keyDown(window, { key: 'Enter' })
      },
    ],
  ])('signs out and clears saved data by %s', async (_how, logOut) => {
    vi.mocked(assessmentsApi.fetchAssessments).mockResolvedValueOnce([])
    const clearCache = vi.spyOn(QueryClient.prototype, 'clear')
    const personal = [
      'auth_token',
      'auth_user',
      'aadhya-user-name',
      'presentation-current-slide-aadhya-activity-state-a1',
      'presentation-visited-slides-aadhya-activity-state-a1',
    ]
    personal.forEach(key => localStorage.setItem(key, '"x"'))
    localStorage.setItem('i18nextLng', 'hi')
    sessionStorage.setItem('chosen-student-t1', 's1')
    render(<Home />)
    await screen.findByLabelText('Vision Showcase')
    clearCache.mockClear()

    logOut()

    expect(navigate).toHaveBeenLastCalledWith('/login')
    expect(personal.filter(key => localStorage.getItem(key) !== null)).toEqual(
      []
    )
    expect(sessionStorage.length).toBe(0)
    expect(clearCache).toHaveBeenCalledTimes(1)
    // The language belongs to the device, not to the person
    expect(localStorage.getItem('i18nextLng')).toBe('hi')
    clearCache.mockRestore()
  })

  it('renders error alert when loading assessments fails', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(assessmentsApi.fetchAssessments).mockRejectedValueOnce(
      new Error('Network error')
    )

    render(<Home />)

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /failed to load assessments/i
      )
    })
    consoleSpy.mockRestore()
  })

  it('renders main layout with header and footer controls', async () => {
    vi.mocked(assessmentsApi.fetchAssessments).mockResolvedValueOnce([])
    render(<Home />)

    await waitFor(() => {
      expect(screen.getByLabelText('Vision Showcase')).toBeInTheDocument()
    })
    expect(
      screen.getByRole('main', { name: 'Assessments' })
    ).toBeInTheDocument()
    expect(screen.getByText('Explore')).toBeInTheDocument()
  })
})
