import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { render } from '../../test/utils.jsx'
import Home from '../person/Home'
import { assessmentsApi } from '../../services/assessmentsApi'

vi.mock('../../services/assessmentsApi', () => ({
  assessmentsApi: {
    fetchAssessments: vi.fn().mockResolvedValue([]),
  },
}))

describe('Home Page', () => {
  it('renders the Vision showcase and loads assessments', async () => {
    render(<Home />)

    await waitFor(() => {
      expect(assessmentsApi.fetchAssessments).toHaveBeenCalledTimes(1)
    })
    expect(screen.getByLabelText('Vision Showcase')).toBeInTheDocument()
  })
})
