import { Activity } from './activities'

export interface Assessment {
  id: string
  name: string
  description: string
  introduction: string
  conclusion: string
  activities: Activity[]
  code?: string | null
  createdAt?: string
  updatedAt?: string
}
