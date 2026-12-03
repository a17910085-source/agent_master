import type { LoginRequest, TokenResponse, CaptchaResponse } from '../api/auth'
import { clearAuthStorage, tokenStorage } from '../api/client'
import { saveMockContext } from './rbac'

/** Mock 模式可选账号，登录页展示，便于验证受限权限。 */
export const MOCK_ACCOUNTS = [
  { username: 'admin', label: '超级管理员', hint: '全部权限 / 数据范围 all' },
  { username: 'operator', label: '运营人员', hint: '业务权限 / 数据范围 own' },
  { username: 'viewer', label: '访客', hint: '仅 Agent 列表与统计' },
  { username: 'norole', label: '无角色用户', hint: '仅个人中心，业务接口 403' },
] as const

export const MOCK_CAPTCHA_CODE = 'MOCK'

function captchaImage(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40">
    <rect width="120" height="40" fill="#f1f5f9"/>
    <text x="60" y="28" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#334155" text-anchor="middle" letter-spacing="4">${MOCK_CAPTCHA_CODE}</text>
  </svg>`
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

export const mockAuthService = {
  async getCaptcha(): Promise<CaptchaResponse> {
    await new Promise((r) => setTimeout(r, 150))
    // Mock 模式不校验验证码，图片仅作展示，任意输入均可登录
    return { key: 'mock-captcha-key', image: captchaImage() }
  },

  async login(data: LoginRequest): Promise<TokenResponse> {
    await new Promise((r) => setTimeout(r, 400))
    if (!data.username || !data.password) throw new Error('请输入用户名和密码')
    const token = 'mock-token-' + Date.now()
    tokenStorage.set(token)
    const context = saveMockContext(data.username)
    localStorage.setItem('user', JSON.stringify(context))
    return { access_token: token, token_type: 'bearer' }
  },

  logout() {
    clearAuthStorage()
  },

  isLoggedIn(): boolean {
    return !!tokenStorage.get()
  },
}
