from collections import Counter
from types import SimpleNamespace

from src.rbac.permissions import (
    ADMIN_ROLE_CODE,
    OPERATOR_BASE_PERMISSIONS,
    PERMISSION_REGISTRY,
    RESOURCES,
    effective_permissions,
    is_permission_subset,
    match_permission,
    permission_codes,
)


def test_registry_has_64_codes():
    assert len(PERMISSION_REGISTRY) == 64
    assert "*" not in permission_codes()


def test_registry_priority_counts():
    counts = Counter(p.priority for p in PERMISSION_REGISTRY)
    assert counts == {"P0": 45, "P1": 16, "P2": 3}


def test_registry_codes_unique_and_format():
    codes = [p.code for p in PERMISSION_REGISTRY]
    assert len(codes) == len(set(codes))
    for code in codes:
        resource, action = code.split(":", 1)
        assert ":" not in action
        assert resource in RESOURCES
        assert code == code.lower()


def test_exact_match():
    assert match_permission(["agent:list"], "agent:list") is True


def test_resource_wildcard_match():
    assert match_permission(["agent:*"], "agent:update") is True
    assert match_permission(["agent:*"], "prompt:update") is False


def test_global_wildcard_match():
    assert match_permission(["*"], "anything:any") is True


def test_prefix_wildcard_not_supported():
    assert match_permission(["agent:up*"], "agent:update") is False


def test_empty_granted_denies():
    assert match_permission([], "agent:list") is False


def test_superuser_effective_permissions():
    user = SimpleNamespace(is_superuser=True, roles=[])
    assert effective_permissions(user) == frozenset({"*"})


def test_effective_permissions_union():
    user = SimpleNamespace(
        is_superuser=False,
        roles=[
            SimpleNamespace(permissions=[SimpleNamespace(code="agent:list")]),
            SimpleNamespace(permissions=[SimpleNamespace(code="prompt:list")]),
        ],
    )
    assert effective_permissions(user) == frozenset({"agent:list", "prompt:list"})


def test_permission_subset_with_wildcards():
    assert is_permission_subset({"agent:*"}, {"agent:update"}) is True
    assert is_permission_subset({"*"}, {"agent:update", "user:list"}) is True
    assert is_permission_subset(set(), {"agent:list"}) is False
    assert is_permission_subset({"agent:update"}, {"agent:list"}) is False


def test_builtin_role_baselines():
    assert ADMIN_ROLE_CODE == "admin"
    assert "agent:*" in OPERATOR_BASE_PERMISSIONS
    assert "conversation:read" in OPERATOR_BASE_PERMISSIONS
