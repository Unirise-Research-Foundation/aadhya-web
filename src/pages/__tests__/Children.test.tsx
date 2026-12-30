import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { render } from '@/test/utils'
import EducatorRoute from '@/components/auth/EducatorRoute'
import Children from '@/pages/educator/Children'
import Dashboard from '@/pages/educator/Dashboard'
import { authService } from '@/services/authService'
import { educatorApi } from '@/services/educatorApi'

vi.mock('@/services/authService')
vi.mock('@/services/educatorApi')

const openAs = (role: string) => {
  vi.mocked(authService.isAuthenticated).mockReturnValue(true)
  vi.mocked(authService.getUser).mockReturnValue({
    id: 't1',
    name: 'Ravi',
    username: 'ravi',
    yob: 1990,
    role,
  })
  vi.mocked(educatorApi.fetchMyChildren).mockResolvedValue([
    {
      id: 's1',
      name: 'Asha',
      username: 'asha',
      yob: 2012,
      role: 'STUDENT',
      createdAt: '2026-11-01T00:00:00Z',
    },
  ])
  render(
    <Routes>
      <Route
        path='/dashboard/children'
        element={
          <EducatorRoute>
            <Children />
          </EducatorRoute>
        }
      />
      <Route path='/' element='home page' />
    </Routes>,
    { initialEntries: ['/dashboard/children'] }
  )
}

describe('Children', () => {
  it.each(['TEACHER', 'FACILITATOR', 'educator'])(
    'lists linked children for %s without edit or delete',
    async role => {
      openAs(role)
      expect(await screen.findByText('Asha')).toBeInTheDocument()
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    }
  )

  const asha = {
    id: 's1',
    name: 'Asha',
    username: 'asha',
    yob: 2012,
    role: 'STUDENT',
    createdAt: '2026-11-01T00:00:00Z',
  }

  it.each([
    ['Children', Children],
    ['Dashboard', Dashboard],
  ])(
    'opens no student with an old link from %s, and says why',
    async (_, Page) => {
      vi.mocked(educatorApi.fetchAssessments).mockResolvedValue([])
      vi.mocked(educatorApi.fetchMyChildren).mockResolvedValue([
        { ...asha, hasAccess: true },
        { ...asha, id: 's2', name: 'Bela', hasAccess: false },
      ])
      const user = userEvent.setup()
      render(
        <Routes>
          <Route path='/' element={<Page />} />
          <Route path='/dashboard/children/:id' element='student page' />
        </Routes>
      )
      await user.click(await screen.findByText('Bela'))
      expect(screen.getByText(/Old link/)).toBeVisible()
      await user.click(screen.getByText('Asha'))
      expect(screen.getByText('student page')).toBeVisible()
    }
  )

  it.each([
    ['Children', Children],
    ['Dashboard', Dashboard],
  ])('%s reports a load error, not an empty list', async (_, Page) => {
    vi.mocked(educatorApi.fetchAssessments).mockResolvedValue([])
    vi.mocked(educatorApi.fetchMyChildren)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce([asha])
    render(<Page />)
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByText(/^No children/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Asha')).toBeVisible()
  })

  it.each(['PARENT', 'STUDENT', 'URF_ADMIN'])('sends %s home', role => {
    openAs(role)
    expect(screen.getByText('home page')).toBeInTheDocument()
  })
})
