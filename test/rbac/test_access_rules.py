import pytest
from fastapi import FastAPI

from src.main import app
from src.rbac.access_rules import (
    ACCESS_RULES,
    RouteAccessKind,
    get_route_access,
    is_public_path,
)
from src.rbac.route_registry import validate_route_access


def test_public_paths_exact():
    assert is_public_path("GET", "/health") is True
    assert is_public_path("GET", "/api/v1/captcha") is True
    assert is_public_path("POST", "/api/v1/auth/login") is True


def test_post_captcha_is_not_public():
    assert is_public_path("POST", "/api/v1/captcha") is False


def test_docs_whitelist_only_in_dev():
    assert is_public_path("GET", "/docs", "dev") is True
    assert is_public_path("GET", "/docs", "production") is False


def test_route_access_lookup():
    me = get_route_access("GET", "/api/v1/users/me")
    assert me.kind == RouteAccessKind.AUTH_ONLY

    agents = get_route_access("GET", "/api/v1/agents")
    assert agents.kind == RouteAccessKind.PERMISSION
    assert agents.permission_code == "agent:list"


def test_path_parameter_template_key():
    access = get_route_access("GET", "/api/v1/users/{user_id}")
    assert access.permission_code == "user:list"


def test_trailing_slash_fallback():
    assert get_route_access("GET", "/api/v1/roles").permission_code == "role:list"
    assert get_route_access("GET", "/api/v1/roles/").permission_code == "role:list"


def test_classified_route_passes():
    validate_route_access(app)


def test_api_route_without_access_raises():
    bad = FastAPI()

    @bad.get("/api/v1/unknown")
    async def unknown():
        return {}

    with pytest.raises(RuntimeError) as exc:
        validate_route_access(bad)
    assert "未登记访问规则" in str(exc.value)
    assert "/api/v1/unknown" in str(exc.value)


def test_permission_route_without_dependency_raises():
    bad = FastAPI()

    @bad.get("/api/v1/agents")
    async def agents():
        return {}

    with pytest.raises(RuntimeError) as exc:
        validate_route_access(bad)
    assert "agent:list" in str(exc.value)


def test_all_access_permission_codes_exist():
    from src.rbac.permissions import PERMISSION_MAP

    for access in ACCESS_RULES.values():
        if access.kind == RouteAccessKind.PERMISSION:
            assert access.permission_code in PERMISSION_MAP
