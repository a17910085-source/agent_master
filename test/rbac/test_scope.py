from types import SimpleNamespace

import pytest

from src.core.exceptions import ERR_NOT_FOUND, BizException
from src.rbac.context import build_auth_context
from src.rbac.scope import (
    ensure_owner,
    is_owner,
    normalize_owner_value,
    resolve_data_scope,
    scope_rank,
)


def _user(user_id=1, superuser=False, roles=()):
    return SimpleNamespace(id=user_id, is_superuser=superuser, roles=list(roles))


def test_superuser_scope_is_all():
    user = _user(superuser=True, roles=[SimpleNamespace(data_scope="own")])
    assert resolve_data_scope(user) == "all"


def test_any_all_role_wins():
    user = _user(roles=[SimpleNamespace(data_scope="own"), SimpleNamespace(data_scope="all")])
    assert resolve_data_scope(user) == "all"


def test_own_when_only_own_roles():
    user = _user(roles=[SimpleNamespace(data_scope="own")])
    assert resolve_data_scope(user) == "own"


def test_none_when_no_roles():
    assert resolve_data_scope(_user()) == "none"


def test_scope_rank_order():
    assert scope_rank("all") > scope_rank("own") > scope_rank("none")


def test_normalize_owner_value():
    mapping = {"admin": 7}
    assert normalize_owner_value("3", mapping, 9) == "3"
    assert normalize_owner_value(" 3 ", mapping, 9) == "3"
    assert normalize_owner_value("admin", mapping, 9) == "7"
    assert normalize_owner_value(None, mapping, 9) == "9"
    assert normalize_owner_value("", mapping, 9) == "9"
    assert normalize_owner_value("a@b.com", mapping, 9) == "9"


def test_is_owner_all_and_superuser():
    resource = SimpleNamespace(created_by="99")
    all_ctx = build_auth_context(_user(1, roles=[SimpleNamespace(data_scope="all", permissions=[])]))
    super_ctx = build_auth_context(_user(1, superuser=True))
    assert is_owner(resource, all_ctx) is True
    assert is_owner(resource, super_ctx) is True


def test_ensure_owner_hides_resource_name():
    ctx = build_auth_context(_user(1, roles=[SimpleNamespace(data_scope="own", permissions=[])]))
    resource = SimpleNamespace(created_by="2", name="secret")
    with pytest.raises(BizException) as exc:
        ensure_owner(resource, ctx, "agent")
    assert exc.value.code == ERR_NOT_FOUND
    assert exc.value.http_status == 404
    assert "secret" not in exc.value.message


def test_ensure_owner_missing_and_other_are_isomorphic():
    ctx = build_auth_context(_user(1, roles=[SimpleNamespace(data_scope="own", permissions=[])]))
    messages = []
    for resource in (None, SimpleNamespace(created_by="2")):
        with pytest.raises(BizException) as exc:
            ensure_owner(resource, ctx, "agent")
        messages.append((exc.value.code, exc.value.message, exc.value.http_status))
    assert messages[0] == messages[1]
