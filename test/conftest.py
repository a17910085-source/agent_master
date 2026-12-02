"""RBAC 测试夹具：隔离的 SQLite 测试库 + 应用客户端。

不使用开发库 chenguang.db；每个测试函数重建表并写入固定种子。
"""

from __future__ import annotations

import asyncio
import os
import tempfile
from pathlib import Path

os.environ.setdefault("APP_DEBUG", "false")

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

# 导入全部 ORM 模型，确保 Base.metadata 完整
import src.modules.agent.model  # noqa: F401
import src.modules.knowledge.model  # noqa: F401
import src.modules.model.model  # noqa: F401
import src.modules.permission.model  # noqa: F401
import src.modules.prompt.model  # noqa: F401
import src.modules.provider.model  # noqa: F401
import src.modules.role.model  # noqa: F401
import src.modules.tool.model  # noqa: F401
import src.modules.user.model  # noqa: F401
from src.core.base_model import Base
from src.modules.agent.model import Agent
from src.modules.permission.model import Permission
from src.modules.role.model import Role
from src.modules.tool.model import Tool
from src.modules.user.model import User

import src.infra.database as db_module

TEST_DB = Path(tempfile.mkdtemp(prefix="chenguang_rbac_")) / "test.db"
test_engine = create_async_engine(
    f"sqlite+aiosqlite:///{TEST_DB}",
    poolclass=NullPool,
    future=True,
)
TestSessionLocal = async_sessionmaker(test_engine, expire_on_commit=False)

# 让 get_db / 认证中间件都使用测试库
db_module.engine = test_engine
db_module.AsyncSessionLocal = TestSessionLocal

import src.rbac.middleware as rbac_middleware  # noqa: E402

rbac_middleware.AsyncSessionLocal = TestSessionLocal

from src.main import app  # noqa: E402
from src.rbac.seed import sync_builtin_roles  # noqa: E402
from src.utils.password_utils import hash_password  # noqa: E402


async def _reset_and_seed() -> dict[str, int]:
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with TestSessionLocal() as db:
        await sync_builtin_roles(db)

        admin_role = await db.scalar(select(Role).where(Role.code == "admin"))
        operator_role = await db.scalar(select(Role).where(Role.code == "operator"))

        admin = User(
            username="admin", email="admin@example.com",
            hashed_password=hash_password("123456"),
            is_active=True, is_superuser=True, token_version=0,
            roles=[admin_role],
        )
        operator = User(
            username="operator", email="operator@example.com",
            hashed_password=hash_password("123456"),
            is_active=True, is_superuser=False, token_version=0,
            roles=[operator_role],
        )
        plain = User(
            username="plain", email="plain@example.com",
            hashed_password=hash_password("123456"),
            is_active=True, is_superuser=False, token_version=0,
        )
        disabled = User(
            username="disabled", email="disabled@example.com",
            hashed_password=hash_password("123456"),
            is_active=False, is_superuser=False, token_version=0,
        )
        db.add_all([admin, operator, plain, disabled])
        await db.flush()

        custom_perm = Permission(code="custom:read", name="自定义权限", description="测试用")
        custom_role = Role(
            code="custom", name="自定义角色", description="测试用",
            data_scope="own", is_system=False, permissions=[custom_perm],
        )
        db.add_all([custom_perm, custom_role])
        await db.flush()

        admin_agent = Agent(name="admin-agent", type="chat", status="draft", version="v0.1",
                            created_by=str(admin.id))
        operator_agent = Agent(name="operator-agent", type="chat", status="draft", version="v0.1",
                               created_by=str(operator.id))
        builtin_tool = Tool(name="builtin-tool", type="builtin", status="enabled",
                            created_by="1", config={})
        operator_tool = Tool(name="operator-tool", type="http_api", status="enabled",
                             created_by=str(operator.id), config={})
        admin_tool = Tool(name="admin-tool", type="http_api", status="enabled",
                          created_by=str(admin.id), config={})
        db.add_all([
            admin_agent, operator_agent,
            builtin_tool, operator_tool, admin_tool,
        ])
        await db.flush()
        await db.commit()

        return {
            "admin": admin.id,
            "operator": operator.id,
            "plain": plain.id,
            "disabled": disabled.id,
            "operator_role": operator_role.id,
            "admin_role": admin_role.id,
            "custom_role": custom_role.id,
            "custom_perm": custom_perm.id,
            "admin_agent": admin_agent.id,
            "operator_agent": operator_agent.id,
            "builtin_tool": builtin_tool.id,
            "operator_tool": operator_tool.id,
            "admin_tool": admin_tool.id,
        }


@pytest.fixture()
def seeded() -> dict[str, int]:
    return asyncio.run(_reset_and_seed())


@pytest.fixture()
def session_factory():
    return TestSessionLocal


@pytest.fixture()
def client(seeded):
    from fastapi.testclient import TestClient

    return TestClient(app, raise_server_exceptions=False)


def auth_header(user_id: int, token_version: int = 0) -> dict[str, str]:
    from src.utils.jwt_utils import encode_jwt

    token = encode_jwt({"sub": str(user_id), "ver": token_version})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def auth():
    return auth_header
