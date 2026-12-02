"""会话失效服务：改密 / 管理员重置后递增 token_version。"""

from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import BizException
from src.modules.user.model import User


async def bump_token_version(db: AsyncSession, user_id: int) -> int:
    """递增用户 token 版本并返回新值；旧 token 在下一次请求即失效。"""
    user = await db.get(User, user_id)
    if not user:
        raise BizException(code=404, message="用户不存在")
    user.token_version = int(getattr(user, "token_version", 0) or 0) + 1
    await db.flush()
    return user.token_version


async def revoke_user_sessions(db: AsyncSession, user_id: int) -> int:
    """强制下线用户（等价于递增 token 版本）。"""
    return await bump_token_version(db, user_id)
