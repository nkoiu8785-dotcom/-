@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================
echo   NEON OUROBOROS 游戏服务器
echo ========================================
echo.
echo 正在启动本地服务器...
echo.
echo 📍 本地访问地址:
echo    http://localhost:8000/index4.html
echo.
echo 📡 局域网访问地址:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
    set IP=%%a
    set IP=!IP: =!
    echo    http://!IP!:8000/index4.html
)
echo.
echo 💡 提示: 按 Ctrl+C 停止服务器
echo.
echo ========================================
echo.
python -m http.server 8000
if errorlevel 1 (
    echo.
    echo ❌ 错误: 未找到 Python
    echo.
    echo 请安装 Python 3.x 或使用 Node.js:
    echo   npm install -g http-server
    echo   http-server -p 8000
    echo.
    pause
)

