"""V3 RBAC 结构迁移：角色数据范围、系统标记、token 版本、归属索引

Revision ID: b7c1a2d3e4f5
Revises: d858feccac09
Create Date: 2026-12-02
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b7c1a2d3e4f5"
down_revision: Union[str, Sequence[str], None] = "d858feccac09"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # SQLite 支持 ADD COLUMN，直接添加；MySQL 同样兼容
    op.add_column(
        "roles",
        sa.Column("data_scope", sa.String(length=20), nullable=False,
                  server_default="own", comment="数据范围"),
    )
    op.add_column(
        "roles",
        sa.Column("is_system", sa.Boolean(), nullable=False,
                  server_default="0", comment="是否系统角色"),
    )
    op.add_column(
        "users",
        sa.Column("token_version", sa.Integer(), nullable=False,
                  server_default="0", comment="token 版本号"),
    )

    op.create_index("idx_agents_created_by", "agents", ["created_by"])
    op.create_index("idx_prompts_created_by", "prompts", ["created_by"])
    op.create_index("idx_knowledge_bases_created_by", "knowledge_bases", ["created_by"])
    op.create_index("idx_tools_created_by", "tools", ["created_by"])


def downgrade() -> None:
    op.drop_index("idx_tools_created_by", table_name="tools")
    op.drop_index("idx_knowledge_bases_created_by", table_name="knowledge_bases")
    op.drop_index("idx_prompts_created_by", table_name="prompts")
    op.drop_index("idx_agents_created_by", table_name="agents")

    # SQLite 删除列需要批处理重建表
    with op.batch_alter_table("users") as batch:
        batch.drop_column("token_version")
    with op.batch_alter_table("roles") as batch:
        batch.drop_column("is_system")
        batch.drop_column("data_scope")
