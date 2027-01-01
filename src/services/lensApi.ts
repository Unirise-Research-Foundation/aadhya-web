import { axiosInstance } from '@/lib/axios'
import { mapUiLocaleToLensLanguage } from '@/lib/lens-student-id'
import type { ApiResponse } from '@/types'
import type {
  LensInstrumentPayload,
  LensQuestion,
  ResponseCode,
} from '@/types/lens-instrument'

export interface SavedLensAnswer {
  /** Null for session notes. */
  activityId: string | null
  responseData: { optionValue?: ResponseCode }
}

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

  /** Your own answers for the new scoring, newest first: about yourself or the given student. */
  fetchMyAnswers: async (personId?: string): Promise<SavedLensAnswer[]> => {
    const response = await axiosInstance.get<ApiResponse<SavedLensAnswer[]>>(
      '/v1/responses/my-responses',
      { params: { personId, scoringModel: 'EVIDENCE_STEP' } }
    )
    return response.data.data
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
