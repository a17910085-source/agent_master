from typing import Literal

from pydantic import BaseModel
from src.modules.permission.schema import PermissionRead

DataScopeValue = Literal["all", "own"]


class RoleCreate(BaseModel):
    code: str              # 角色标识，如 "admin"
    name: str              # 角色名称，如 "管理员"
    description: str | None = None
    data_scope: DataScopeValue = "own"   # 默认最小权限


class RoleUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    data_scope: DataScopeValue | None = None


class RoleRead(BaseModel):
    id: int
    code: str
    name: str
    description: str | None
    data_scope: str = "own"
    is_system: bool = False
    user_count: int = 0
    permissions: list[PermissionRead] = []    # 嵌套返回角色拥有的权限
    model_config = {"from_attributes": True}


class RoleAssignPermissions(BaseModel):
    permission_ids: list[int]    # 要分配给该角色的权限 ID 列表
