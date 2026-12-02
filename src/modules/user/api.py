from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.infra.database import get_db
from src.core.base_schema import ResponseSchema, PageResult
from src.core.deps import PageParams
from src.modules.role.schema import RoleRead
from src.modules.user.schema import (
    CurrentUserRead,
    PasswordChangeRequest,
    UserAssignRoles,
    UserCreate,
    UserDeleteResult,
    UserRead,
    UserResetPassword,
    UserStatusUpdate,
    UserUpdate,
    UserWithRolesRead,
)
from src.modules.user.service import UserService
from src.rbac.context import AuthContext
from src.rbac.dependencies import get_auth_context, require_permission

router = APIRouter(prefix="/users", tags=["User"])


# 依赖注入 UserService
def get_user_service(db: AsyncSession = Depends(get_db)) -> UserService:
    return UserService(db)


# ===== 当前用户（AUTH_ONLY） =====

@router.get("/me", response_model=ResponseSchema[CurrentUserRead], summary="获取当前登录用户信息")
async def get_current_user_info(
    ctx: AuthContext = Depends(get_auth_context),
    svc: UserService = Depends(get_user_service),
):
    data = await svc.current_user_read(ctx.user)
    return ResponseSchema(data=data)


@router.put("/me/password", response_model=ResponseSchema[bool], summary="修改本人密码")
async def change_my_password(
    data: PasswordChangeRequest,
    ctx: AuthContext = Depends(get_auth_context),
    svc: UserService = Depends(get_user_service),
):
    await svc.change_own_password(ctx.user, data)
    return ResponseSchema(data=True)


# ===== 用户管理 =====

# POST /users
@router.post(
    "", response_model=ResponseSchema[UserRead], summary="创建用户",
)
async def create_user(
    data: UserCreate,
    svc: UserService = Depends(get_user_service),
    ctx: AuthContext = Depends(require_permission("user:create")),
):
    user = await svc.create_user(data, ctx)
    return ResponseSchema(data=UserRead.model_validate(user))


@router.get(
    "/search", response_model=ResponseSchema[PageResult[UserRead]], summary="分页搜索用户",
    dependencies=[Depends(require_permission("user:list"))],
)
async def list_search_results(svc: UserService = Depends(get_user_service),
                              params: PageParams = Depends()):
    users, total_count = await svc.search_page(params.offset, params.page_size, params.keyword)

    users = [UserRead.model_validate(p) for p in users]
    page_result = PageResult(
        items=users,
        total=total_count,
        page=params.page,
        page_size=params.page_size,
    )
    return ResponseSchema(data=page_result)


@router.get(
    "", response_model=ResponseSchema[list[UserRead]], summary="用户列表",
    dependencies=[Depends(require_permission("user:list"))],
)
async def list_users(
    offset: int = 0,
    limit: int = 100,
    svc: UserService = Depends(get_user_service),
):
    users = await svc.list_users(offset, limit)
    return ResponseSchema(data=[UserRead.model_validate(u) for u in users])


@router.get(
    "/{user_id}", response_model=ResponseSchema[UserWithRolesRead], summary="用户详情",
    dependencies=[Depends(require_permission("user:list"))],
)
async def get_user(
    user_id: int,
    svc: UserService = Depends(get_user_service),
):
    user = await svc.get_user(user_id)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


@router.put(
    "/{user_id}", response_model=ResponseSchema[UserWithRolesRead], summary="修改用户基础信息",
)
async def update_user(
    user_id: int,
    data: UserUpdate,
    svc: UserService = Depends(get_user_service),
    ctx: AuthContext = Depends(require_permission("user:update")),
):
    user = await svc.update_user(user_id, data, ctx)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


@router.put(
    "/{user_id}/status", response_model=ResponseSchema[UserWithRolesRead], summary="启用/禁用用户",
)
async def update_user_status(
    user_id: int,
    data: UserStatusUpdate,
    svc: UserService = Depends(get_user_service),
    ctx: AuthContext = Depends(require_permission("user:update")),
):
    user = await svc.set_status(user_id, data, ctx)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


@router.put(
    "/{user_id}/password", response_model=ResponseSchema[bool], summary="管理员重置密码",
)
async def reset_user_password(
    user_id: int,
    data: UserResetPassword,
    svc: UserService = Depends(get_user_service),
    ctx: AuthContext = Depends(require_permission("user:reset-password")),
):
    await svc.reset_password(user_id, data, ctx)
    return ResponseSchema(data=True)


# PUT	/api/v1/users/{user_id}/roles	给用户分配角色
@router.put(
    "/{user_id}/roles", response_model=ResponseSchema[UserWithRolesRead],
)
async def user_assign_roles(
    user_id: int,
    roles: UserAssignRoles,
    svc: UserService = Depends(get_user_service),
    ctx: AuthContext = Depends(require_permission("user:assign-role")),
):
    user = await svc.assign_roles(user_id, roles.role_ids, ctx)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


# GET	/api/v1/users/{user_id}/roles	查看用户的角色列表
@router.get(
    "/{user_id}/roles", response_model=ResponseSchema[list[RoleRead]], summary="查看用户角色",
    dependencies=[Depends(require_permission("user:list"))],
)
async def get_user_roles_list(
    user_id: int,
    svc: UserService = Depends(get_user_service),
):
    user = await svc.get_user_with_roles(user_id)
    if user.roles:
        return ResponseSchema(data=[RoleRead.model_validate(r) for r in user.roles])
    return ResponseSchema(data=[])


@router.delete(
    "/{user_id}", response_model=ResponseSchema[UserDeleteResult], summary="删除用户",
)
async def delete_user(
    user_id: int,
    svc: UserService = Depends(get_user_service),
    ctx: AuthContext = Depends(require_permission("user:delete")),
):
    counts = await svc.delete_user(user_id, ctx)
    return ResponseSchema(data=UserDeleteResult(resources=counts))
