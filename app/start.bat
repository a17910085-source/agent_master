@echo off
chcp 936 >nul 2>nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

title 辰光 Agent 前端 - Mock 模式一键启动

echo ==========================================
echo   辰光 Agent 前端 - Mock 模式一键启动
echo ==========================================
echo.

where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [错误] 未找到 npm，请先安装 Node.js 并加入 PATH。
    goto :fail
)

if not exist "node_modules" (
    echo [1/2] 未检测到 node_modules，正在安装依赖...
    call npm.cmd install
    if errorlevel 1 (
        echo [错误] 依赖安装失败。
        goto :fail
    )
) else (
    echo [1/2] 依赖已就绪。
)

echo [2/2] 启动 Vite 开发服务器（Mock 模式）...
echo.
echo 访问地址: 启动后查看下方终端输出（默认 http://localhost:5173）
echo Mock 账号: admin / operator / viewer / norole，密码 123456
echo 验证码:   任意输入 4 位字符
echo 按 Ctrl+C 停止服务。
echo.

call npm.cmd run dev:mock
if errorlevel 1 (
    echo.
    echo [错误] 前端启动失败，请查看上方错误信息。
    goto :fail
)

goto :eof

:fail
pause
exit /b 1
