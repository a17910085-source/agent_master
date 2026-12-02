"""FastAPI 认证与权限依赖。"""

from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from loguru import logger

from src.core.exceptions import (
    ERR_ACCOUNT_UNAVAILABLE,
    ERR_FORBIDDEN,
    ERR_UNAUTHORIZED,
    BizException,
)
from src.infra.database import get_db
from src.modules.user.model import User
from src.rbac.context import AuthContext, build_auth_context
from src.utils.jwt_utils import oauth2_scheme, verify_jwt


def log_auth_denied(
    request: Request | None,
    *,
    user_id: int | None,
    result: str,
    required_permission: str | None = None,
) -> None:
    logger.bind(
        event="auth_denied",
        user_id=user_id,
        method=getattr(request, "method", None),
        path=getattr(getattr(request, "url", None), "path", None),
        required_permission=required_permission,
        result=result,
        client_ip=getattr(getattr(request, "client", None), "host", None),
    ).warning("auth_denied")


async def authenticate_token(token: str | None, db: AsyncSession) -> User:
    """解析 token 并返回启用中的用户。不记录 token 内容。"""
    if not token:
        raise BizException(code=ERR_UNAUTHORIZED, message="未登录或 token 已过期")

    try:
        payload = verify_jwt(token)
        user_id = int(payload.get("sub"))
    except Exception:
        raise BizException(code=ERR_UNAUTHORIZED, message="未登录或 token 已过期")

    # 旧 token 无 ver 声明：升级后一律失效
    if "ver" not in payload:
        raise BizException(code=ERR_UNAUTHORIZED, message="登录状态已失效，请重新登录")

    user = await db.get(User, user_id)
    if not user:
        raise BizException(code=ERR_ACCOUNT_UNAVAILABLE, message="账号不存在或已被禁用")
    if not user.is_active:
        raise BizException(code=ERR_ACCOUNT_UNAVAILABLE, message="账号不存在或已被禁用")
    try:
        token_version = int(payload["ver"])
    except (TypeError, ValueError):
        raise BizException(code=ERR_UNAUTHORIZED, message="登录状态已失效，请重新登录")
    if token_version != int(getattr(user, "token_version", 0)):
        raise BizException(code=ERR_UNAUTHORIZED, message="登录状态已失效，请重新登录")

    return user


async def get_auth_context(
    request: Request,
    token: str | None = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> AuthContext:
    """返回当前请求的 AuthContext；优先复用认证中间件写入的上下文。"""
    ctx = getattr(request.state, "auth_context", None)
    if isinstance(ctx, AuthContext):
        return ctx

    try:
        user = await authenticate_token(token, db)
    except BizException as exc:
        log_auth_denied(
            request,
            user_id=None,
            result="unauthorized",
        )
        raise exc

    ctx = build_auth_context(user)
    request.state.auth_context = ctx
    request.state.current_user = user
    return ctx


# AUTH_ONLY 路由的标记：启动校验要求这类路由至少挂载本依赖
get_auth_context.__rbac_auth_only__ = True  # type: ignore[attr-defined]


async def get_current_user(ctx: AuthContext = Depends(get_auth_context)) -> User:
    return ctx.user


def require_permission(code: str) -> Callable[..., AuthContext]:
    """权限依赖工厂：无权限返回 HTTP 403 + 40300。"""

    async def dependency(
        request: Request,
        ctx: AuthContext = Depends(get_auth_context),
    ) -> AuthContext:
        if ctx.can(code):
            return ctx
        log_auth_denied(
            request,
            user_id=getattr(ctx.user, "id", None),
            result="forbidden",
            required_permission=code,
        )
        raise BizException(code=ERR_FORBIDDEN, message="无操作权限")

    dependency.__rbac_permission__ = code  # type: ignore[attr-defined]
    dependency.__name__ = f"require_permission_{code.replace(':', '_').replace('*', 'all')}"
    return dependency


async def require_superuser(
    request: Request,
    ctx: AuthContext = Depends(get_auth_context),
) -> AuthContext:
    """仅超管可用（P2 权限维护入口）。"""
    if ctx.is_superuser:
        return ctx
    log_auth_denied(
        request,
        user_id=getattr(ctx.user, "id", None),
        result="forbidden",
        required_permission="superuser",
    )
    raise BizException(code=ERR_FORBIDDEN, message="无操作权限")
