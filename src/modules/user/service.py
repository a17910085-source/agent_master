from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.role.repository import RoleRepository
from src.core.exceptions import BizException
from src.modules.user.model import User
from src.modules.user.resources import count_owned_resources
from src.modules.user.schema import (
    CurrentUserRead,
    PasswordChangeRequest,
    RoleBrief,
    UserCreate,
    UserResetPassword,
    UserStatusUpdate,
    UserUpdate,
)
from src.modules.user.repository import UserRepository
from src.rbac.context import AuthContext, build_auth_context
from src.rbac.policy import UserPolicy
from src.utils.password_utils import hash_password, verify_password


class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = UserRepository(db)
        self.role_repo = RoleRepository(db)

    async def _get_roles(self, role_ids: list[int]):
        roles = await self.role_repo.get_by_ids(role_ids) if role_ids else []
        if len(roles) != len(set(role_ids)):
            raise BizException(code=30002, message="有部分角色不存在")
        return roles

    async def create_user(self, data: UserCreate, operator: AuthContext) -> User:
        if await self.repo.get_by_username(data.username):
            raise BizException(code=400, message="用户名已存在")
        if await self.repo.get_by_email(data.email):
            raise BizException(code=400, message="邮箱已存在")

        roles = await self._get_roles(data.role_ids or [])
        if roles and not operator.is_superuser:
            # 创建前先校验角色是否超出操作者权限，失败则整体回滚
            UserPolicy.assert_can_assign_roles(operator, User(id=-1), roles)

        user = User(
            username=data.username,
            email=data.email,
            hashed_password=hash_password(data.password),  # 项目开发时用 bcrypt 等加密
            is_active=True,
            is_superuser=False,
        )
        user = await self.repo.create(user)
        if roles:
            user.roles = roles
            user = await self.repo.update(user)
        return user

    async def get_user(self, user_id: int) -> User:
        user = await self.repo.get_by_id(user_id)
        if not user:
            raise BizException(code=404, message="用户不存在")
        return user

    async def list_users(self, offset: int = 0, limit: int = 100):
        return await self.repo.get_all(offset=offset, limit=limit)

    async def update_user(self, user_id: int, data: UserUpdate, operator: AuthContext) -> User:
        user = await self.get_user(user_id)
        UserPolicy.assert_can_manage(operator, user)

        if data.username is not None and data.username != user.username:
            raise BizException(code=400, message="用户名不可修改")

        if data.email is not None and data.email != user.email:
            existing = await self.repo.get_by_email(data.email)
            if existing and existing.id != user.id:
                raise BizException(code=400, message="邮箱已存在")
            user.email = data.email

        return await self.repo.update(user)

    async def set_status(
        self, user_id: int, data: UserStatusUpdate, operator: AuthContext
    ) -> User:
        user = await self.get_user(user_id)
        UserPolicy.assert_can_manage(operator, user)
        if not data.is_active:
            UserPolicy.assert_not_self(operator, user, "禁用")
            await UserPolicy.assert_not_last_superuser(self.db, user)

        user.is_active = data.is_active
        return await self.repo.update(user)

    async def reset_password(
        self, user_id: int, data: UserResetPassword, operator: AuthContext
    ) -> None:
        user = await self.get_user(user_id)
        UserPolicy.assert_can_manage(operator, user)

        user.hashed_password = hash_password(data.new_password)
        user.token_version = int(getattr(user, "token_version", 0) or 0) + 1
        await self.repo.update(user)

    async def change_own_password(self, user: User, data: PasswordChangeRequest) -> None:
        # ctx.user 来自认证中间件的会话，这里在当前业务会话中重新加载
        current = await self.repo.get_by_id(user.id)
        if not current:
            raise BizException(code=404, message="用户不存在")

        if not verify_password(data.old_password, current.hashed_password):
            raise BizException(code=10003, message="旧密码错误")
        current.hashed_password = hash_password(data.new_password)
        current.token_version = int(getattr(current, "token_version", 0) or 0) + 1
        await self.repo.update(current)

    async def assign_roles(
        self, user_id: int, role_ids: list[int], operator: AuthContext
    ) -> User:
        # 1. 查找用户，不存在抛异常
        user = await self.get_user(user_id)

        # 2. 批量查询角色并校验存在性
        role_list = await self._get_roles(role_ids)

        # 3. 管理边界 + 防提权
        UserPolicy.assert_can_manage(operator, user)
        UserPolicy.assert_can_assign_roles(operator, user, role_list)

        # 4. 整体替换
        user.roles = role_list
        await self.repo.update(user)
        return user

    async def get_user_with_roles(self, user_id: int) -> User:
        # 和 get_user 一样，但返回的 User 对象会自动带上 roles
        return await self.get_user(user_id)

    async def search_page(self, offset: int,
                          limit: int,
                          keyword: str | None) -> tuple[list[User], int]:
        return await self.repo.search_page(offset, limit, keyword)

    async def delete_user(self, user_id: int, operator: AuthContext) -> dict[str, int]:
        user = await self.get_user(user_id)
        UserPolicy.assert_can_manage(operator, user)
        UserPolicy.assert_not_self(operator, user, "删除")
        await UserPolicy.assert_not_last_superuser(self.db, user)

        counts = await count_owned_resources(self.db, user.id)

        # 只清理用户-角色关联，个人资源保留为孤儿资源
        user.roles = []
        await self.db.flush()
        await self.repo.delete(user)
        return counts

    async def current_user_read(self, user: User) -> CurrentUserRead:
        ctx = build_auth_context(user)
        roles = [
            RoleBrief(id=role.id, code=role.code, name=role.name)
            for role in sorted(getattr(user, "roles", []) or [], key=lambda r: r.id)
        ]
        return CurrentUserRead(
            id=user.id,
            username=user.username,
            email=user.email,
            is_active=user.is_active,
            is_superuser=user.is_superuser,
            roles=roles,
            permissions=sorted(ctx.permissions),
            data_scope=ctx.data_scope,
            menus=None,
        )
