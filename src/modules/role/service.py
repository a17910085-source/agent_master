from src.core.exceptions import ERR_FORBIDDEN, ERR_SYSTEM_ROLE, BizException
from src.modules.role.schema import RoleUpdate
from src.modules.role.model import Role
from src.modules.role.schema import RoleCreate, RoleRead
from src.modules.permission.repository import PermissionRepository
from src.modules.role.repository import RoleRepository
from sqlalchemy.ext.asyncio import AsyncSession
from src.rbac.context import AuthContext
from src.rbac.policy import RolePolicy


class RoleService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = RoleRepository(db)
        self.permission_repo = PermissionRepository(db)

    async def _to_read(self, role: Role, user_count: int | None = None) -> RoleRead:
        if user_count is None:
            user_count = await self.repo.user_count_for_role(role.id)
        data = RoleRead.model_validate(role)
        data.user_count = user_count
        return data

    async def to_reads(self, roles: list[Role]) -> list[RoleRead]:
        counts = await self.repo.user_counts([r.id for r in roles])
        result = []
        for role in roles:
            data = RoleRead.model_validate(role)
            data.user_count = counts.get(role.id, 0)
            result.append(data)
        return result

    async def create_role(self, data: RoleCreate, operator: AuthContext) -> Role:
        # 检查 code 是否已存在
        role = await self.repo.get_by_code(data.code)
        if role:
            raise BizException(code=400, message=f"角色 {data.code} 已经存在")

        RolePolicy.assert_can_set_scope(operator, data.data_scope)

        role = Role(**data.model_dump(), is_system=False)
        return await self.repo.create(role)

    async def get_role(self, role_id: int) -> Role:
        role = await self.repo.get_by_id(role_id)
        if not role:
            raise BizException(code=404, message="角色不存在")
        return role

    async def list_roles(self) -> list[Role]:
        return list(await self.repo.get_all())

    async def update_role(self, role_id: int, data: RoleUpdate, operator: AuthContext) -> Role:
        role = await self.get_role(role_id)

        incoming_code = getattr(data, "code", None)
        RolePolicy.assert_code_immutable(role, incoming_code)

        if data.data_scope is not None:
            if getattr(role, "is_system", False):
                raise BizException(code=ERR_SYSTEM_ROLE, message="系统内置角色数据范围不可修改")
            RolePolicy.assert_can_set_scope(operator, data.data_scope)
            role.data_scope = data.data_scope

        if data.name is not None:
            role.name = data.name
        if data.description is not None:
            role.description = data.description

        return await self.repo.update(role)

    async def delete_role(self, role_id: int, operator: AuthContext) -> None:
        role = await self.get_role(role_id)
        RolePolicy.assert_not_system(role)

        user_count = await self.repo.user_count_for_role(role.id)
        RolePolicy.assert_not_in_use(user_count)

        if not operator.is_superuser:
            own_role_ids = {getattr(r, "id", None) for r in getattr(operator.user, "roles", []) or []}
            if role.id in own_role_ids:
                raise BizException(code=ERR_FORBIDDEN, message="无操作权限")

        await self.repo.delete(role)

    async def assign_permissions(
        self, role_id: int, permission_ids: list[int], operator: AuthContext
    ) -> Role:
        role = await self.get_role(role_id)

        permission_list = await self.permission_repo.get_by_ids(permission_ids)
        if len(permission_list) != len(set(permission_ids)):
            raise BizException(code=400, message="权限 ID 列表中包含无效 ID")

        codes = [p.code for p in permission_list]
        RolePolicy.assert_can_manage_permissions(operator, role, codes)

        role.permissions = permission_list
        return await self.repo.update(role)

    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[Role], int]:
        return await self.repo.search_page(offset, limit, keyword)
