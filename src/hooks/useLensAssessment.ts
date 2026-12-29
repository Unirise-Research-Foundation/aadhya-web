import { useQuery } from '@tanstack/react-query'
import { lensApi } from '@/services/lensApi'

/** The 64 statements in the user's language, each with the activity its answer is saved against. */
export function useLensStatements(uiLang = 'en') {
  return useQuery({
    queryKey: ['lens', 'statements', uiLang],
    queryFn: async () => {
      const [instrument, questions] = await Promise.all([
        lensApi.fetchInstrument('EBA_OBS', uiLang),
        lensApi.fetchQuestions(),
      ])
      const activityIds = new Map(questions.map(q => [q.itemKey, q.id]))
      const statements = instrument.items.map(item => {
        const activityId = activityIds.get(item.itemKey)
        if (!activityId) {
          throw new Error('The Lens questions on the server do not match.')
        }
        return { ...item, activityId }
      })
      return { statements, responseScale: instrument.responseScale }
    },
  })
}
