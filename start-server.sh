#!/bin/bash

cd "$(dirname "$0")"

echo "========================================"
echo "  NEON OUROBOROS 游戏服务器"
echo "========================================"
echo ""
echo "正在启动本地服务器..."
echo ""
echo "📍 本地访问地址:"
echo "   http://localhost:8000/index4.html"
echo ""

# 获取本机IP地址
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -n 1)
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    IP=$(hostname -I | awk '{print $1}')
else
    IP="你的IP地址"
fi

echo "📡 局域网访问地址:"
echo "   http://$IP:8000/index4.html"
echo ""
echo "💡 提示: 按 Ctrl+C 停止服务器"
echo ""
echo "========================================"
echo ""

# 尝试使用 Python 3
if command -v python3 &> /dev/null; then
    python3 -m http.server 8000
elif command -v python &> /dev/null; then
    python -m http.server 8000
else
    echo "❌ 错误: 未找到 Python"
    echo ""
    echo "请安装 Python 3.x 或使用 Node.js:"
    echo "  npm install -g http-server"
    echo "  http-server -p 8000"
    exit 1
fi

