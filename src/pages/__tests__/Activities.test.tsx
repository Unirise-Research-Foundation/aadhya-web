import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import Activities from '../person/Activities'
import { activitiesApi } from '@/services/activitiesApi'
import { render } from '@/test/utils'

vi.mock('@/services/activitiesApi')

describe('Activities page', () => {
  it('goes back to the saved answer when a changed one is not saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    const options = ['Agree', 'Unsure', 'Disagree'].map((label, i) => ({
      value: i + 1,
      label,
    }))
    vi.mocked(activitiesApi.fetchActivities).mockResolvedValue({
      questions: [
        {
          id: 'q1',
          domain: 'intelligence',
          attribute: 'musical',
          metadata: { title: 'Hums tunes', options },
        },
      ],
    })
    vi.mocked(activitiesApi.fetchMyResponses).mockResolvedValue([
      { activityId: 'q1', responseData: { optionValue: 1 } },
    ])
    render(
      <Routes>
        <Route path='/activities/:assessmentId' element={<Activities />} />
      </Routes>,
      { initialEntries: ['/activities/a1'] }
    )
    const option = (name: string) => screen.getAllByRole('radio', { name })[0]
    await waitFor(() => expect(option('Agree')).toBeChecked())

    vi.mocked(activitiesApi.submitAnswer).mockRejectedValueOnce(
      new Error('No network')
    )
    await user.click(option('Disagree'))
    expect(await screen.findByRole('alert')).toHaveTextContent('No network')
    expect(option('Agree')).toBeChecked()

    // The answer to go back to is the last one that was saved
    vi.mocked(activitiesApi.submitAnswer)
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('No network'))
    await user.click(option('Unsure'))
    await user.click(option('Disagree'))
    await waitFor(() => expect(option('Unsure')).toBeChecked())
  })
})
