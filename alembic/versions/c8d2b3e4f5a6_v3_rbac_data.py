"""V3 RBAC 数据迁移：权限目录、内置角色基线、旧权限码映射、归属回填

Revision ID: c8d2b3e4f5a6
Revises: b7c1a2d3e4f5
Create Date: 2026-12-02

数据迁移内嵌权限快照，不导入运行期注册表，避免迁移结果随代码变化。
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c8d2b3e4f5a6"
down_revision: Union[str, Sequence[str], None] = "b7c1a2d3e4f5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


V3_PERMISSIONS: list[tuple[str, str, str]] = [
    ("dashboard:view", "查看工作台", "访问首页数据大盘"),
    ("user:list", "查看用户", "用户列表、详情、角色查询"),
    ("user:create", "创建用户", "新建账号"),
    ("user:update", "修改用户", "修改基础信息、启用/禁用"),
    ("user:delete", "删除用户", "删除账号（受保护规则约束）"),
    ("user:reset-password", "重置用户密码", "管理员重置他人密码"),
    ("user:assign-role", "分配用户角色", "修改用户角色集合"),
    ("role:list", "查看角色", "角色列表与详情"),
    ("role:create", "创建角色", "新建自定义角色"),
    ("role:update", "修改角色", "修改名称、描述、数据范围"),
    ("role:delete", "删除角色", "删除未被引用的自定义角色"),
    ("role:assign-permission", "分配角色权限", "修改角色权限集合"),
    ("permission:list", "查看权限", "权限目录查询"),
    ("permission:create", "创建权限", "手工新增权限码（仅超管）"),
    ("permission:update", "修改权限", "修改权限名称/描述（仅超管）"),
    ("permission:delete", "删除权限", "删除未被引用的权限（仅超管）"),
    ("agent:list", "查看Agent", "列表、详情、版本列表"),
    ("agent:create", "创建Agent", "新建 Agent"),
    ("agent:update", "编辑Agent", "修改配置"),
    ("agent:delete", "删除Agent", "删除 Agent"),
    ("agent:publish", "发布/下线Agent", "启停与发布"),
    ("agent:rollback", "回滚Agent版本", "版本回滚"),
    ("agent:test", "测试Agent", "调试对话（接口待建）"),
    ("agent:monitor", "查看Agent监控", "运行监控（接口待建）"),
    ("prompt:list", "查看Prompt", "列表、详情、版本"),
    ("prompt:create", "创建Prompt", "新建模板"),
    ("prompt:update", "编辑Prompt", "修改内容"),
    ("prompt:delete", "删除Prompt", "删除模板"),
    ("prompt:publish", "发布Prompt", "发布版本"),
    ("prompt:rollback", "回滚Prompt版本", "版本回滚"),
    ("prompt:test", "测试Prompt", "变量渲染与调试（接口待建）"),
    ("knowledge:list", "查看知识库", "知识库、文档、分段查询"),
    ("knowledge:create", "创建知识库", "新建知识库"),
    ("knowledge:update", "编辑知识库", "修改配置、重试文档"),
    ("knowledge:delete", "删除知识库", "删除知识库及文档"),
    ("knowledge:upload", "上传文档", "上传/删除文档"),
    ("knowledge:retrieval-test", "检索测试", "召回测试"),
    ("knowledge:reindex", "重建索引", "重新向量化（接口待建）"),
    ("tool:list", "查看工具", "列表与详情"),
    ("tool:create", "创建工具", "注册工具"),
    ("tool:update", "编辑工具", "修改配置"),
    ("tool:delete", "删除工具", "删除工具"),
    ("tool:test", "测试工具", "参数调试"),
    ("model:list", "查看模型", "模型列表与详情"),
    ("model:create", "创建模型", "新增模型"),
    ("model:update", "编辑模型", "修改参数"),
    ("model:delete", "删除模型", "删除模型"),
    ("model:test", "测试模型连接", "连通性测试（接口待建）"),
    ("provider:list", "查看供应商", "供应商列表"),
    ("provider:create", "创建供应商", "新增供应商"),
    ("provider:update", "编辑供应商", "修改配置"),
    ("provider:delete", "删除供应商", "删除供应商"),
    ("provider:test", "测试供应商连接", "连通性测试"),
    ("conversation:list", "查看对话列表", "对话检索"),
    ("conversation:read", "查看对话详情", "消息与链路追踪"),
    ("conversation:export", "导出对话", "导出数据"),
    ("conversation:annotate", "标注对话", "人工评估"),
    ("analytics:usage", "查用量统计", "调用量、Token"),
    ("analytics:cost", "查费用分析", "成本统计"),
    ("analytics:evaluation", "查效果评估", "成功率等"),
    ("system:settings", "系统配置", "平台参数配置"),
    ("system:api-key", "API密钥管理", "API Key 管理"),
    ("system:audit", "审计日志", "查看审计记录"),
    ("system:alert", "告警规则", "告警规则管理"),
]

STAR_PERMISSION = ("*", "全部权限", "系统保留权限，仅内置管理员角色持有")

OLD_PERMISSIONS: list[tuple[str, str, str]] = [
    ("user:list", "查看用户", "用户列表与详情查询"),
    ("user:create", "创建用户", ""),
    ("user:update", "修改用户", ""),
    ("user:delete", "删除用户", ""),
    ("role:list", "查看角色", ""),
    ("role:assign", "分配角色", ""),
    ("permission:list", "查看权限", ""),
    ("agent:*", "Agent管理", "Agent 的增删改查与版本管理"),
    ("model:*", "模型管理", ""),
    ("prompt:*", "Prompt管理", ""),
    ("knowledge:*", "知识库管理", ""),
    ("tool:*", "工具管理", ""),
]

OPERATOR_BASELINE = [
    "dashboard:view", "agent:*", "prompt:*", "knowledge:*", "tool:*",
    "model:list", "provider:list", "conversation:list", "conversation:read",
    "analytics:usage",
]
OLD_OPERATOR_BASELINE = ["user:list", "role:list", "permission:list"]


def _permission_id(bind, code: str) -> int | None:
    row = bind.execute(sa.text("SELECT id FROM permissions WHERE code = :code"), {"code": code}).first()
    return int(row[0]) if row else None


def _ensure_permission(bind, code: str, name: str, description: str) -> int:
    existing = _permission_id(bind, code)
    if existing is not None:
        bind.execute(
            sa.text("UPDATE permissions SET name = :name, description = :description WHERE id = :id"),
            {"name": name, "description": description or None, "id": existing},
        )
        return existing
    bind.execute(
        sa.text(
            "INSERT INTO permissions (code, name, description, created_at, updated_at) "
            "VALUES (:code, :name, :description, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
        ),
        {"code": code, "name": name, "description": description or None},
    )
    return _permission_id(bind, code)


def _ensure_role(bind, code: str, name: str, description: str, data_scope: str, is_system: bool) -> int:
    row = bind.execute(sa.text("SELECT id FROM roles WHERE code = :code"), {"code": code}).first()
    if row:
        role_id = int(row[0])
        bind.execute(
            sa.text(
                "UPDATE roles SET name = :name, description = :description, "
                "data_scope = :data_scope, is_system = :is_system WHERE id = :id"
            ),
            {
                "name": name,
                "description": description,
                "data_scope": data_scope,
                "is_system": 1 if is_system else 0,
                "id": role_id,
            },
        )
        return role_id

    bind.execute(
        sa.text(
            "INSERT INTO roles (code, name, description, data_scope, is_system, created_at, updated_at) "
            "VALUES (:code, :name, :description, :data_scope, :is_system, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
        ),
        {
            "code": code,
            "name": name,
            "description": description,
            "data_scope": data_scope,
            "is_system": 1 if is_system else 0,
        },
    )
    row = bind.execute(sa.text("SELECT id FROM roles WHERE code = :code"), {"code": code}).first()
    return int(row[0])


def _set_role_permissions(bind, role_id: int, codes: list[str]) -> None:
    bind.execute(sa.text("DELETE FROM role_permissions WHERE role_id = :role_id"), {"role_id": role_id})
    for code in codes:
        permission_id = _permission_id(bind, code)
        if permission_id is None:
            continue
        bind.execute(
            sa.text(
                "INSERT INTO role_permissions (role_id, permission_id) VALUES (:role_id, :permission_id)"
            ),
            {"role_id": role_id, "permission_id": permission_id},
        )


def _backfill_created_by(bind) -> None:
    user_rows = bind.execute(sa.text("SELECT id, username FROM users")).all()
    username_to_id = {row[1]: int(row[0]) for row in user_rows}

    super_row = bind.execute(
        sa.text("SELECT id FROM users WHERE is_superuser = 1 ORDER BY id LIMIT 1")
    ).first()
    if super_row is None:
        super_row = bind.execute(
            sa.text("SELECT id FROM users WHERE username = 'admin' ORDER BY id LIMIT 1")
        ).first()
    fallback = int(super_row[0]) if super_row else 0

    for table in ("agents", "prompts", "knowledge_bases", "tools"):
        rows = bind.execute(sa.text(f"SELECT id, created_by FROM {table}")).all()
        for row_id, raw in rows:
            if isinstance(raw, int):
                normalized = str(raw)
            elif raw is None or not str(raw).strip():
                normalized = str(fallback)
            else:
                value = str(raw).strip()
                if value.isdigit():
                    normalized = str(int(value))
                elif value in username_to_id:
                    normalized = str(username_to_id[value])
                else:
                    normalized = str(fallback)

            if str(raw) != normalized:
                bind.execute(
                    sa.text(f"UPDATE {table} SET created_by = :value WHERE id = :id"),
                    {"value": normalized, "id": row_id},
                )


def upgrade() -> None:
    bind = op.get_bind()

    # 1. 权限目录（64 条 + 系统保留码 `*`）
    for code, name, description in V3_PERMISSIONS:
        _ensure_permission(bind, code, name, description)
    _ensure_permission(bind, *STAR_PERMISSION)

    # 2. 内置角色基线
    admin_id = _ensure_role(
        bind, "admin", "管理员", "系统管理员,拥有全部权限", "all", True,
    )
    operator_id = _ensure_role(
        bind, "operator", "运营人员", "日常业务操作人员", "own", False,
    )
    _set_role_permissions(bind, admin_id, ["*"])
    _set_role_permissions(bind, operator_id, OPERATOR_BASELINE)

    # 3. 旧权限码 role:assign -> user:assign-role
    old_id = _permission_id(bind, "role:assign")
    new_id = _permission_id(bind, "user:assign-role")
    if old_id is not None and new_id is not None:
        rows = bind.execute(
            sa.text("SELECT role_id FROM role_permissions WHERE permission_id = :pid"),
            {"pid": old_id},
        ).all()
        for row in rows:
            exists = bind.execute(
                sa.text(
                    "SELECT 1 FROM role_permissions WHERE role_id = :rid AND permission_id = :pid"
                ),
                {"rid": int(row[0]), "pid": new_id},
            ).first()
            if not exists:
                bind.execute(
                    sa.text(
                        "INSERT INTO role_permissions (role_id, permission_id) "
                        "VALUES (:rid, :pid)"
                    ),
                    {"rid": int(row[0]), "pid": new_id},
                )
        bind.execute(
            sa.text("DELETE FROM role_permissions WHERE permission_id = :pid"),
            {"pid": old_id},
        )
        bind.execute(sa.text("DELETE FROM permissions WHERE id = :pid"), {"pid": old_id})

    # 4. created_by 规范化
    _backfill_created_by(bind)


def downgrade() -> None:
    bind = op.get_bind()

    # 恢复旧 12 条权限
    for code, name, description in OLD_PERMISSIONS:
        _ensure_permission(bind, code, name, description)

    # user:assign-role -> role:assign
    new_id = _permission_id(bind, "user:assign-role")
    old_id = _permission_id(bind, "role:assign")
    if new_id is not None and old_id is not None:
        rows = bind.execute(
            sa.text("SELECT role_id FROM role_permissions WHERE permission_id = :pid"),
            {"pid": new_id},
        ).all()
        for row in rows:
            exists = bind.execute(
                sa.text(
                    "SELECT 1 FROM role_permissions WHERE role_id = :rid AND permission_id = :pid"
                ),
                {"rid": int(row[0]), "pid": old_id},
            ).first()
            if not exists:
                bind.execute(
                    sa.text(
                        "INSERT INTO role_permissions (role_id, permission_id) "
                        "VALUES (:rid, :pid)"
                    ),
                    {"rid": int(row[0]), "pid": old_id},
                )
        bind.execute(
            sa.text("DELETE FROM role_permissions WHERE permission_id = :pid"),
            {"pid": new_id},
        )

    # 删除新增权限（保留旧 12 条）
    old_codes = {code for code, _, _ in OLD_PERMISSIONS}
    all_rows = bind.execute(sa.text("SELECT id, code FROM permissions")).all()
    for permission_id, code in all_rows:
        if code in old_codes:
            continue
        bind.execute(
            sa.text("DELETE FROM role_permissions WHERE permission_id = :pid"),
            {"pid": int(permission_id)},
        )
        bind.execute(sa.text("DELETE FROM permissions WHERE id = :pid"), {"pid": int(permission_id)})

    # 恢复内置角色旧基线
    admin_row = bind.execute(sa.text("SELECT id FROM roles WHERE code = 'admin'")).first()
    operator_row = bind.execute(sa.text("SELECT id FROM roles WHERE code = 'operator'")).first()
    if admin_row:
        _set_role_permissions(bind, int(admin_row[0]), [code for code, _, _ in OLD_PERMISSIONS])
    if operator_row:
        _set_role_permissions(bind, int(operator_row[0]), OLD_OPERATOR_BASELINE)

    # 角色字段恢复默认（列随后由结构迁移删除）
    bind.execute(sa.text("UPDATE roles SET data_scope = 'own', is_system = 0"))
