"""路由访问登记表（PRD 10.2）。

每条 `/api/v1` 路由必须显式登记为 PUBLIC / AUTH_ONLY / PERMISSION(code)，
未登记时应用启动失败（见 route_registry.py）。
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum


class RouteAccessKind(str, Enum):
    PUBLIC = "PUBLIC"
    AUTH_ONLY = "AUTH_ONLY"
    PERMISSION = "PERMISSION"


@dataclass(frozen=True, slots=True)
class RouteAccess:
    kind: RouteAccessKind
    permission_code: str | None = None


PUBLIC = RouteAccess(RouteAccessKind.PUBLIC)
AUTH_ONLY = RouteAccess(RouteAccessKind.AUTH_ONLY)


def PERMISSION(code: str) -> RouteAccess:
    return RouteAccess(RouteAccessKind.PERMISSION, code)


# 公开白名单：不要求 token
PUBLIC_PATHS: frozenset[str] = frozenset({
    "/health",
    "/api/v1/captcha",          # 仅 GET；POST 登记为 AUTH_ONLY
    "/api/v1/auth/login",
})

DEV_DOC_PATHS: frozenset[str] = frozenset({
    "/docs",
    "/docs/oauth2-redirect",
    "/redoc",
    "/openapi.json",
})

_DEV_ENVS = {"dev", "development", "local", "test"}


ACCESS_RULES: dict[tuple[str, str], RouteAccess] = {
    # ===== 用户 =====
    ("POST", "/api/v1/users"): PERMISSION("user:create"),
    ("GET", "/api/v1/users"): PERMISSION("user:list"),
    ("GET", "/api/v1/users/search"): PERMISSION("user:list"),
    ("GET", "/api/v1/users/me"): AUTH_ONLY,
    ("PUT", "/api/v1/users/me/password"): AUTH_ONLY,
    ("GET", "/api/v1/users/{user_id}"): PERMISSION("user:list"),
    ("PUT", "/api/v1/users/{user_id}"): PERMISSION("user:update"),
    ("PUT", "/api/v1/users/{user_id}/status"): PERMISSION("user:update"),
    ("PUT", "/api/v1/users/{user_id}/password"): PERMISSION("user:reset-password"),
    ("GET", "/api/v1/users/{user_id}/roles"): PERMISSION("user:list"),
    ("PUT", "/api/v1/users/{user_id}/roles"): PERMISSION("user:assign-role"),
    ("DELETE", "/api/v1/users/{user_id}"): PERMISSION("user:delete"),

    # ===== 认证 / 验证码 =====
    ("GET", "/api/v1/captcha"): PUBLIC,
    ("POST", "/api/v1/captcha"): AUTH_ONLY,
    ("POST", "/api/v1/auth/login"): PUBLIC,

    # ===== 权限 =====
    ("GET", "/api/v1/permissions/"): PERMISSION("permission:list"),
    ("GET", "/api/v1/permissions/search"): PERMISSION("permission:list"),
    ("GET", "/api/v1/permissions/{permission_id}"): PERMISSION("permission:list"),
    ("POST", "/api/v1/permissions"): PERMISSION("permission:create"),
    ("PUT", "/api/v1/permissions/{permission_id}"): PERMISSION("permission:update"),
    ("DELETE", "/api/v1/permissions/{permission_id}"): PERMISSION("permission:delete"),

    # ===== 角色 =====
    ("GET", "/api/v1/roles/"): PERMISSION("role:list"),
    ("GET", "/api/v1/roles/search"): PERMISSION("role:list"),
    ("GET", "/api/v1/roles/{role_id}"): PERMISSION("role:list"),
    ("POST", "/api/v1/roles"): PERMISSION("role:create"),
    ("PUT", "/api/v1/roles/{role_id}"): PERMISSION("role:update"),
    ("DELETE", "/api/v1/roles/{role_id}"): PERMISSION("role:delete"),
    ("PUT", "/api/v1/roles/{role_id}/permissions"): PERMISSION("role:assign-permission"),

    # ===== 供应商 =====
    ("POST", "/api/v1/providers"): PERMISSION("provider:create"),
    ("GET", "/api/v1/providers"): PERMISSION("provider:list"),
    ("GET", "/api/v1/providers/{provider_id}"): PERMISSION("provider:list"),
    ("PUT", "/api/v1/providers/{provider_id}"): PERMISSION("provider:update"),
    ("DELETE", "/api/v1/providers/{provider_id}"): PERMISSION("provider:delete"),
    ("POST", "/api/v1/providers/{provider_id}/test"): PERMISSION("provider:test"),

    # ===== 模型 =====
    ("POST", "/api/v1/models"): PERMISSION("model:create"),
    ("GET", "/api/v1/models"): PERMISSION("model:list"),
    ("GET", "/api/v1/models/{model_id}"): PERMISSION("model:list"),
    ("PUT", "/api/v1/models/{model_id}"): PERMISSION("model:update"),
    ("DELETE", "/api/v1/models/{model_id}"): PERMISSION("model:delete"),

    # ===== Prompt =====
    ("POST", "/api/v1/prompts"): PERMISSION("prompt:create"),
    ("GET", "/api/v1/prompts"): PERMISSION("prompt:list"),
    ("GET", "/api/v1/prompts/{prompt_id}"): PERMISSION("prompt:list"),
    ("PUT", "/api/v1/prompts/{prompt_id}"): PERMISSION("prompt:update"),
    ("DELETE", "/api/v1/prompts/{prompt_id}"): PERMISSION("prompt:delete"),
    ("POST", "/api/v1/prompts/{prompt_id}/publish"): PERMISSION("prompt:publish"),
    ("GET", "/api/v1/prompts/{prompt_id}/versions"): PERMISSION("prompt:list"),
    ("POST", "/api/v1/prompts/{prompt_id}/rollback"): PERMISSION("prompt:rollback"),

    # ===== 知识库 =====
    ("POST", "/api/v1/knowledge-bases"): PERMISSION("knowledge:create"),
    ("GET", "/api/v1/knowledge-bases"): PERMISSION("knowledge:list"),
    ("GET", "/api/v1/knowledge-bases/{kb_id}"): PERMISSION("knowledge:list"),
    ("PUT", "/api/v1/knowledge-bases/{kb_id}"): PERMISSION("knowledge:update"),
    ("PUT", "/api/v1/knowledge-bases/{kb_id}/config"): PERMISSION("knowledge:update"),
    ("DELETE", "/api/v1/knowledge-bases/{kb_id}"): PERMISSION("knowledge:delete"),
    ("POST", "/api/v1/knowledge-bases/{kb_id}/documents"): PERMISSION("knowledge:upload"),
    ("GET", "/api/v1/knowledge-bases/{kb_id}/documents"): PERMISSION("knowledge:list"),
    ("DELETE", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}"): PERMISSION("knowledge:delete"),
    ("POST", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry"): PERMISSION("knowledge:update"),
    ("GET", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments"): PERMISSION("knowledge:list"),
    ("GET", "/api/v1/knowledge-bases/{kb_id}/segments"): PERMISSION("knowledge:list"),
    ("PUT", "/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}"): PERMISSION("knowledge:update"),
    ("DELETE", "/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}"): PERMISSION("knowledge:delete"),
    ("POST", "/api/v1/knowledge-bases/{kb_id}/retrieval-test"): PERMISSION("knowledge:retrieval-test"),

    # ===== 工具 =====
    ("POST", "/api/v1/tools"): PERMISSION("tool:create"),
    ("GET", "/api/v1/tools"): PERMISSION("tool:list"),
    ("GET", "/api/v1/tools/{tool_id}"): PERMISSION("tool:list"),
    ("PUT", "/api/v1/tools/{tool_id}"): PERMISSION("tool:update"),
    ("DELETE", "/api/v1/tools/{tool_id}"): PERMISSION("tool:delete"),
    ("POST", "/api/v1/tools/{tool_id}/enable"): PERMISSION("tool:update"),
    ("POST", "/api/v1/tools/{tool_id}/disable"): PERMISSION("tool:update"),
    ("POST", "/api/v1/tools/{tool_id}/test"): PERMISSION("tool:test"),

    # ===== Agent =====
    ("POST", "/api/v1/agents"): PERMISSION("agent:create"),
    ("GET", "/api/v1/agents"): PERMISSION("agent:list"),
    ("GET", "/api/v1/agents/{agent_id}"): PERMISSION("agent:list"),
    ("PUT", "/api/v1/agents/{agent_id}"): PERMISSION("agent:update"),
    ("DELETE", "/api/v1/agents/{agent_id}"): PERMISSION("agent:delete"),
    ("POST", "/api/v1/agents/{agent_id}/start"): PERMISSION("agent:publish"),
    ("POST", "/api/v1/agents/{agent_id}/stop"): PERMISSION("agent:publish"),
    ("POST", "/api/v1/agents/{agent_id}/publish"): PERMISSION("agent:publish"),
    ("GET", "/api/v1/agents/{agent_id}/versions"): PERMISSION("agent:list"),
    ("POST", "/api/v1/agents/{agent_id}/rollback"): PERMISSION("agent:rollback"),

    # ===== 健康检查 =====
    ("GET", "/health"): PUBLIC,
}


def _candidate_paths(path: str) -> list[str]:
    candidates = [path]
    if path.endswith("/"):
        candidates.append(path.rstrip("/"))
    else:
        candidates.append(f"{path}/")
    return candidates


def get_route_access(method: str, path: str) -> RouteAccess | None:
    method = method.upper()
    methods = ["GET", "HEAD"] if method == "HEAD" else [method]
    for m in methods:
        for candidate in _candidate_paths(path):
            access = ACCESS_RULES.get((m, candidate))
            if access is not None:
                return access
    return None


def is_public_path(method: str, path: str, app_env: str = "dev") -> bool:
    method = method.upper()
    if path in PUBLIC_PATHS:
        # POST /api/v1/captcha 不在公开白名单
        if path == "/api/v1/captcha" and method != "GET":
            return False
        return method in {"GET", "HEAD", "POST"}
    if path in DEV_DOC_PATHS and app_env.lower() in _DEV_ENVS:
        return True
    return False


def is_api_path(path: str) -> bool:
    return path.startswith("/api/v1")
