"""RBAC 权限注册表与匹配算法。

权限码的唯一事实来源（PRD 8.2/附录 A）。业务代码不得再维护第二份清单。
"""

from __future__ import annotations

from collections.abc import Collection, Iterable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal

if TYPE_CHECKING:  # 仅用于类型提示，避免 ORM 循环导入
    from src.modules.user.model import User

Priority = Literal["P0", "P1", "P2"]

RESERVED_ALL_CODE = "*"

# 资源级通配权限：由系统维护，供内置角色基线授予使用；
# 与 `*` 一样不进入权限目录（目录只展示 64 条具体权限码）。
WILDCARD_ALIASES: dict[str, str] = {
    "agent:*": "Agent管理（通配）",
    "model:*": "模型管理（通配）",
    "prompt:*": "Prompt管理（通配）",
    "knowledge:*": "知识库管理（通配）",
    "tool:*": "工具管理（通配）",
}


def is_reserved_code(code: str) -> bool:
    """系统保留/通配权限码，不在权限目录展示、不可通过目录接口删除。"""
    return code == RESERVED_ALL_CODE or code.endswith(":*")

# PRD 8.2 固定资源清单
RESOURCES: tuple[str, ...] = (
    "dashboard",
    "user",
    "role",
    "permission",
    "agent",
    "model",
    "provider",
    "prompt",
    "knowledge",
    "tool",
    "conversation",
    "analytics",
    "system",
)


@dataclass(frozen=True, slots=True)
class PermissionDef:
    code: str
    name: str
    resource: str
    action: str
    priority: Priority
    description: str = ""

    @property
    def is_reserved(self) -> bool:
        return self.code == RESERVED_ALL_CODE


def _p(code: str, name: str, priority: Priority, description: str = "") -> PermissionDef:
    resource, action = code.split(":", 1)
    return PermissionDef(
        code=code,
        name=name,
        resource=resource,
        action=action,
        priority=priority,
        description=description,
    )


PERMISSION_REGISTRY: tuple[PermissionDef, ...] = (
    # ===== 工作台（1 P0） =====
    _p("dashboard:view", "查看工作台", "P0", "访问首页数据大盘"),
    # ===== 用户（6 P0） =====
    _p("user:list", "查看用户", "P0", "用户列表、详情、角色查询"),
    _p("user:create", "创建用户", "P0", "新建账号"),
    _p("user:update", "修改用户", "P0", "修改基础信息、启用/禁用"),
    _p("user:delete", "删除用户", "P0", "删除账号（受保护规则约束）"),
    _p("user:reset-password", "重置用户密码", "P0", "管理员重置他人密码"),
    _p("user:assign-role", "分配用户角色", "P0", "修改用户角色集合"),
    # ===== 角色（5 P0） =====
    _p("role:list", "查看角色", "P0", "角色列表与详情"),
    _p("role:create", "创建角色", "P0", "新建自定义角色"),
    _p("role:update", "修改角色", "P0", "修改名称、描述、数据范围"),
    _p("role:delete", "删除角色", "P0", "删除未被引用的自定义角色"),
    _p("role:assign-permission", "分配角色权限", "P0", "修改角色权限集合"),
    # ===== 权限（1 P0 + 3 P2） =====
    _p("permission:list", "查看权限", "P0", "权限目录查询"),
    _p("permission:create", "创建权限", "P2", "手工新增权限码（仅超管）"),
    _p("permission:update", "修改权限", "P2", "修改权限名称/描述（仅超管）"),
    _p("permission:delete", "删除权限", "P2", "删除未被引用的权限（仅超管）"),
    # ===== Agent（6 P0 + 2 P1） =====
    _p("agent:list", "查看Agent", "P0", "列表、详情、版本列表"),
    _p("agent:create", "创建Agent", "P0", "新建 Agent"),
    _p("agent:update", "编辑Agent", "P0", "修改配置"),
    _p("agent:delete", "删除Agent", "P0", "删除 Agent"),
    _p("agent:publish", "发布/下线Agent", "P0", "启停与发布"),
    _p("agent:rollback", "回滚Agent版本", "P0", "版本回滚"),
    _p("agent:test", "测试Agent", "P1", "调试对话（接口待建）"),
    _p("agent:monitor", "查看Agent监控", "P1", "运行监控（接口待建）"),
    # ===== Prompt（6 P0 + 1 P1） =====
    _p("prompt:list", "查看Prompt", "P0", "列表、详情、版本"),
    _p("prompt:create", "创建Prompt", "P0", "新建模板"),
    _p("prompt:update", "编辑Prompt", "P0", "修改内容"),
    _p("prompt:delete", "删除Prompt", "P0", "删除模板"),
    _p("prompt:publish", "发布Prompt", "P0", "发布版本"),
    _p("prompt:rollback", "回滚Prompt版本", "P0", "版本回滚"),
    _p("prompt:test", "测试Prompt", "P1", "变量渲染与调试（接口待建）"),
    # ===== 知识库（6 P0 + 1 P1） =====
    _p("knowledge:list", "查看知识库", "P0", "知识库、文档、分段查询"),
    _p("knowledge:create", "创建知识库", "P0", "新建知识库"),
    _p("knowledge:update", "编辑知识库", "P0", "修改配置、重试文档"),
    _p("knowledge:delete", "删除知识库", "P0", "删除知识库及文档"),
    _p("knowledge:upload", "上传文档", "P0", "上传/删除文档"),
    _p("knowledge:retrieval-test", "检索测试", "P0", "召回测试"),
    _p("knowledge:reindex", "重建索引", "P1", "重新向量化（接口待建）"),
    # ===== 工具（5 P0） =====
    _p("tool:list", "查看工具", "P0", "列表与详情"),
    _p("tool:create", "创建工具", "P0", "注册工具"),
    _p("tool:update", "编辑工具", "P0", "修改配置"),
    _p("tool:delete", "删除工具", "P0", "删除工具"),
    _p("tool:test", "测试工具", "P0", "参数调试"),
    # ===== 模型与供应商（9 P0 + 1 P1） =====
    _p("model:list", "查看模型", "P0", "模型列表与详情"),
    _p("model:create", "创建模型", "P0", "新增模型"),
    _p("model:update", "编辑模型", "P0", "修改参数"),
    _p("model:delete", "删除模型", "P0", "删除模型"),
    _p("model:test", "测试模型连接", "P1", "连通性测试（接口待建）"),
    _p("provider:list", "查看供应商", "P0", "供应商列表"),
    _p("provider:create", "创建供应商", "P0", "新增供应商"),
    _p("provider:update", "编辑供应商", "P0", "修改配置"),
    _p("provider:delete", "删除供应商", "P0", "删除供应商"),
    _p("provider:test", "测试供应商连接", "P0", "连通性测试"),
    # ===== 对话与统计（7 P1） =====
    _p("conversation:list", "查看对话列表", "P1", "对话检索"),
    _p("conversation:read", "查看对话详情", "P1", "消息与链路追踪"),
    _p("conversation:export", "导出对话", "P1", "导出数据"),
    _p("conversation:annotate", "标注对话", "P1", "人工评估"),
    _p("analytics:usage", "查用量统计", "P1", "调用量、Token"),
    _p("analytics:cost", "查费用分析", "P1", "成本统计"),
    _p("analytics:evaluation", "查效果评估", "P1", "成功率等"),
    # ===== 系统管理（4 P1） =====
    _p("system:settings", "系统配置", "P1", "平台参数配置"),
    _p("system:api-key", "API密钥管理", "P1", "API Key 管理"),
    _p("system:audit", "审计日志", "P1", "查看审计记录"),
    _p("system:alert", "告警规则", "P1", "告警规则管理"),
)

PERMISSION_MAP: dict[str, PermissionDef] = {p.code: p for p in PERMISSION_REGISTRY}
PERMISSION_CODES: frozenset[str] = frozenset(PERMISSION_MAP)


def get_permission(code: str) -> PermissionDef | None:
    return PERMISSION_MAP.get(code)


def permission_codes(*, include_reserved: bool = False) -> frozenset[str]:
    if include_reserved:
        return PERMISSION_CODES | {RESERVED_ALL_CODE}
    return PERMISSION_CODES


def match_permission(granted: Collection[str] | Iterable[str], required: str) -> bool:
    """判断授予集合是否命中要求权限码。

    仅支持：精确相等、同资源 `resource:*`、全局 `*`。不支持 `agent:up*` 前缀匹配。
    """
    for grant in granted:
        if grant == RESERVED_ALL_CODE:
            return True
        if grant == required:
            return True
        if grant.endswith(":*"):
            resource = grant[:-2]
            if required.startswith(f"{resource}:"):
                return True
    return False


def effective_permissions(user: "User") -> frozenset[str]:
    """用户全部角色权限的并集；超管恒为 {"*"}。"""
    if getattr(user, "is_superuser", False):
        return frozenset({RESERVED_ALL_CODE})

    codes: set[str] = set()
    for role in getattr(user, "roles", []) or []:
        for permission in getattr(role, "permissions", []) or []:
            code = getattr(permission, "code", None)
            if code:
                codes.add(code)
    return frozenset(codes)


def is_permission_subset(
    operator: Collection[str] | Iterable[str],
    target: Collection[str] | Iterable[str],
) -> bool:
    """operator 是否支配 target（target 中每条权限都被 operator 命中）。"""
    operator = tuple(operator)
    return all(match_permission(operator, code) for code in target)


# 内置角色基线（PRD 8.7）
ADMIN_ROLE_CODE = "admin"
OPERATOR_ROLE_CODE = "operator"

OPERATOR_BASE_PERMISSIONS: tuple[str, ...] = (
    "dashboard:view",
    "agent:*",
    "prompt:*",
    "knowledge:*",
    "tool:*",
    "model:list",
    "provider:list",
    "conversation:list",
    "conversation:read",
    "analytics:usage",
)
