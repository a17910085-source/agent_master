from src.core.deps import PageParams
from src.modules.role.schema import RoleAssignPermissions
from src.core.base_schema import ResponseSchema, PageResult
from src.modules.role.schema import RoleRead
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from src.modules.role.schema import RoleCreate, RoleUpdate

from src.modules.role.service import RoleService
from src.infra.database import get_db
from src.rbac.context import AuthContext
from src.rbac.dependencies import require_permission

router = APIRouter(prefix="/roles", tags=["角色"])


def get_role_service(db: AsyncSession = Depends(get_db)) -> RoleService:
    return RoleService(db)


@router.get(
    "/search", response_model=ResponseSchema[PageResult[RoleRead]], summary="分页搜索角色",
    dependencies=[Depends(require_permission("role:list"))],
)
async def list_search_results(svc: RoleService = Depends(get_role_service),
                              params: PageParams = Depends()):
    roles, total_count = await svc.search_page(params.offset, params.page_size, params.keyword)
    items = await svc.to_reads(list(roles))

    return ResponseSchema(data=PageResult(
        items=items,
        total=total_count,
        page=params.page,
        page_size=params.page_size,
    ))


# POST  /api/v1/roles   创建角色
@router.post("", response_model=ResponseSchema[RoleRead])
async def create_role(
    role: RoleCreate,
    service: RoleService = Depends(get_role_service),
    ctx: AuthContext = Depends(require_permission("role:create")),
):
    data = await service.create_role(role, ctx)
    reads = await service.to_reads([data])
    return ResponseSchema[RoleRead](data=reads[0])


# GET   /api/v1/roles/{role_id} 角色详情（含权限列表）
@router.get(
    "/{role_id}", response_model=ResponseSchema[RoleRead],
    dependencies=[Depends(require_permission("role:list"))],
)
async def get_role(role_id: int, service: RoleService = Depends(get_role_service)):
    data = await service.get_role(role_id)
    reads = await service.to_reads([data])
    return ResponseSchema[RoleRead](data=reads[0])


# GET   /api/v1/roles   角色列表
@router.get(
    "/", response_model=ResponseSchema[list[RoleRead]],
    dependencies=[Depends(require_permission("role:list"))],
)
async def get_roles(service: RoleService = Depends(get_role_service)):
    data = await service.list_roles()
    return ResponseSchema[list[RoleRead]](data=await service.to_reads(list(data)))


# PUT   /api/v1/roles/{role_id} 更新角色
@router.put("/{role_id}", response_model=ResponseSchema[RoleRead])
async def update_role(
    role_id: int, role: RoleUpdate,
    service: RoleService = Depends(get_role_service),
    ctx: AuthContext = Depends(require_permission("role:update")),
):
    data = await service.update_role(role_id, role, ctx)
    reads = await service.to_reads([data])
    return ResponseSchema[RoleRead](data=reads[0])


# DELETE    /api/v1/roles/{role_id} 删除角色
@router.delete("/{role_id}", response_model=ResponseSchema[None])
async def delete_role(
    role_id: int,
    service: RoleService = Depends(get_role_service),
    ctx: AuthContext = Depends(require_permission("role:delete")),
):
    await service.delete_role(role_id, ctx)
    return ResponseSchema[None](data=None)


# PUT   /api/v1/roles/{role_id}/permissions 给角色分配权限
@router.put("/{role_id}/permissions", response_model=ResponseSchema[RoleRead])
async def update_role_permissions(
    role_id: int, role_permissions: RoleAssignPermissions,
    service: RoleService = Depends(get_role_service),
    ctx: AuthContext = Depends(require_permission("role:assign-permission")),
):
    data = await service.assign_permissions(role_id, role_permissions.permission_ids, ctx)
    reads = await service.to_reads([data])
    return ResponseSchema[RoleRead](data=reads[0])
