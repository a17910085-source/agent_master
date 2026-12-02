from sqlalchemy.ext.asyncio import AsyncSession

from src.core.base_repository import BaseRepository
from src.modules.permission.model import Permission
from src.modules.role.model import role_permissions
from sqlalchemy import func, select


class PermissionRepository(BaseRepository[Permission]):
    SEARCH_FIELDS = ["code", "name"]

    def __init__(self, db: AsyncSession) -> None:
        super().__init__(Permission, db)

    async def get_by_code(self, code: str) -> Permission | None:
        return await self.db.scalar(select(Permission).where(Permission.code == code))

    async def get_by_ids(self, ids: list[int]) -> list[Permission]:
        if not ids:
            return []
        result = await self.db.scalars(select(Permission).where(Permission.id.in_(ids)))
        return list(result.all())

    async def role_count_for_permission(self, permission_id: int) -> int:
        total = await self.db.scalar(
            select(func.count()).select_from(role_permissions).where(
                role_permissions.c.permission_id == permission_id
            )
        )
        return int(total or 0)

    async def list_catalog(self) -> list[Permission]:
        """权限目录：排除系统保留码 `*` 与资源级通配码。"""
        stmt = (
            select(Permission)
            .where(Permission.code != "*", ~Permission.code.like("%:*"))
            .order_by(Permission.id.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[Permission], int]:
        return await self.get_page(
            offset, limit, keyword, self.SEARCH_FIELDS,
            extra_conditions=[Permission.code != "*", ~Permission.code.like("%:*")],
        )
