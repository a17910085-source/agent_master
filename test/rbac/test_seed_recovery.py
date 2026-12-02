import asyncio

from sqlalchemy import func, select

from src.modules.agent.model import Agent
from src.modules.permission.model import Permission
from src.modules.role.model import Role
from src.modules.user.model import User
from src.rbac.bootstrap import ensure_superuser, reset_superuser_password
from src.rbac.permissions import (
    OPERATOR_BASE_PERMISSIONS,
    PERMISSION_REGISTRY,
    WILDCARD_ALIASES,
)
from src.rbac.seed import backfill_created_by, sync_builtin_roles
from src.utils.password_utils import verify_password


def test_seed_is_idempotent(seeded, session_factory):
    async def run():
        async with session_factory() as db:
            await sync_builtin_roles(db)
            await sync_builtin_roles(db)
            await db.commit()

            registry_codes = [p.code for p in PERMISSION_REGISTRY]
            count = await db.scalar(
                select(func.count()).select_from(Permission).where(Permission.code.in_(registry_codes))
            )
            assert count == 64
            assert await db.scalar(select(Permission).where(Permission.code == "*")) is not None
            for alias in WILDCARD_ALIASES:
                assert await db.scalar(select(Permission).where(Permission.code == alias)) is not None

            admin = await db.scalar(select(Role).where(Role.code == "admin"))
            operator = await db.scalar(select(Role).where(Role.code == "operator"))
            assert admin.is_system is True
            assert admin.data_scope == "all"
            assert [p.code for p in admin.permissions] == ["*"]
            assert operator.is_system is False
            assert operator.data_scope == "own"
            operator_codes = {p.code for p in operator.permissions}
            assert set(OPERATOR_BASE_PERMISSIONS).issubset(operator_codes)

    asyncio.run(run())


def test_backfill_created_by(seeded, session_factory):
    async def run():
        async with session_factory() as db:
            db.add_all([
                Agent(name="by-username", type="chat", created_by="admin"),
                Agent(name="by-null", type="chat", created_by=None),
                Agent(name="by-id", type="chat", created_by="2"),
                Agent(name="by-invalid", type="chat", created_by="not-a-user"),
            ])
            await db.flush()

            report = await backfill_created_by(db, seeded["admin"])
            await db.commit()
            assert report.changed >= 3

            rows = {
                a.name: a.created_by
                for a in (await db.scalars(select(Agent))).all()
            }
            assert rows["by-username"] == str(seeded["admin"])
            assert rows["by-null"] == str(seeded["admin"])
            assert rows["by-id"] == "2"
            assert rows["by-invalid"] == str(seeded["admin"])

    asyncio.run(run())


def test_superuser_recovery(seeded, session_factory):
    async def run():
        async with session_factory() as db:
            user = await ensure_superuser(db, username="recover", password="pw123456")
            await db.commit()
            assert user.is_superuser is True
            assert user.is_active is True
            assert verify_password("pw123456", user.hashed_password)
            assert any(r.code == "admin" for r in user.roles)

            first_version = user.token_version
            await reset_superuser_password(db, "recover", "newpw123456")
            await db.commit()
            await db.refresh(user)
            assert user.token_version == first_version + 1
            assert verify_password("newpw123456", user.hashed_password)

            # 再次 ensure 不产生重复用户
            await ensure_superuser(db, username="recover", password="pw123456")
            await db.commit()
            count = await db.scalar(
                select(func.count()).select_from(User).where(User.username == "recover")
            )
            assert count == 1

    asyncio.run(run())
