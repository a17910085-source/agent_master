"""辰光 Agent 平台 RBAC 权限模块。

对外暴露四类能力：
- 权限注册表与匹配：permissions
- 认证上下文与数据范围：context / scope
- FastAPI 依赖与全局闸门：dependencies / middleware
- 路由访问登记与启动校验：access_rules / route_registry
"""

from src.rbac.context import AuthContext, build_auth_context, can
from src.rbac.dependencies import (
    get_auth_context,
    get_current_user,
    require_permission,
    require_superuser,
)
from src.rbac.permissions import (
    PERMISSION_CODES,
    PERMISSION_REGISTRY,
    RESERVED_ALL_CODE,
    PermissionDef,
    effective_permissions,
    get_permission,
    is_permission_subset,
    match_permission,
)
from src.rbac.scope import (
    DataScope,
    ensure_owner,
    ensure_parent_owner,
    is_owner,
    resolve_data_scope,
    scope_rank,
)

__all__ = [
    "AuthContext",
    "build_auth_context",
    "can",
    "get_auth_context",
    "get_current_user",
    "require_permission",
    "require_superuser",
    "PERMISSION_CODES",
    "PERMISSION_REGISTRY",
    "RESERVED_ALL_CODE",
    "PermissionDef",
    "effective_permissions",
    "get_permission",
    "is_permission_subset",
    "match_permission",
    "DataScope",
    "ensure_owner",
    "ensure_parent_owner",
    "is_owner",
    "resolve_data_scope",
    "scope_rank",
]
