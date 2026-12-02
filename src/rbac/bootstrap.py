"""超管恢复入口（不经 Web API，PRD 11.2 第 7 条）。

用于所有超管被误删、禁用或忘记密码时，通过命令行重建/提升超管账号。
"""

from __future__ import annotations

from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import BizException
from src.modules.role.model import Role
from src.modules.user.model import User
from src.rbac.permissions import ADMIN_ROLE_CODE
from src.rbac.seed import sync_builtin_roles
from src.utils.password_utils import hash_password


async def _admin_role(db: AsyncSession) -> Role:
    await sync_builtin_roles(db)
    role = await db.scalar(select(Role).where(Role.code == ADMIN_ROLE_CODE))
    if role is None:
        raise BizException(code=500, message="内置管理员角色初始化失败")
    return role


async def ensure_superuser(
    db: AsyncSession,
    username: str = "admin",
    password: str = "123456",
    email: str | None = None,
) -> User:
    """确保超管账号存在、启用、拥有 admin 角色并重置密码。"""
    role = await _admin_role(db)
    user = await db.scalar(select(User).where(User.username == username))
    created = False

    if user is None:
        user = User(
            username=username,
            email=email or f"{username}@example.com",
            hashed_password=hash_password(password),
            is_active=True,
            is_superuser=True,
            token_version=0,
            roles=[role],
        )
        db.add(user)
        await db.flush()
        created = True
    else:
        user.is_active = True
        user.is_superuser = True
        user.hashed_password = hash_password(password)
        user.token_version = int(getattr(user, "token_version", 0) or 0) + 1
        if email:
            user.email = email
        role_ids = {r.id for r in user.roles}
        if role.id not in role_ids:
            user.roles = list(user.roles) + [role]
        await db.flush()

    logger.bind(
        event="superuser_recovery",
        operator="bootstrap",
        action="ensure_superuser",
        username=username,
        created=created,
    ).warning("superuser_recovery")
    return user


async def reset_superuser_password(
    db: AsyncSession,
    username: str,
    new_password: str,
) -> None:
    user = await db.scalar(select(User).where(User.username == username))
    if user is None:
        raise BizException(code=404, message="用户不存在")

    user.hashed_password = hash_password(new_password)
    user.is_superuser = True
    user.is_active = True
    user.token_version = int(getattr(user, "token_version", 0) or 0) + 1
    await db.flush()

    logger.bind(
        event="superuser_recovery",
        operator="bootstrap",
        action="reset_superuser_password",
        username=username,
    ).warning("superuser_recovery")
