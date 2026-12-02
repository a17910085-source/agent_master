"""RBAC 运行期幂等种子服务（PRD 12 章）。

- 权限目录以 `PERMISSION_REGISTRY` 为唯一来源；
- 内置角色基线：admin = `*` / all / system，operator = 8.7 基线 / own；
- 历史 `created_by` 规范化为十进制用户 ID 字符串。
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.agent.model import Agent
from src.modules.knowledge.model import KnowledgeBase
from src.modules.permission.model import Permission
from src.modules.prompt.model import Prompt
from src.modules.role.model import Role
from src.modules.tool.model import Tool
from src.modules.user.model import User
from src.rbac.permissions import (
    ADMIN_ROLE_CODE,
    OPERATOR_BASE_PERMISSIONS,
    OPERATOR_ROLE_CODE,
    PERMISSION_REGISTRY,
    RESERVED_ALL_CODE,
    WILDCARD_ALIASES,
)
from src.rbac.scope import normalize_owner_value


@dataclass
class SeedReport:
    inserted: int = 0
    updated: int = 0
    skipped: int = 0
    details: dict[str, Any] = field(default_factory=dict)


@dataclass
class BackfillReport:
    preserved: int = 0
    mapped: int = 0
    backfilled: int = 0
    details: dict[str, int] = field(default_factory=dict)

    @property
    def changed(self) -> int:
        return self.mapped + self.backfilled


async def sync_permission_catalog(db: AsyncSession) -> SeedReport:
    report = SeedReport()

    rows = {p.code: p for p in (await db.scalars(select(Permission))).all()}

    # 系统保留权限 `*`：只插入一次，不在目录展示
    if RESERVED_ALL_CODE not in rows:
        star = Permission(code=RESERVED_ALL_CODE, name="全部权限", description="系统保留权限，仅内置管理员角色持有")
        db.add(star)
        report.inserted += 1
        rows[RESERVED_ALL_CODE] = star

    for definition in PERMISSION_REGISTRY:
        existing = rows.get(definition.code)
        if existing is None:
            db.add(Permission(
                code=definition.code,
                name=definition.name,
                description=definition.description or None,
            ))
            report.inserted += 1
            continue

        changed = False
        if existing.name != definition.name:
            existing.name = definition.name
            changed = True
        if existing.description != (definition.description or None):
            existing.description = definition.description or None
            changed = True
        if changed:
            report.updated += 1
        else:
            report.skipped += 1

    # 资源级通配权限（供内置角色基线授予，目录不展示）
    for code, name in WILDCARD_ALIASES.items():
        if code not in rows:
            db.add(Permission(code=code, name=name, description="系统通配权限，由内置角色基线使用"))
            report.inserted += 1

    await db.flush()
    return report


async def sync_builtin_roles(db: AsyncSession) -> SeedReport:
    report = SeedReport()
    await sync_permission_catalog(db)

    perms = {p.code: p for p in (await db.scalars(select(Permission))).all()}
    roles = {r.code: r for r in (await db.scalars(select(Role))).all()}

    admin = roles.get(ADMIN_ROLE_CODE)
    if admin is None:
        admin = Role(code=ADMIN_ROLE_CODE, name="管理员", description="系统管理员,拥有全部权限")
        db.add(admin)
        roles[ADMIN_ROLE_CODE] = admin
        report.inserted += 1
    admin.is_system = True
    admin.data_scope = "all"
    admin.permissions = [perms[RESERVED_ALL_CODE]]

    operator = roles.get(OPERATOR_ROLE_CODE)
    if operator is None:
        operator = Role(code=OPERATOR_ROLE_CODE, name="运营人员", description="日常业务操作人员")
        db.add(operator)
        roles[OPERATOR_ROLE_CODE] = operator
        report.inserted += 1
    operator.is_system = False
    operator.data_scope = "own"

    existing_codes = {p.code for p in operator.permissions}
    missing = [perms[c] for c in OPERATOR_BASE_PERMISSIONS if c in perms and c not in existing_codes]
    if missing:
        operator.permissions = list(operator.permissions) + missing
        report.updated += 1

    await db.flush()
    report.details = {"admin": ADMIN_ROLE_CODE, "operator_added": len(missing)}
    return report


async def backfill_created_by(db: AsyncSession, fallback_user_id: int) -> BackfillReport:
    """规范化四类个人资源的 created_by。"""
    report = BackfillReport()

    user_rows = (await db.execute(select(User.id, User.username))).all()
    username_to_id = {username: int(user_id) for user_id, username in user_rows}

    for model, key in (
        (Agent, "agents"),
        (Prompt, "prompts"),
        (KnowledgeBase, "knowledge_bases"),
        (Tool, "tools"),
    ):
        rows = (await db.scalars(select(model))).all()
        table_counts = {"preserved": 0, "mapped": 0, "backfilled": 0}
        for row in rows:
            raw = getattr(row, "created_by", None)
            normalized = normalize_owner_value(raw, username_to_id, fallback_user_id)

            if raw is None or not str(raw).strip():
                table_counts["backfilled"] += 1
            elif str(raw).strip().isdigit():
                table_counts["preserved"] += 1
            elif str(raw).strip() in username_to_id:
                table_counts["mapped"] += 1
            else:
                table_counts["backfilled"] += 1

            if str(raw) != normalized:
                row.created_by = normalized

        report.details[key] = table_counts
        report.preserved += table_counts["preserved"]
        report.mapped += table_counts["mapped"]
        report.backfilled += table_counts["backfilled"]

    await db.flush()
    return report


async def sync_all(db: AsyncSession, fallback_user_id: int | None = None) -> tuple[SeedReport, BackfillReport | None]:
    role_report = await sync_builtin_roles(db)
    backfill_report = None
    if fallback_user_id is not None:
        backfill_report = await backfill_created_by(db, fallback_user_id)
    return role_report, backfill_report
