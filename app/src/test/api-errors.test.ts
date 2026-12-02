import { describe, expect, it } from 'vitest'
import { ApiError } from '@/services/api/client'
import {
  describeError,
  isConflict,
  isForbidden,
  isResourceUnavailable,
  resolveErrorMessage,
} from '@/lib/api-errors'

describe('错误分类与统一文案', () => {
  it('40300 映射为无操作权限', () => {
    const error = new ApiError('缺少权限', 403, 40300)
    expect(isForbidden(error)).toBe(true)
    expect(resolveErrorMessage(error)).toBe('无操作权限')
    expect(describeError(error).kind).toBe('forbidden')
  })

  it('40401 使用同构文案，不泄露资源存在性', () => {
    const error = new ApiError('不存在', 404, 40401)
    expect(isResourceUnavailable(error)).toBe(true)
    expect(resolveErrorMessage(error)).toBe('资源不存在或无权访问')
    expect(describeError(error).kind).toBe('not-found')
  })

  it('409xx 保留后端保护规则消息', () => {
    const error = new ApiError('角色仍被 3 个用户引用', 409, 40904)
    expect(isConflict(error)).toBe(true)
    expect(resolveErrorMessage(error)).toBe('角色仍被 3 个用户引用')
    expect(describeError(error).kind).toBe('conflict')
  })

  it('普通业务错误与未知错误回退', () => {
    const business = new ApiError('密码错误', 200, 10003)
    expect(resolveErrorMessage(business)).toBe('密码错误')
    expect(describeError(new Error('网络异常')).kind).toBe('other')
    expect(resolveErrorMessage('oops')).toBe('操作失败，请稍后重试')
  })
})
