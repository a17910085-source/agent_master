/**
 * API 基础配置。
 * `VITE_USE_MOCK=true` 时走 src/services/mock 的本地 Mock；否则走真实 FastAPI 后端。
 */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080/api/v1'
