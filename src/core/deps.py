"""通用依赖：分页参数 + RBAC 认证/权限依赖（兼容旧导入路径）。"""

from fastapi.params import Query

from src.rbac.dependencies import (  # noqa: F401  (旧代码统一从 core.deps 导入)
    get_auth_context,
    get_current_user,
    require_permission,
    require_superuser,
)


class PageParams:
    """通用分页参数，通过 Depends 注入到接口中"""

    def __init__(
        self,
        page: int = Query(1, ge=1, description="页码，从1开始"),
        page_size: int = Query(10, ge=1, le=100, description="每页条数"),
        keyword: str | None = Query(None, description="搜索关键词"),
    ):
        self.page = page
        self.page_size = page_size
        self.keyword = keyword

    @property
    def offset(self) -> int:
        """计算 SQL OFFSET"""
        return (self.page - 1) * self.page_size
