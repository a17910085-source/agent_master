"""启动 / CI 路由访问校验（PRD 10.2 第 5 条）。

扫描全部已注册路由：每条 `/api/v1` 路由必须登记访问分类；PERMISSION 路由
必须挂载与登记码一致的 `require_permission` 依赖；AUTH_ONLY 路由必须挂认证依赖。
"""

from __future__ import annotations

from typing import Any, Iterator

from fastapi import FastAPI
from fastapi.routing import APIRoute

from src.rbac.access_rules import (
    ACCESS_RULES,
    RouteAccessKind,
    get_route_access,
)
from src.rbac.permissions import PERMISSION_MAP


def _iter_dependency_calls(dependant: Any) -> Iterator[Any]:
    for dependency in getattr(dependant, "dependencies", []) or []:
        call = getattr(dependency, "call", None)
        if call is not None:
            yield call
        yield from _iter_dependency_calls(dependency)


def _route_markers(route: APIRoute) -> tuple[list[str], bool]:
    codes: list[str] = []
    auth_only = False
    for call in _iter_dependency_calls(route.dependant):
        code = getattr(call, "__rbac_permission__", None)
        if code:
            codes.append(code)
        if getattr(call, "__rbac_auth_only__", False):
            auth_only = True
    return codes, auth_only


def _is_checked_path(path: str) -> bool:
    return path.startswith("/api/v1") or path == "/health"


def validate_route_access(app: FastAPI) -> None:
    problems: list[str] = []

    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        if not _is_checked_path(route.path):
            continue

        methods = {m.upper() for m in (route.methods or set())} - {"HEAD", "OPTIONS"}
        if not methods:
            continue

        codes, auth_only = _route_markers(route)

        for method in sorted(methods):
            access = get_route_access(method, route.path)
            if access is None:
                problems.append(f"未登记访问规则: {method} {route.path}")
                continue

            if access.kind == RouteAccessKind.PERMISSION:
                code = access.permission_code or ""
                if code not in PERMISSION_MAP:
                    problems.append(
                        f"登记的权限码不在注册表: {method} {route.path} -> {code}"
                    )
                if code not in codes:
                    problems.append(
                        f"路由未挂载对应权限依赖: {method} {route.path} 需要 {code}"
                    )
            elif access.kind == RouteAccessKind.AUTH_ONLY:
                if not auth_only:
                    problems.append(
                        f"AUTH_ONLY 路由缺少认证依赖: {method} {route.path}"
                    )

    if problems:
        raise RuntimeError(
            "RBAC 路由访问校验失败（默认拒绝保护）：\n  - " + "\n  - ".join(problems)
        )


def main() -> int:
    from src.main import create_app

    try:
        validate_route_access(create_app())
    except RuntimeError as exc:
        print(exc)
        return 1
    print("RBAC 路由访问校验通过")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
