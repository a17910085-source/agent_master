from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.agent.model import Agent
from src.modules.knowledge.model import KnowledgeBase
from src.modules.prompt.model import Prompt
from src.modules.tool.model import Tool

_OWNED_MODELS = {
    "agents": Agent,
    "prompts": Prompt,
    "knowledge_bases": KnowledgeBase,
    "tools": Tool,
}


async def count_owned_resources(db: AsyncSession, user_id: int | str) -> dict[str, int]:
    """统计用户拥有的个人资源数量（删除用户前提示用）。"""
    owner = str(user_id)
    counts: dict[str, int] = {}
    for key, model in _OWNED_MODELS.items():
        total = await db.scalar(
            select(func.count()).select_from(model).where(model.created_by == owner)
        )
        counts[key] = int(total or 0)
    return counts
