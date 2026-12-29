import { describe, it, expect, vi } from 'vitest'
import { ApiError, axiosInstance } from '../axios'

describe('axiosInstance error preservation', () => {
  it('rejects with ApiError preserving HTTP status, code, and payload details', async () => {
    const handlers = (
      axiosInstance.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<never> }>
      }
    ).handlers
    const rejectedHandler = handlers[0].rejected

    const error422 = {
      message: 'Request failed with status code 422',
      response: {
        status: 422,
        data: {
          status: 422,
          message: 'Assessment is incomplete; missing displayOrders: 12, 40',
          data: {
            code: 'INCOMPLETE',
            missingDisplayOrders: [12, 40],
          },
        },
      },
    }

    await expect(rejectedHandler(error422)).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'INCOMPLETE',
      message: 'Assessment is incomplete; missing displayOrders: 12, 40',
      data: {
        code: 'INCOMPLETE',
        missingDisplayOrders: [12, 40],
      },
    })

    const caught = await rejectedHandler(error422).catch((e: unknown) => e)
    expect(caught).toBeInstanceOf(ApiError)
    expect(caught).toBeInstanceOf(Error)
  })

  it('leaves the login page alone when the password is wrong', async () => {
    // Leaving the page is not possible in the tests; clearing the sign-in goes with it
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rejected } = (
      axiosInstance.interceptors.response as unknown as {
        handlers: Array<{ rejected: (err: unknown) => Promise<never> }>
      }
    ).handlers[0]
    const refused = (url: string) =>
      rejected({
        config: { url },
        response: { status: 401, data: { message: 'Invalid credentials' } },
      })
    localStorage.setItem('auth_token', 'token')

    await expect(refused('/v1/auth/login')).rejects.toThrow(
      'Invalid credentials'
    )
    expect(localStorage.getItem('auth_token')).toBe('token')

    await expect(refused('/v1/lens/questions')).rejects.toThrow()
    expect(localStorage.getItem('auth_token')).toBeNull()
  })
})
