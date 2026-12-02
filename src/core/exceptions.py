from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from loguru import logger

# 定义常用的错误码，错误消息
ERROR_CODE_400 = 400
ERROR_MSG_400 = "请求参数错误"

ERROR_CODE_404 = 404
ERROR_MSG_404 = "资源不存在"

ERROR_CODE_500 = 500
ERROR_MSG_500 = "服务器内部错误"

ERR_PERM_NOT_FOUND = 40003
ERR_PERM_NOT_FOUND_MSG = "权限不存在"

# ===== V3 RBAC 鉴权错误码（PRD 11.7） =====
ERR_UNAUTHORIZED = 40100            # 未登录 / token 无效或过期
ERR_ACCOUNT_UNAVAILABLE = 40101     # 用户不存在或已禁用
ERR_FORBIDDEN = 40300               # 无操作权限
ERR_NOT_FOUND = 40401               # 资源不存在或无权访问（同构）
ERR_SELF_OPERATION = 40901          # 不能删除 / 禁用自己
ERR_LAST_SUPERUSER = 40902          # 不能删除 / 禁用最后一个超管
ERR_SYSTEM_ROLE = 40903             # 系统角色不可删除或修改编码
ERR_ROLE_IN_USE = 40904             # 角色仍被用户引用
ERR_PERMISSION_IN_USE = 40905       # 权限仍被角色引用
ERR_ESCALATION = 40906              # 权限提升被拒绝
ERR_SUPERUSER_PROTECTED = 40907     # 不能操作超管账号

# 只有鉴权/授权类错误码映射为真实 HTTP 状态；其余业务错误维持 HTTP 200
_RBAC_HTTP_STATUS: dict[int, int] = {
    ERR_UNAUTHORIZED: 401,
    ERR_ACCOUNT_UNAVAILABLE: 401,
    ERR_FORBIDDEN: 403,
    ERR_NOT_FOUND: 404,
    ERR_SELF_OPERATION: 409,
    ERR_LAST_SUPERUSER: 409,
    ERR_SYSTEM_ROLE: 409,
    ERR_ROLE_IN_USE: 409,
    ERR_PERMISSION_IN_USE: 409,
    ERR_ESCALATION: 409,
    ERR_SUPERUSER_PROTECTED: 409,
}


def http_status_for_code(code: int) -> int:
    """业务码 -> HTTP 状态。未登记的鉴权码保持 200。"""
    return _RBAC_HTTP_STATUS.get(code, 200)


class BizException(Exception):
    """业务异常。

    http_status 默认按业务码推导：RBAC 鉴权类返回真实 401/403/404/409，
    其余业务错误保持历史行为（HTTP 200 + 业务码）。
    """

    def __init__(
        self,
        code: int = 400,
        message: str = "业务异常",
        http_status: int | None = None,
    ):
        # 兼容历史误用：BizException("消息") 把消息传到了 code 位置
        if isinstance(code, str):
            message = code
            code = 400
        self.code = code
        self.message = message
        self.http_status = http_status if http_status is not None else http_status_for_code(code)


def register_exception_handlers(app: FastAPI) -> None:

    @app.exception_handler(BizException)
    async def biz_exception_handler(request: Request, exc: BizException):
        return JSONResponse(
            status_code=exc.http_status,
            content={"code": exc.code, "message": exc.message, "data": None},
        )

    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        logger.exception(f"Unhandled exception: {exc}")
        return JSONResponse(
            status_code=500,
            content={"code": 500, "message": "服务器内部错误", "data": None},
        )
