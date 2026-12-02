from sqlalchemy.ext.asyncio import AsyncSession
from src.core.base_repository import BaseRepository
from src.modules.role.model import Role, user_roles
from sqlalchemy import func, select


class RoleRepository(BaseRepository[Role]):
    SEARCH_FIELDS = ['name', 'code']

    def __init__(self, db: AsyncSession):
        super().__init__(Role, db)

    async def get_by_code(self, code: str) -> Role | None:
        # 根据 code 查询角色
        stmt = select(Role).where(Role.code == code)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_ids(self, ids: list[int]) -> list[Role]:
        # 根据 ID 列表批量查询角色
        # 用于用户分配角色时批量校验角色是否存在
        if not ids:
            return []
        stmt = select(Role).where(Role.id.in_(ids))
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def user_count_for_role(self, role_id: int) -> int:
        """统计 user_roles 中的引用数（不是启用用户数）。"""
        total = await self.db.scalar(
            select(func.count()).select_from(user_roles).where(user_roles.c.role_id == role_id)
        )
        return int(total or 0)

    async def user_counts(self, role_ids: list[int]) -> dict[int, int]:
        if not role_ids:
            return {}
        stmt = (
            select(user_roles.c.role_id, func.count())
            .where(user_roles.c.role_id.in_(role_ids))
            .group_by(user_roles.c.role_id)
        )
        rows = (await self.db.execute(stmt)).all()
        return {int(role_id): int(count) for role_id, count in rows}

    # 分页搜索
    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[Role], int]:
        return await self.get_page(offset, limit, keyword, self.SEARCH_FIELDS)
