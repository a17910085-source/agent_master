"""数据范围与资源归属（PRD 第 9 章）。

`created_by` 统一存储十进制用户 ID 字符串；`own` 范围在 SQL 层过滤，
详情/写操作越权与资源不存在使用同一 40401 响应。
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Literal

from loguru import logger
from sqlalchemy import ColumnElement, Select

from src.core.exceptions import ERR_NOT_FOUND, BizException

if TYPE_CHECKING:
    from src.rbac.context import AuthContext

DataScope = Literal["all", "own", "none"]

SCOPE_ALL: DataScope = "all"
SCOPE_OWN: DataScope = "own"
SCOPE_NONE: DataScope = "none"

_SCOPE_RANK: dict[str, int] = {"all": 2, "own": 1, "none": 0}

OWNERSHIP_DENIED_MESSAGE = "资源不存在或无权访问"


def scope_rank(scope: DataScope | str) -> int:
    return _SCOPE_RANK.get(scope, 0)


def resolve_data_scope(user: "Any") -> DataScope:
    """有效数据范围：超管 all；任一角色 all 即 all；否则有角色为 own；无角色 none。"""
    if getattr(user, "is_superuser", False):
        return SCOPE_ALL

    roles = list(getattr(user, "roles", []) or [])
    if not roles:
        return SCOPE_NONE

    for role in roles:
        # 过渡期容忍字段缺失：按最小权限 own 处理
        if getattr(role, "data_scope", SCOPE_OWN) == SCOPE_ALL:
            return SCOPE_ALL
    return SCOPE_OWN


def owner_id_of(user: Any) -> str:
    """当前用户归属 ID（十进制字符串）。"""
    return str(getattr(user, "id"))


def normalize_owner_value(
    raw: str | int | None,
    username_to_id: Mapping[str, int],
    fallback_user_id: int,
) -> str:
    """规范化历史 created_by 值（迁移回填用）。

    - 合法十进制 ID：去空白后保留；
    - 用户名：按 users.username 映射；
    - NULL / 非法值 / 邮箱：回填 fallback 超管 ID。
    """
    if isinstance(raw, int):
        return str(raw)

    if raw is None:
        return str(fallback_user_id)

    value = str(raw).strip()
    if not value:
        return str(fallback_user_id)
    if value.isdigit():
        return str(int(value))
    if value in username_to_id:
        return str(username_to_id[value])
    return str(fallback_user_id)


def owner_filter_clause(model: type, owner_id: str) -> ColumnElement[bool]:
    return getattr(model, "created_by") == owner_id


def apply_owner_filter(stmt: Select, model: type, owner_id: str) -> Select:
    """向列表查询追加 created_by 过滤；count 与分页查询共用同一 stmt。"""
    return stmt.where(owner_filter_clause(model, owner_id))


def builtin_owner_clause(model: type, owner_id: str) -> ColumnElement[bool]:
    """工具列表条件：builtin 全量可见，其余仅本人。"""
    return (getattr(model, "type") == "builtin") | (getattr(model, "created_by") == owner_id)


def is_owner(resource: Any, ctx: "AuthContext") -> bool:
    if resource is None:
        return False
    if ctx.is_superuser or ctx.data_scope == SCOPE_ALL:
        return True
    return str(getattr(resource, "created_by", "")) == str(getattr(ctx.user, "id"))


def ensure_owner(resource: Any, ctx: "AuthContext", label: str, action: str = "read") -> None:
    """资源不存在与无权访问完全同构：HTTP 404 + 40401，不泄露资源名称。"""
    if is_owner(resource, ctx):
        return

    logger.bind(
        event="scope_denied",
        user_id=getattr(ctx.user, "id", None),
        resource=label,
        action=action,
        result="not_found",
    ).warning("scope_denied")
    raise BizException(code=ERR_NOT_FOUND, message=OWNERSHIP_DENIED_MESSAGE)


def ensure_parent_owner(parent: Any, ctx: "AuthContext", label: str, action: str = "read") -> None:
    """子资源操作前校验父资源归属。"""
    ensure_owner(parent, ctx, label, action)


def owner_string(user: Any) -> str:
    """创建资源时写入的归属值。"""
    return str(getattr(user, "id"))


def current_owner_id(ctx: "AuthContext") -> str | None:
    """own 范围返回当前用户 ID；all/超管返回 None（不过滤）。"""
    if ctx.is_superuser or ctx.data_scope == SCOPE_ALL:
        return None
    return owner_id_of(ctx.user)
