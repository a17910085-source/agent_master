import { API_BASE } from '../config'

export const AUTH_UNAUTHORIZED_EVENT = 'auth:unauthorized'

export const AUTH_STORAGE_KEYS = ['access_token', 'user', 'mock_current_user'] as const

export function clearAuthStorage() {
  AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key))
}

export class ApiError extends Error {
  readonly httpStatus: number
  readonly code: number
  readonly data: unknown

  constructor(message: string, httpStatus: number, code: number, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.httpStatus = httpStatus
    this.code = code
    this.data = data
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

// Token 管理
export const tokenStorage = {
  get: () => localStorage.getItem('access_token'),
  set: (token: string) => localStorage.setItem('access_token', token),
  remove: () => localStorage.removeItem('access_token'),
}

interface ErrorBody {
  code?: number
  message?: string
  data?: unknown
  detail?: unknown
}

function resolveErrorMessage(json: ErrorBody | null): string | null {
  if (!json) return null
  if (json.message) return json.message
  if (Array.isArray(json.detail)) {
    const messages = json.detail
      .map((item) => (item && typeof item === 'object' && 'msg' in item ? String(item.msg) : ''))
      .filter(Boolean)
    if (messages.length) return messages.join('；')
  }
  if (typeof json.detail === 'string') return json.detail
  return null
}

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const token = tokenStorage.get()
    if (token) headers['Authorization'] = `Bearer ${token}`
    return headers
  }

  private async handleResponse<T>(res: Response): Promise<T> {
    const text = await res.text()
    let json: (ErrorBody & { data?: T }) | null = null
    if (text) {
      try {
        json = JSON.parse(text)
      } catch {
        json = null
      }
    }

    if (res.status === 401) {
      clearAuthStorage()
      // 由 PermissionProvider 监听并清理内存上下文；跳转交给 AuthGuard，避免登录页循环跳转。
      window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT))
      throw new ApiError(
        resolveErrorMessage(json) || '登录已失效，请重新登录',
        401,
        json?.code ?? 40100,
        json?.data,
      )
    }

    if (!res.ok) {
      throw new ApiError(
        resolveErrorMessage(json) || `请求失败（HTTP ${res.status}）`,
        res.status,
        json?.code ?? res.status,
        json?.data,
      )
    }

    if (json && json.code !== undefined && json.code !== 200 && json.code !== 0) {
      throw new ApiError(resolveErrorMessage(json) || '请求失败', res.status, json.code, json.data)
    }

    return (json && json.data !== undefined ? json.data : json) as T
  }

  async get<T>(path: string, options?: { params?: Record<string, unknown>; responseType?: 'json' | 'blob' }): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`)
    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value))
        }
      })
    }
    const res = await fetch(url.toString(), { headers: this.getHeaders() })
    if (options?.responseType === 'blob') {
      if (!res.ok) await this.handleResponse<never>(res)
      return (await res.blob()) as T
    }
    return this.handleResponse<T>(res)
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    const isFormData = body instanceof FormData
    const headers = this.getHeaders()
    if (isFormData) delete headers['Content-Type'] // let browser set multipart boundary
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async delete<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    })
    return this.handleResponse<T>(res)
  }
}

export const apiClient = new ApiClient(API_BASE)
