import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AUTH_UNAUTHORIZED_EVENT,
  ApiError,
  apiClient,
  tokenStorage,
} from '@/services/api/client'

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockFetch(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ApiClient 错误语义', () => {
  it('403 + 40300 抛出带 httpStatus/code 的 ApiError', async () => {
    mockFetch(jsonResponse({ code: 40300, message: '无操作权限', data: null }, 403))
    await expect(apiClient.get('/agents')).rejects.toMatchObject({
      name: 'ApiError',
      httpStatus: 403,
      code: 40300,
      message: '无操作权限',
    })
  })

  it('404 + 40401 保留业务码', async () => {
    mockFetch(jsonResponse({ code: 40401, message: '资源不存在或无权访问', data: null }, 404))
    const error = await apiClient.get('/agents/1').catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ httpStatus: 404, code: 40401 })
  })

  it('409 + 40901 保留业务码', async () => {
    mockFetch(jsonResponse({ code: 40901, message: '不能删除自己', data: null }, 409))
    await expect(apiClient.delete('/users/1')).rejects.toMatchObject({
      httpStatus: 409,
      code: 40901,
    })
  })

  it('HTTP 200 + 业务错误码仍按业务错误抛出', async () => {
    mockFetch(jsonResponse({ code: 10003, message: '密码错误', data: null }, 200))
    await expect(apiClient.post('/auth/login', {})).rejects.toMatchObject({
      httpStatus: 200,
      code: 10003,
      message: '密码错误',
    })
  })

  it('401 清除本地 token 并广播 unauthorized 事件，不返回 FastAPI detail 文案', async () => {
    tokenStorage.set('expired-token')
    localStorage.setItem('mock_current_user', '{}')
    const listener = vi.fn()
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, listener)
    mockFetch(jsonResponse({ code: 40100, message: '登录已失效', data: null }, 401))

    const error = await apiClient.get('/users/me').catch((err: unknown) => err)
    expect(error).toMatchObject({ httpStatus: 401, code: 40100 })
    expect(tokenStorage.get()).toBeNull()
    expect(localStorage.getItem('mock_current_user')).toBeNull()
    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, listener)
  })

  it('成功响应自动解包 data 字段', async () => {
    mockFetch(jsonResponse({ code: 200, message: 'success', data: { items: [], total: 0 } }, 200))
    await expect(apiClient.get('/agents')).resolves.toEqual({ items: [], total: 0 })
  })
})
