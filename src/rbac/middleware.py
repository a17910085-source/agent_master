"""全局认证闸门：所有 `/api/v1` 非公开路径必须先认证（PRD 10.2）。"""

from __future__ import annotations

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

from src.core.config import get_settings
from src.core.exceptions import BizException
from src.infra.database import AsyncSessionLocal
from src.rbac.access_rules import is_api_path, is_public_path
from src.rbac.context import build_auth_context
from src.rbac.dependencies import authenticate_token, log_auth_denied


def _extract_bearer_token(request: Request) -> str | None:
    header = request.headers.get("Authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


class AuthGateMiddleware(BaseHTTPMiddleware):
    def __init__(self, app: ASGIApp) -> None:
        super().__init__(app)
        self.app_env = get_settings().APP_ENV

    async def dispatch(self, request: Request, call_next):
        path = request.url.path

        if request.method == "OPTIONS" or not is_api_path(path):
            return await call_next(request)
        if is_public_path(request.method, path, self.app_env):
            return await call_next(request)

        token = _extract_bearer_token(request)
        try:
            async with AsyncSessionLocal() as db:
                user = await authenticate_token(token, db)
                ctx = build_auth_context(user)
        except BizException as exc:
            log_auth_denied(request, user_id=None, result="unauthorized")
            return JSONResponse(
                status_code=exc.http_status,
                content={"code": exc.code, "message": exc.message, "data": None},
            )

        # 路由依赖复用同一份上下文，避免单次请求重复查询（NFR-PERF-01）
        request.state.auth_context = ctx
        request.state.current_user = user
        return await call_next(request)
