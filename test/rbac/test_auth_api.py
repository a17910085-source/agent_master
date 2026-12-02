from src.utils.jwt_utils import encode_jwt


def test_missing_token_returns_40100(client):
    resp = client.get("/api/v1/users")
    assert resp.status_code == 401
    body = resp.json()
    assert body["code"] == 40100
    assert set(body) == {"code", "message", "data"}
    assert "detail" not in body


def test_invalid_token_returns_40100(client):
    resp = client.get("/api/v1/users", headers={"Authorization": "Bearer not-a-token"})
    assert resp.status_code == 401
    assert resp.json()["code"] == 40100


def test_old_token_without_ver_returns_40100(client, auth):
    token = encode_jwt({"sub": "1"})
    resp = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401
    assert resp.json()["code"] == 40100


def test_disabled_user_returns_40101(client, seeded, auth):
    resp = client.get("/api/v1/users/me", headers=auth(seeded["disabled"]))
    assert resp.status_code == 401
    assert resp.json()["code"] == 40101


def test_deleted_user_returns_40101(client, auth):
    resp = client.get("/api/v1/users/me", headers=auth(99999))
    assert resp.status_code == 401
    assert resp.json()["code"] == 40101


def test_superuser_can_access_protected_route(client, seeded, auth):
    resp = client.get("/api/v1/users", headers=auth(seeded["admin"]))
    assert resp.status_code == 200
    assert resp.json()["code"] == 200


def test_no_permission_returns_40300(client, seeded, auth):
    resp = client.get("/api/v1/users", headers=auth(seeded["operator"]))
    assert resp.status_code == 403
    assert resp.json()["code"] == 40300


def test_me_returns_full_context(client, seeded, auth):
    resp = client.get("/api/v1/users/me", headers=auth(seeded["admin"]))
    data = resp.json()["data"]
    assert data["permissions"] == ["*"]
    assert data["data_scope"] == "all"
    assert data["roles"][0]["code"] == "admin"
    assert "hashed_password" not in data


def test_operator_me_returns_wildcard_permissions(client, seeded, auth):
    resp = client.get("/api/v1/users/me", headers=auth(seeded["operator"]))
    data = resp.json()["data"]
    assert data["data_scope"] == "own"
    assert "agent:*" in data["permissions"]


def test_plain_user_me_has_none_scope(client, seeded, auth):
    resp = client.get("/api/v1/users/me", headers=auth(seeded["plain"]))
    data = resp.json()["data"]
    assert data["permissions"] == []
    assert data["data_scope"] == "none"
    assert data["roles"] == []


def test_own_scope_cannot_read_other_agent(client, seeded, auth):
    resp = client.get(f"/api/v1/agents/{seeded['admin_agent']}", headers=auth(seeded["operator"]))
    assert resp.status_code == 404
    assert resp.json()["code"] == 40401


def test_own_scope_can_read_own_agent(client, seeded, auth):
    resp = client.get(f"/api/v1/agents/{seeded['operator_agent']}", headers=auth(seeded["operator"]))
    assert resp.status_code == 200


def test_own_scope_list_only_own(client, seeded, auth):
    resp = client.get("/api/v1/agents", headers=auth(seeded["operator"]))
    data = resp.json()["data"]
    assert data["total"] == 1
    assert data["items"][0]["created_by"] == str(seeded["operator"])


def test_all_scope_list_returns_all(client, seeded, auth):
    resp = client.get("/api/v1/agents", headers=auth(seeded["admin"]))
    assert resp.json()["data"]["total"] == 2


def test_create_sets_owner_and_ignores_client_value(client, seeded, auth):
    resp = client.post(
        "/api/v1/agents",
        json={"name": "forged", "type": "chat", "created_by": "999"},
        headers=auth(seeded["operator"]),
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["created_by"] == str(seeded["operator"])


def test_builtin_tool_visible_to_own_scope(client, seeded, auth):
    resp = client.get("/api/v1/tools", headers=auth(seeded["operator"]))
    data = resp.json()["data"]
    assert data["total"] == 2
    names = {item["name"] for item in data["items"]}
    assert names == {"builtin-tool", "operator-tool"}


def test_builtin_tool_readable_but_other_custom_tool_hidden(client, seeded, auth):
    ok = client.get(f"/api/v1/tools/{seeded['builtin_tool']}", headers=auth(seeded["operator"]))
    assert ok.status_code == 200

    denied = client.get(f"/api/v1/tools/{seeded['admin_tool']}", headers=auth(seeded["operator"]))
    assert denied.status_code == 404
    assert denied.json()["code"] == 40401
