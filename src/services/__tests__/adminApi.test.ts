import { beforeEach, expect, it, vi } from 'vitest'
import { axiosInstance } from '@/lib/axios'
import { adminApi } from '@/services/adminApi'

vi.mock('@/lib/axios', () => ({ axiosInstance: { get: vi.fn() } }))

const people = Array.from({ length: 2500 }, (_, i) => ({ id: `p${i}` }))

beforeEach(() => vi.mocked(axiosInstance.get).mockReset())

it('loads everyone, also past the first 1,000 people', async () => {
  vi.mocked(axiosInstance.get).mockImplementation(async url => {
    const query = new URL(url, 'http://x').searchParams
    const page = Number(query.get('page'))
    const limit = Number(query.get('limit'))
    const data = people.slice((page - 1) * limit, page * limit)
    return { data: { data: { data, total: people.length, page, limit } } }
  })
  const loaded = await adminApi.fetchPersons()
  expect(loaded.map(p => p.id)).toEqual(people.map(p => p.id))
})

it('lists a person once when a new account shifts the pages', async () => {
  const pages = [people.slice(0, 1000), people.slice(999, 1500)]
  vi.mocked(axiosInstance.get).mockImplementation(async url => {
    const page = Number(new URL(url, 'http://x').searchParams.get('page'))
    return { data: { data: { data: pages[page - 1] ?? [], total: 1501 } } }
  })
  const loaded = await adminApi.fetchPersons()
  expect(loaded.map(p => p.id)).toEqual(people.slice(0, 1500).map(p => p.id))
})
