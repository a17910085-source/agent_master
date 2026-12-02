#  mybatis 的 basemapper
from typing import TypeVar, Generic, Type, Sequence
from sqlalchemy import select, delete, or_, func
from sqlalchemy.sql.elements import ColumnElement
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.base_model import BaseModel

# 泛型类型声明。 bound 表示 T 必须是 BaseModel 的子类
T = TypeVar("T", bound=BaseModel)


class BaseRepository(Generic[T]):
    # 构造函数
    def __init__(self, model: Type[T], db: AsyncSession):
        self.model = model
        self.db = db

    async def get_by_id(self, id: int) -> T | None:
        return await self.db.get(self.model, id)

    async def get_all(self, offset: int = 0, limit: int = 100) -> Sequence[T]:
        stmt = select(self.model).offset(offset).limit(limit)
        result = await self.db.execute(stmt)
        return result.scalars().all()


    async def create(self, obj: T) -> T:
        self.db.add(obj)
        await self.db.flush()
        await self.db.refresh(obj)
        return obj

    # T  必须是会话之前查询到的对象。不能是 new 的对象

    async def update(self, obj: T) -> T:
        await self.db.flush()
        await self.db.refresh(obj)
        return obj

    async def delete(self, obj: T) -> None:
        await self.db.delete(obj)
        await self.db.flush()

    # 按照id删除； 异步方法要么 await 等待执行完，要么 使用 asyncio 交给线程池任务去执行
    async def delete_by_id(self, id: int) -> None:
        stmt = delete(self.model).where(self.model.id == id)
        await self.db.execute(stmt)

    # 通用分页 + 模糊搜索
    # userRepo.get_page(0,10,"admin",["username","email"])
    # permRepo.get_page(0,10,"list",["code","name"])
    async def get_page(
            self,
            offset: int = 0,
            limit: int = 20,
            keyword: str | None = None,
            search_fields: list[str] | None = None,
            owner_id: str | None = None,
            owner_column: str = "created_by",
            extra_conditions: list[ColumnElement[bool]] | None = None,
    ) -> tuple[list[T], int]:
        """
        通用分页 + 模糊搜索 + 数据范围过滤

        参数：
            offset: 偏移量
            limit: 每页条数
            keyword: 搜索关键词
            search_fields: 要搜索的字段名列表，如 ["username", "email"]
            owner_id: 非空时按归属字段过滤（own 数据范围）
            owner_column: 归属字段名
            extra_conditions: 额外 WHERE 条件（如工具的 builtin 例外）

        返回：
            (数据列表, 总条数) 的元组
        """
        stmt = select(self.model)

        # 如果有关键词且指定了搜索字段，构建 OR 模糊查询
        if keyword and search_fields:
            conditions = []
            for field_name in search_fields:
                # 从某个对象中获取对应的字段对象
                column = getattr(self.model, field_name, None)
                if column is not None:
                    conditions.append(column.like(f"%{keyword}%"))
            if conditions:
                stmt = stmt.where(or_(*conditions))

        if extra_conditions:
            for condition in extra_conditions:
                stmt = stmt.where(condition)

        # 数据范围：count 与分页查询共用同一 stmt，保证 total 口径一致
        if owner_id is not None:
            stmt = stmt.where(getattr(self.model, owner_column) == owner_id)

        # 查询总数（复用相同的 WHERE 条件）
        count_stmt = select(func.count()).select_from(stmt.subquery())
        total_result = await self.db.execute(count_stmt)
        # 总计数
        total = total_result.scalar_one()

        # 查询分页数据
        stmt = stmt.offset(offset).limit(limit).order_by(self.model.id.asc())
        result = await self.db.execute(stmt)
        items = list(result.scalars().all())

        # 多个结果封装成了 元组  （数据列表, 总条数）
        return items, total
