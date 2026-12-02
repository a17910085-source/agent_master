from types import SimpleNamespace

import pytest

from src.core.exceptions import BizException
from src.rbac.permissions import PERMISSION_CODES
from src.rbac.policy import RolePolicy


def _permission_ids(client, admin_headers):
    perms = client.get("/api/v1/permissions/", headers=admin_headers).json()["data"]
    return {p["code"]: p["id"] for p in perms}


def test_catalog_excludes_system_and_wildcard_codes(client, seeded, auth):
    resp = client.get("/api/v1/permissions/", headers=auth(seeded["admin"]))
    codes = {p["code"] for p in resp.json()["data"]}
    assert "*" not in codes
    assert "agent:*" not in codes
    assert codes == set(PERMISSION_CODES) | {"custom:read"}


def test_permission_search_excludes_reserved(client, seeded, auth):
    resp = client.get("/api/v1/permissions/search", headers=auth(seeded["admin"]))
    data = resp.json()["data"]
    codes = {p["code"] for p in data["items"]}
    assert "*" not in codes
    assert all(not c.endswith(":*") for c in codes)
    assert data["total"] == len(PERMISSION_CODES) + 1


def test_delete_system_role_returns_40903(client, seeded, auth):
    resp = client.delete(
        f"/api/v1/roles/{seeded['admin_role']}", headers=auth(seeded["admin"])
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40903


def test_modify_system_role_scope_returns_40903(client, seeded, auth):
    resp = client.put(
        f"/api/v1/roles/{seeded['admin_role']}",
        json={"data_scope": "own"},
        headers=auth(seeded["admin"]),
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40903


def test_admin_role_permissions_are_locked(client, seeded, auth):
    ids = _permission_ids(client, auth(seeded["admin"]))
    resp = client.put(
        f"/api/v1/roles/{seeded['admin_role']}/permissions",
        json={"permission_ids": [ids["user:list"]]},
        headers=auth(seeded["admin"]),
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40903

    detail = client.get(f"/api/v1/roles/{seeded['admin_role']}", headers=auth(seeded["admin"]))
    codes = [p["code"] for p in detail.json()["data"]["permissions"]]
    assert codes == ["*"]


def test_delete_role_in_use_returns_40904(client, seeded, auth):
    resp = client.delete(
        f"/api/v1/roles/{seeded['operator_role']}", headers=auth(seeded["admin"])
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40904


def test_delete_unused_custom_role_succeeds(client, seeded, auth):
    resp = client.delete(
        f"/api/v1/roles/{seeded['custom_role']}", headers=auth(seeded["admin"])
    )
    assert resp.status_code == 200


def test_delete_permission_in_use_returns_40905(client, seeded, auth):
    resp = client.delete(
        f"/api/v1/permissions/{seeded['custom_perm']}", headers=auth(seeded["admin"])
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40905


def test_role_list_returns_user_count(client, seeded, auth):
    roles = client.get("/api/v1/roles/", headers=auth(seeded["admin"])).json()["data"]
    by_code = {r["code"]: r for r in roles}
    assert by_code["admin"]["user_count"] == 1
    assert by_code["operator"]["user_count"] == 1
    assert by_code["custom"]["user_count"] == 0


def test_duplicate_role_code_returns_business_error(client, seeded, auth):
    resp = client.post(
        "/api/v1/roles",
        json={"code": "operator", "name": "重复"},
        headers=auth(seeded["admin"]),
    )
    assert resp.status_code == 200
    assert resp.json()["code"] == 400


def test_p2_permission_create_superuser_only(client, seeded, auth):
    payload = {"code": "agent:debug", "name": "调试Agent"}
    denied = client.post("/api/v1/permissions", json=payload, headers=auth(seeded["operator"]))
    assert denied.status_code == 403
    assert denied.json()["code"] == 40300

    ok = client.post("/api/v1/permissions", json=payload, headers=auth(seeded["admin"]))
    assert ok.status_code == 200
    assert ok.json()["data"]["code"] == "agent:debug"


def test_non_superuser_cannot_create_all_scope_role(client, seeded, auth):
    admin_headers = auth(seeded["admin"])
    ids = _permission_ids(client, admin_headers)
    client.put(
        f"/api/v1/roles/{seeded['operator_role']}/permissions",
        json={"permission_ids": [ids["role:create"], ids["role:list"]]},
        headers=admin_headers,
    )

    resp = client.post(
        "/api/v1/roles",
        json={"code": "evil", "name": "越权角色", "data_scope": "all"},
        headers=auth(seeded["operator"]),
    )
    assert resp.status_code == 409
    assert resp.json()["code"] == 40906


def test_role_code_immutable_policy():
    normal = SimpleNamespace(code="old", is_system=False)
    with pytest.raises(BizException) as exc:
        RolePolicy.assert_code_immutable(normal, "new")
    assert exc.value.code == 400

    system = SimpleNamespace(code="admin", is_system=True)
    with pytest.raises(BizException) as exc:
        RolePolicy.assert_code_immutable(system, "root")
    assert exc.value.code == 40903
