"""账号与角色管理边界（防提权、保护规则）。"""

from __future__ import annotations

from collections.abc import Iterable, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import (
    ERR_ESCALATION,
    ERR_FORBIDDEN,
    ERR_LAST_SUPERUSER,
    ERR_ROLE_IN_USE,
    ERR_SELF_OPERATION,
    ERR_SYSTEM_ROLE,
    ERR_SUPERUSER_PROTECTED,
    BizException,
)
from src.modules.role.model import Role
from src.modules.user.model import User
from src.rbac.context import AuthContext
from src.rbac.permissions import RESERVED_ALL_CODE, is_permission_subset
from src.rbac.scope import resolve_data_scope, scope_rank


def _same_user(operator: AuthContext, target: User) -> bool:
    return getattr(operator.user, "id", None) == getattr(target, "id", None)


class UserPolicy:
    @staticmethod
    def assert_not_self(operator: AuthContext, target: User, action: str = "操作") -> None:
        if _same_user(operator, target):
            raise BizException(
                code=ERR_SELF_OPERATION,
                message=f"不能{action}自己的账号",
            )

    @staticmethod
    async def assert_not_last_superuser(db: AsyncSession, target: User) -> None:
        if not target.is_superuser or not target.is_active:
            return
        count = await db.scalar(
            select(func.count()).select_from(User).where(
                User.is_superuser.is_(True),
                User.is_active.is_(True),
                User.id != target.id,
            )
        )
        if (count or 0) <= 0:
            raise BizException(
                code=ERR_LAST_SUPERUSER,
                message="不能删除或禁用最后一个启用的超级管理员",
            )

    @staticmethod
    def assert_can_manage(operator: AuthContext, target: User) -> None:
        """查看以外的操作：目标权限与数据范围不得超出操作者。"""
        if target.is_superuser and not operator.is_superuser:
            raise BizException(
                code=ERR_SUPERUSER_PROTECTED,
                message="只有超级管理员可以操作超级管理员账号",
            )
        if operator.is_superuser:
            return

        target_ctx = _context_for(target)
        if not is_permission_subset(operator.permissions, target_ctx.permissions):
            raise BizException(
                code=ERR_ESCALATION,
                message="目标用户的权限超出当前操作者的权限范围",
            )
        if scope_rank(target_ctx.data_scope) > scope_rank(operator.data_scope):
            raise BizException(
                code=ERR_ESCALATION,
                message="目标用户的数据范围超出当前操作者",
            )

    @staticmethod
    def assert_can_assign_roles(
        operator: AuthContext,
        target: User,
        roles: Sequence[Role],
    ) -> None:
        if operator.is_superuser:
            return
        if _same_user(operator, target):
            raise BizException(code=ERR_FORBIDDEN, message="无操作权限")

        for role in roles:
            if getattr(role, "is_system", False):
                raise BizException(
                    code=ERR_ESCALATION,
                    message="不能分配系统内置角色",
                )
            codes = {p.code for p in getattr(role, "permissions", []) or [] if p.code}
            if not is_permission_subset(operator.permissions, codes):
                raise BizException(
                    code=ERR_ESCALATION,
                    message="角色权限超出当前操作者的权限范围",
                )
            if scope_rank(getattr(role, "data_scope", "own")) > scope_rank(operator.data_scope):
                raise BizException(
                    code=ERR_ESCALATION,
                    message="角色数据范围超出当前操作者",
                )


class RolePolicy:
    @staticmethod
    def assert_not_system(role: Role) -> None:
        if getattr(role, "is_system", False):
            raise BizException(
                code=ERR_SYSTEM_ROLE,
                message="系统内置角色不可删除或修改编码",
            )

    @staticmethod
    def assert_not_in_use(user_count: int) -> None:
        if user_count > 0:
            raise BizException(
                code=ERR_ROLE_IN_USE,
                message=f"角色仍被 {user_count} 个用户引用，请先移出用户",
            )

    @staticmethod
    def assert_code_immutable(role: Role, incoming_code: str | None) -> None:
        if incoming_code is None or incoming_code == role.code:
            return
        if getattr(role, "is_system", False):
            raise BizException(code=ERR_SYSTEM_ROLE, message="系统内置角色编码不可修改")
        raise BizException(code=400, message="角色编码创建后不可修改")

    @staticmethod
    def assert_can_set_scope(operator: AuthContext, scope: str) -> None:
        if scope not in {"all", "own"}:
            raise BizException(code=400, message="数据范围只能是 all 或 own")
        if not operator.is_superuser and scope_rank(scope) > scope_rank(operator.data_scope):
            raise BizException(code=ERR_ESCALATION, message="数据范围超出当前操作者")

    @staticmethod
    def assert_can_manage_permissions(
        operator: AuthContext,
        role: Role,
        permission_codes: Iterable[str],
    ) -> None:
        if getattr(role, "is_system", False):
            raise BizException(
                code=ERR_SYSTEM_ROLE,
                message="系统内置角色权限固定，不可修改",
            )
        if operator.is_superuser:
            return

        role_ids = {getattr(r, "id", None) for r in getattr(operator.user, "roles", []) or []}
        if getattr(role, "id", None) in role_ids:
            raise BizException(code=ERR_FORBIDDEN, message="不能修改自己所属角色的权限")

        codes = set(permission_codes)
        if RESERVED_ALL_CODE in codes:
            raise BizException(code=ERR_ESCALATION, message="只有超级管理员可以授予全部权限")
        if not is_permission_subset(operator.permissions, codes):
            raise BizException(code=ERR_ESCALATION, message="授予的权限超出当前操作者")


def _context_for(user: User) -> AuthContext:
    from src.rbac.context import build_auth_context

    return build_auth_context(user)


def user_effective_scope(user: User) -> str:
    return str(resolve_data_scope(user))
