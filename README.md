# 🐍 NEON OUROBOROS

一个赛博朋克风格的贪吃蛇游戏，采用战术全息终端 UI 设计。

## 🎮 如何运行

### 方法一：使用启动脚本（推荐）

**Windows:**
双击 `启动服务器.bat`

**Mac/Linux:**
```bash
chmod +x start-server.sh
./start-server.sh
```

### 方法二：手动启动

```bash
# 使用 Python
python -m http.server 8000

# 或使用 Node.js
npx http-server -p 8000
```

然后在浏览器中访问：`http://localhost:8000/index4.html`

## 🎯 游戏操作

- **方向键 / WASD**: 控制蛇的移动
- **ESC**: 暂停/继续游戏
- **空格**: 开始游戏

## 📦 项目结构

```
snack/
├── index4.html          # 主入口文件
├── main.js              # 游戏入口
├── src/                 # 源代码
│   ├── Game.js         # 游戏主逻辑
│   ├── Renderer.js     # 渲染系统
│   ├── Entities/       # 游戏实体
│   ├── managers/       # 管理系统
│   └── ui/             # UI 组件
└── 分享指南.md          # 详细分享指南
```

## 🌐 分享给朋友

查看 `分享指南.md` 了解如何：
- 在局域网中分享
- 部署到 GitHub Pages
- 使用 Netlify 部署

## 🛠️ 技术栈

- 纯 HTML5 Canvas
- ES6 模块化
- 无框架依赖

## 📝 许可证

MIT License

---

享受游戏！🎮✨

