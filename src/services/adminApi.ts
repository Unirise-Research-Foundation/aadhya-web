import { axiosInstance } from '@/lib/axios'

export interface PersonSummary {
  id: string
  name: string
  username: string | null
  role: string
}

export interface ScoreChangeRequest {
  id: string
  personId: string
  intelligence: string
  currentValue: number
  requestedValue: number
  reason: string
  requestedBy: string
  requestedAt: string
  status: 'PENDING' | 'CONFIRM_NEEDED' | 'APPLIED' | 'REJECTED'
  appliedBy: string | null
  rejectedReason: string | null
}

const PAGE_SIZE = 1000

export const adminApi = {
  fetchPersons: async (): Promise<PersonSummary[]> => {
    // By id: a new account moves people to the next page while we load
    const people = new Map<string, PersonSummary>()
    let total = 0
    let page = 0
    do {
      page += 1
      const response = await axiosInstance.get(
        `/v1/persons?page=${page}&limit=${PAGE_SIZE}`
      )
      const result = response.data.data
      total = result.total
      for (const person of result.data) people.set(person.id, person)
    } while (page * PAGE_SIZE < total)
    return [...people.values()]
  },

  fetchScoreChanges: async (
    personId: string
  ): Promise<ScoreChangeRequest[]> => {
    const response = await axiosInstance.get(`/v1/overrides/person/${personId}`)
    return response.data.data
  },

  applyScoreChange: async (id: string, password: string): Promise<void> => {
    await axiosInstance.post(`/v1/overrides/${id}/apply`, { password })
  },

  confirmScoreChange: async (id: string, password: string): Promise<void> => {
    await axiosInstance.post(`/v1/overrides/${id}/confirm`, { password })
  },

  rejectScoreChange: async (
    id: string,
    rejectedReason: string
  ): Promise<void> => {
    await axiosInstance.post(`/v1/overrides/${id}/reject`, { rejectedReason })
  },
}
