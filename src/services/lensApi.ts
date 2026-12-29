import { axiosInstance } from '@/lib/axios'
import { mapUiLocaleToLensLanguage } from '@/lib/lens-student-id'
import type { ApiResponse } from '@/types'
import type {
  LensInstrumentPayload,
  LensQuestion,
  ResponseCode,
} from '@/types/lens-instrument'

export const lensApi = {
  fetchInstrument: async (
    instrumentCode = 'EBA_OBS',
    uiLang = 'en'
  ): Promise<LensInstrumentPayload> => {
    const mappedLang = mapUiLocaleToLensLanguage(uiLang)
    const response = await axiosInstance.get<
      ApiResponse<LensInstrumentPayload>
    >(`/v1/lens/instruments/${instrumentCode}`, {
      params: { lang: mappedLang },
    })
    return response.data.data
  },

  /** The stored questions that answers are saved against. */
  fetchQuestions: async (): Promise<LensQuestion[]> => {
    const response =
      await axiosInstance.get<ApiResponse<{ activities: LensQuestion[] }>>(
        '/v1/lens/questions'
      )
    return response.data.data.activities
  },

  /** Saves one answer for the new scoring, also while the old scoring is still switched on. */
  submitAnswer: async (
    activityId: string,
    optionValue: ResponseCode,
    personId?: string
  ): Promise<void> => {
    await axiosInstance.post('/v1/responses/submit-answer', {
      activityId,
      optionValue,
      scoringModel: 'EVIDENCE_STEP',
      ...(personId && { personId }),
    })
  },
}
