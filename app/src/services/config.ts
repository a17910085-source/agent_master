/**
 * API 基础配置。
 * 前后端联调后前端只走真实后端；Mock 服务仅保留为历史参考，不再参与运行时切换。
 */
export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080/api/v1'
