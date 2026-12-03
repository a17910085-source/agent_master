import { apiAuthService } from './api/auth'

export const authService = apiAuthService
export type { LoginRequest, TokenResponse, CaptchaResponse } from './api/auth'
