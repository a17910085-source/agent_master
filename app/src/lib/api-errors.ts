import { isApiError } from '@/services/api/client'

export const ERR_UNAUTHORIZED = 40100
export const ERR_ACCOUNT_UNAVAILABLE = 40101
export const ERR_FORBIDDEN = 40300
export const ERR_NOT_FOUND = 40401

export function isForbidden(error: unknown): boolean {
  return isApiError(error) && (error.httpStatus === 403 || error.code === ERR_FORBIDDEN)
}

export function isResourceUnavailable(error: unknown): boolean {
  return isApiError(error) && (error.httpStatus === 404 || error.code === ERR_NOT_FOUND)
}

export function isConflict(error: unknown): boolean {
  return isApiError(error) && (error.httpStatus === 409 || (error.code >= 40900 && error.code < 41000))
}

/** 面向用户的统一错误文案：40401 不暴露资源存在性差异。 */
export function resolveErrorMessage(error: unknown): string {
  if (!isApiError(error)) {
    return error instanceof Error ? error.message : '操作失败，请稍后重试'
  }
  if (error.code === ERR_NOT_FOUND) return '资源不存在或无权访问'
  if (error.code === ERR_FORBIDDEN) return '无操作权限'
  if (error.code === ERR_ACCOUNT_UNAVAILABLE) return '账号不可用，请重新登录'
  if (error.code === ERR_UNAUTHORIZED) return '登录已失效，请重新登录'
  return error.message || '操作失败，请稍后重试'
}

/** 业务页面统一处理：认证类已由客户端处理，其余以提示或空状态呈现。 */
export function describeError(error: unknown): { message: string; kind: 'forbidden' | 'not-found' | 'conflict' | 'other' } {
  if (isResourceUnavailable(error)) {
    return { message: resolveErrorMessage(error), kind: 'not-found' }
  }
  if (isForbidden(error)) {
    return { message: resolveErrorMessage(error), kind: 'forbidden' }
  }
  if (isConflict(error)) {
    return { message: resolveErrorMessage(error), kind: 'conflict' }
  }
  return { message: resolveErrorMessage(error), kind: 'other' }
}
