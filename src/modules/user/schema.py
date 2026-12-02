from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from src.modules.role.schema import RoleRead


class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    role_ids: list[int] | None = None


class UserUpdate(BaseModel):
    email: EmailStr | None = None
    # 用户名创建后不可修改；显式传入会被服务层拒绝
    username: str | None = None


class UserStatusUpdate(BaseModel):
    is_active: bool


class UserResetPassword(BaseModel):
    new_password: str = Field(min_length=6)


class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=6)


class UserRead(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool
    is_superuser: bool = False
    roles: list[RoleRead] = []

    # 从 orm 模型中读取数据时，需要设置 from_attributes=True
    model_config = {"from_attributes": True}


class UserWithRolesRead(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool
    is_superuser: bool = False
    roles: list[RoleRead] = []
    model_config = {"from_attributes": True}


class UserAssignRoles(BaseModel):
    role_ids: list[int]


class RoleBrief(BaseModel):
    id: int
    code: str
    name: str
    model_config = {"from_attributes": True}


class CurrentUserRead(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool
    is_superuser: bool
    roles: list[RoleBrief] = []
    permissions: list[str] = []
    data_scope: Literal["all", "own", "none"] = "none"
    menus: list[str] | None = None


class UserDeleteResult(BaseModel):
    deleted: bool = True
    resources: dict[str, int] = {}
