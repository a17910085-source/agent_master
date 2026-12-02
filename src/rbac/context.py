"""认证上下文：一次请求内复用的用户、权限与数据范围快照。"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from src.rbac.permissions import effective_permissions, match_permission
from src.rbac.scope import DataScope, resolve_data_scope


@dataclass(frozen=True, slots=True)
class AuthContext:
    user: Any
    permissions: frozenset[str] = field(default_factory=frozenset)
    data_scope: DataScope = "none"
    is_superuser: bool = False

    def can(self, code: str) -> bool:
        return self.is_superuser or match_permission(self.permissions, code)


def build_auth_context(user: Any) -> AuthContext:
    return AuthContext(
        user=user,
        permissions=effective_permissions(user),
        data_scope=resolve_data_scope(user),
        is_superuser=bool(getattr(user, "is_superuser", False)),
    )


def can(ctx: AuthContext, code: str) -> bool:
    return ctx.can(code)
