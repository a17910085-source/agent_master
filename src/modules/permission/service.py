from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.permission.schema import PermissionUpdate
from src.core.exceptions import (
    ERR_PERM_NOT_FOUND,
    ERR_PERM_NOT_FOUND_MSG,
    ERR_PERMISSION_IN_USE,
    BizException,
)
from src.modules.permission.model import Permission
from src.modules.permission.repository import PermissionRepository
from src.modules.permission.schema import PermissionCreate
from src.rbac.permissions import RESOURCES, is_reserved_code


class PermissionService:
    def __init__(self, db: AsyncSession) -> None:
        self.repo = PermissionRepository(db)

    async def create_permission(self, data: PermissionCreate) -> Permission:
        # 权限码格式：<resource>:<action>，资源属于固定清单；保留/通配码不可手工创建
        if is_reserved_code(data.code):
            raise BizException(code=400, message="系统保留权限码不可手工创建")
        if ":" not in data.code:
            raise BizException(code=400, message="权限码格式必须为 资源:动作")
        resource, action = data.code.split(":", 1)
        if resource not in RESOURCES or not action or ":" in action:
            raise BizException(code=400, message="权限码格式不合法")

        # 1. 检查 code 是否已存在，已存在则抛 BizException
        perm = await self.repo.get_by_code(data.code)
        if perm:
            raise BizException(code=30001, message="权限码已存在")

        # 2. 创建 Permission 对象
        perm = Permission(code=data.code, name=data.name, description=data.description)
        # 3. 调用 repo.create() 保存； 数据库保存后，perm对象中还会有 id 字段
        await self.repo.create(perm)
        return perm

    async def get_permission(self, permission_id: int) -> Permission:
        # 查不到抛 BizException(code=404)
        perm = await self.repo.get_by_id(permission_id)
        if not perm or is_reserved_code(perm.code):
            raise BizException(code=ERR_PERM_NOT_FOUND, message=ERR_PERM_NOT_FOUND_MSG)

        return perm

    async def list_permissions(self) -> list[Permission]:
        # 权限目录只读，隐藏系统保留码 `*`
        return await self.repo.list_catalog()

    async def update_permission(self, permission_id: int, data: PermissionUpdate) -> Permission:
        # 1. 查找权限，不存在抛异常
        perm = await self.get_permission(permission_id)

        # 2. 只更新 data 中非 None 的字段
        if data.name:
            perm.name = data.name
        if data.description:
            perm.description = data.description

        # 3. 调用 repo.update()
        return await self.repo.update(perm)

    async def delete_permission(self, permission_id: int) -> None:
        perm = await self.get_permission(permission_id)

        if is_reserved_code(perm.code):
            raise BizException(code=ERR_PERMISSION_IN_USE, message="系统保留权限不可删除")

        count = await self.repo.role_count_for_permission(permission_id)
        if count > 0:
            raise BizException(
                code=ERR_PERMISSION_IN_USE,
                message=f"权限仍被 {count} 个角色引用，无法删除",
            )

        await self.repo.delete(perm)

    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[Permission], int]:
        return await self.repo.search_page(offset, limit, keyword)
