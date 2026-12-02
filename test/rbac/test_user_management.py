import asyncio
import pytest

from src.core.exceptions import ERR_LAST_SUPERUSER, BizException
from src.modules.user.model import User
from src.rbac.policy import UserPolicy


def _grant_operator_admin_caps(client, seeded, admin_headers):
    perms = client.get("/api/v1/permissions/", headers=admin_headers).json()["data"]
    ids = {p["code"]: p["id"] for p in perms}
    codes = [
        "user:list", "user:update", "user:assign-role",
        "user:reset-password", "user:delete",
    ]
    resp = client.put(
        f"/api/v1/roles/{seeded['operator_role']}/permissions",
        json={"permission_ids": [ids[c] for c in codes]},
        headers=admin_headers,
    )
    assert resp.status_code == 200


def test_delete_self_returns_40901(client, seeded, auth):
    resp = client.delete(f"/api/v1/users/{seeded['admin']}", headers=auth(seeded["admin"]))
    assert resp.status_code == 409
    assert resp.json()["code"] == 40901


def test_disable_self_returns_40901(client, seeded, auth):
    resp = client.put(
        f"/api/v1/users/{seeded['admin']}/status",
        json={"is_active": False},
        headers=auth(seeded["admin"]),
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40901


def test_admin_reset_password_invalidates_old_token(client, seeded, auth):
    old_headers = auth(seeded["operator"])
    assert client.get("/api/v1/users/me", headers=old_headers).status_code == 200

    resp = client.put(
        f"/api/v1/users/{seeded['operator']}/password",
        json={"new_password": "654321"},
        headers=auth(seeded["admin"]),
    )
    assert resp.status_code == 200

    after = client.get("/api/v1/users/me", headers=old_headers)
    assert after.status_code == 401
    assert after.json()["code"] == 40100


def test_change_own_password_invalidates_old_token(client, seeded, auth):
    old_headers = auth(seeded["operator"])
    resp = client.put(
        "/api/v1/users/me/password",
        json={"old_password": "123456", "new_password": "654321"},
        headers=old_headers,
    )
    assert resp.status_code == 200

    after = client.get("/api/v1/users/me", headers=old_headers)
    assert after.status_code == 401
    assert after.json()["code"] == 40100

    new_headers = auth(seeded["operator"], token_version=1)
    assert client.get("/api/v1/users/me", headers=new_headers).status_code == 200


def test_change_password_wrong_old_returns_business_error(client, seeded, auth):
    resp = client.put(
        "/api/v1/users/me/password",
        json={"old_password": "wrong", "new_password": "654321"},
        headers=auth(seeded["operator"]),
    )
    # 业务失败保持 HTTP 200 + 业务码，避免前端登录守卫误判
    assert resp.status_code == 200
    assert resp.json()["code"] == 10003


def test_non_superuser_cannot_touch_superuser(client, seeded, auth):
    admin_headers = auth(seeded["admin"])
    _grant_operator_admin_caps(client, seeded, admin_headers)
    op_headers = auth(seeded["operator"])

    resp = client.put(
        f"/api/v1/users/{seeded['admin']}/status",
        json={"is_active": False},
        headers=op_headers,
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40907

    resp = client.put(
        f"/api/v1/users/{seeded['admin']}/password",
        json={"new_password": "654321"},
        headers=op_headers,
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40907

    resp = client.delete(f"/api/v1/users/{seeded['admin']}", headers=op_headers)
    assert resp.status_code == 409
    assert resp.json()["code"] == 40907


def test_non_superuser_cannot_assign_system_role(client, seeded, auth):
    admin_headers = auth(seeded["admin"])
    _grant_operator_admin_caps(client, seeded, admin_headers)

    resp = client.put(
        f"/api/v1/users/{seeded['plain']}/roles",
        json={"role_ids": [seeded["admin_role"]]},
        headers=auth(seeded["operator"]),
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40906


def test_non_superuser_cannot_change_own_roles(client, seeded, auth):
    admin_headers = auth(seeded["admin"])
    _grant_operator_admin_caps(client, seeded, admin_headers)

    resp = client.put(
        f"/api/v1/users/{seeded['operator']}/roles",
        json={"role_ids": []},
        headers=auth(seeded["operator"]),
    )
    assert resp.status_code == 403
    assert resp.json()["code"] == 40300


def test_non_superuser_can_disable_lower_privilege_user(client, seeded, auth):
    admin_headers = auth(seeded["admin"])
    _grant_operator_admin_caps(client, seeded, admin_headers)

    resp = client.put(
        f"/api/v1/users/{seeded['plain']}/status",
        json={"is_active": False},
        headers=auth(seeded["operator"]),
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["is_active"] is False


def test_delete_user_keeps_owned_resources(client, seeded, auth):
    resp = client.delete(
        f"/api/v1/users/{seeded['operator']}", headers=auth(seeded["admin"])
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["deleted"] is True
    assert data["resources"]["agents"] == 1

    # 资源保留为孤儿资源，超管仍可见
    still = client.get(
        f"/api/v1/agents/{seeded['operator_agent']}", headers=auth(seeded["admin"])
    )
    assert still.status_code == 200

    # 用户已被删除（平台资源不存在维持 HTTP 200 + 业务码）
    missing = client.get(f"/api/v1/users/{seeded['operator']}", headers=auth(seeded["admin"]))
    assert missing.status_code == 200
    assert missing.json()["code"] == 404


def test_last_superuser_policy(seeded, session_factory):
    async def run():
        async with session_factory() as db:
            admin = await db.get(User, seeded["admin"])
            admin.is_superuser = False
            target = User(
                username="su2", email="su2@example.com",
                hashed_password="x", is_active=True, is_superuser=True,
            )
            db.add(target)
            await db.flush()
            with pytest.raises(BizException) as exc:
                await UserPolicy.assert_not_last_superuser(db, target)
            return exc.value.code

    assert asyncio.run(run()) == ERR_LAST_SUPERUSER
