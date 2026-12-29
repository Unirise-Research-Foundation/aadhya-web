import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { BandList } from '@/components/charts/BandList'
import { useChosenStudent } from '@/contexts/StudentContext'
import { useLensStatements } from '@/hooks/useLensAssessment'
import { authService } from '@/services/authService'
import { educatorApi } from '@/services/educatorApi'
import { lensApi } from '@/services/lensApi'
import type { ResponseCode } from '@/types/lens-instrument'

const errorText = (err: unknown) =>
  err instanceof Error ? err.message : 'Unexpected error occurred'

function LensResults({ personId }: { personId: string }) {
  const { data, error } = useQuery({
    queryKey: ['lens-results', authService.getUser()?.id, personId],
    queryFn: () => educatorApi.fetchLensResults(personId),
    // The answers just given must be in it
    staleTime: 0,
    refetchOnMount: 'always',
    gcTime: 0,
  })

  if (error) return <p role='alert'>{errorText(error)}</p>
  if (!data) return <p role='status'>Loading results...</p>
  if (data.scoringModel === 'LEGACY_SUM') {
    return (
      <p>
        Your answers are saved for the new scoring. Results appear once URF
        switches it on.
      </p>
    )
  }
  return <BandList bands={data.results} />
}

export default function LensAssessment() {
  const { i18n } = useTranslation()
  const student = useChosenStudent()
  const personId = student?.id ?? authService.getUser()?.id
  const { data, error } = useLensStatements(i18n.language)

  const { data: saved, error: savedError } = useQuery({
    queryKey: ['lens-answers', authService.getUser()?.id, personId],
    queryFn: () => lensApi.fetchMyAnswers(student?.id),
    staleTime: 0,
    gcTime: 0,
  })

  const [newAnswers, setNewAnswers] = useState<Record<string, ResponseCode>>({})
  const [saving, setSaving] = useState(0)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)

  // One at a time, so that the last click is also the last one saved
  const lastSave = useRef(Promise.resolve())
  const save = async (activityId: string, code: ResponseCode) => {
    try {
      await lensApi.submitAnswer(activityId, code, student?.id)
      setNewAnswers(prev => ({ ...prev, [activityId]: code }))
    } catch (err) {
      setSaveError(`This answer was not saved: ${errorText(err)}`)
    } finally {
      setSaving(n => n - 1)
    }
  }
  const answer = (activityId: string, code: ResponseCode) => {
    setSaveError(null)
    setSaving(n => n + 1)
    lastSave.current = lastSave.current.then(() => save(activityId, code))
  }

  // The newest saved answer comes first
  const answerTo = (activityId: string) =>
    newAnswers[activityId] ??
    saved?.find(a => a.activityId === activityId)?.responseData.optionValue
  const answered =
    data?.statements.filter(item => answerTo(item.activityId)).length ?? 0

  return (
    <main className='max-w-4xl mx-auto p-6 space-y-6'>
      <header className='space-y-1'>
        <h1 className='text-2xl font-bold'>Lens Assessment</h1>
        <p className='text-sm text-muted-foreground'>
          Each answer is saved as you choose it. Answers from the old Lens
          scoring are kept but do not count.
        </p>
      </header>

      {error && <p role='alert'>{errorText(error)}</p>}
      {savedError && (
        <p role='alert'>
          Your saved answers could not be loaded: {errorText(savedError)}
        </p>
      )}
      {!data && !error && <p role='status'>Loading Lens statements...</p>}

      {data && !finished && (
        <section className='space-y-4'>
          <div className='sticky top-0 z-10 bg-background py-2 space-y-2'>
            <div className='flex items-center justify-between'>
              <h2 className='text-lg font-semibold'>
                {answered} of {data.statements.length} answered
              </h2>
              <button
                type='button'
                onClick={() => setFinished(true)}
                disabled={answered === 0 || saving > 0}
                className='px-4 py-2 bg-green-700 text-white rounded disabled:opacity-50'
              >
                Finish
              </button>
            </div>
            {saveError && (
              <p
                role='alert'
                className='p-4 rounded border border-red-300 bg-red-50 text-red-800'
              >
                {saveError}
              </p>
            )}
          </div>

          {data.statements.map(item => (
            <fieldset
              key={item.itemKey}
              className='border rounded p-4 space-y-2'
            >
              <legend className='font-medium text-sm'>
                {item.displayOrder}. {item.text}
              </legend>
              <div className='flex flex-wrap gap-2'>
                {data.responseScale.map(option => {
                  const isSelected = answerTo(item.activityId) === option.code
                  return (
                    <button
                      key={option.code}
                      type='button'
                      aria-pressed={isSelected}
                      onClick={() => answer(item.activityId, option.code)}
                      className={`px-3 py-1 border rounded text-sm ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-background'
                      }`}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ))}
        </section>
      )}

      {finished && personId && (
        <section className='space-y-4'>
          <h2 className='text-xl font-semibold'>Lens Results</h2>
          <LensResults personId={personId} />
          <button
            type='button'
            onClick={() => setFinished(false)}
            className='text-sm underline'
          >
            Back to the statements
          </button>
        </section>
      )}
    </main>
  )
}
