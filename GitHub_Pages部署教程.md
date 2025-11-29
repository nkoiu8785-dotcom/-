# 🚀 GitHub Pages 部署教程（详细版）

## 📋 前置准备

1. **GitHub 账户**
   - 如果没有，访问 [github.com](https://github.com) 注册（免费）
   - 验证邮箱

2. **Git 工具（二选一）**
   - **方法A：GitHub Desktop**（推荐，图形界面，最简单）
     - 下载：https://desktop.github.com/
   - **方法B：Git 命令行**（如果已安装）

---

## 🎯 方法一：使用 GitHub Desktop（最简单）⭐

### 步骤 1：安装 GitHub Desktop

1. 访问 https://desktop.github.com/
2. 下载并安装 GitHub Desktop
3. 打开 GitHub Desktop，使用 GitHub 账户登录

### 步骤 2：创建仓库

1. 在 GitHub Desktop 中，点击左上角 `File` → `New repository`
2. 填写信息：
   - **Name**: `neon-ouroboros`（或任意名称）
   - **Description**: `赛博朋克贪吃蛇游戏`（可选）
   - **Local path**: 选择一个文件夹（例如 `D:\MyProjects\`）
   - ✅ 勾选 `Initialize this repository with a README`
3. 点击 `Create repository`

### 步骤 3：复制游戏文件

1. 打开刚才创建的仓库文件夹（例如 `D:\MyProjects\neon-ouroboros\`）
2. **删除** 自动生成的 `README.md`（如果有）
3. **复制** `snack` 文件夹里的**所有内容**到这个仓库文件夹：
   ```
   需要复制的文件：
   - index4.html
   - index.html
   - main.js
   - src/ 文件夹（整个文件夹）
   - 其他所有文件
   ```

### 步骤 4：提交并推送

1. 回到 GitHub Desktop
2. 左侧会显示所有更改的文件
3. 在左下角填写：
   - **Summary**: `Initial commit: Neon Ouroboros game`
4. 点击 `Commit to main`（或 `Commit to master`）
5. 点击右上角 `Publish repository`（第一次）或 `Push origin`（后续更新）

### 步骤 5：启用 GitHub Pages

1. 打开浏览器，访问你的 GitHub 仓库页面：
   ```
   https://github.com/你的用户名/neon-ouroboros
   ```
2. 点击仓库页面右上角的 `Settings`（设置）
3. 左侧菜单找到 `Pages`（页面）
4. 在 `Source`（源）部分：
   - 选择 `Deploy from a branch`
   - Branch 选择 `main`（或 `master`）
   - Folder 选择 `/ (root)`
5. 点击 `Save`（保存）

### 步骤 6：获取链接

1. 等待 1-2 分钟，GitHub 会显示你的网站链接
2. 链接格式：`https://你的用户名.github.io/neon-ouroboros/`
3. 如果显示 404，可能需要等待更长时间（最多 10 分钟）

### 步骤 7：分享给朋友

直接发送链接给朋友即可！例如：
```
https://你的用户名.github.io/neon-ouroboros/
```

---

## 🎯 方法二：使用命令行（适合有 Git 经验的用户）

### 步骤 1：在 GitHub 网站创建仓库

1. 访问 https://github.com
2. 点击右上角 `+` → `New repository`
3. 填写：
   - **Repository name**: `neon-ouroboros`
   - **Description**: `赛博朋克贪吃蛇游戏`
   - 选择 `Public`（公开）
   - ❌ **不要**勾选 `Initialize this repository with a README`
4. 点击 `Create repository`

### 步骤 2：初始化本地仓库

打开 PowerShell 或 CMD，执行：

```bash
# 进入游戏文件夹
cd "E:\CURSOR\网页测试\snack"

# 初始化 Git
git init

# 添加所有文件
git add .

# 提交
git commit -m "Initial commit: Neon Ouroboros game"

# 重命名分支为 main（如果 Git 版本较新）
git branch -M main

# 添加远程仓库（替换 你的用户名）
git remote add origin https://github.com/你的用户名/neon-ouroboros.git

# 推送代码
git push -u origin main
```

**注意：** 第一次推送可能需要登录 GitHub：
- 如果提示输入用户名和密码，使用 GitHub 的 Personal Access Token
- 生成 Token：GitHub → Settings → Developer settings → Personal access tokens → Generate new token
- 权限勾选 `repo`

### 步骤 3：启用 GitHub Pages

1. 访问仓库页面：`https://github.com/你的用户名/neon-ouroboros`
2. 点击 `Settings` → `Pages`
3. Source 选择 `main` 分支，`/ (root)` 文件夹
4. 点击 `Save`

### 步骤 4：访问链接

等待几分钟后访问：
```
https://你的用户名.github.io/neon-ouroboros/
```

---

## 🔧 常见问题解决

### Q1: 访问链接显示 404

**解决方法：**
1. 确认仓库是 `Public`（公开）
2. 确认已启用 GitHub Pages（Settings → Pages）
3. 等待 5-10 分钟（首次部署需要时间）
4. 检查文件路径是否正确

### Q2: 游戏无法加载（空白页面）

**解决方法：**
1. 打开浏览器开发者工具（F12）
2. 查看 Console（控制台）是否有错误
3. 确认所有文件都已上传（特别是 `src/` 文件夹）
4. 检查 `main.js` 中的导入路径是否正确

### Q3: 如何更新游戏？

**使用 GitHub Desktop：**
1. 修改代码后，在 GitHub Desktop 中会显示更改
2. 填写提交信息，点击 `Commit to main`
3. 点击 `Push origin` 推送更新
4. 等待几分钟，网站会自动更新

**使用命令行：**
```bash
cd "E:\CURSOR\网页测试\snack"
git add .
git commit -m "更新说明"
git push
```

### Q4: 如何自定义域名？

1. 在仓库根目录创建 `CNAME` 文件
2. 文件内容写你的域名，例如：`game.example.com`
3. 在域名 DNS 设置中添加 CNAME 记录指向 `你的用户名.github.io`

### Q5: 链接太长，如何缩短？

可以使用短链接服务：
- [bit.ly](https://bit.ly)
- [tinyurl.com](https://tinyurl.com)
- [is.gd](https://is.gd)

---

## 📝 快速检查清单

部署前确认：
- [ ] 所有文件都在仓库中（特别是 `src/` 文件夹）
- [ ] 仓库设置为 `Public`
- [ ] 已启用 GitHub Pages
- [ ] 等待了足够的时间（首次部署可能需要 10 分钟）

---

## 🎉 完成！

部署成功后，你的游戏链接格式为：
```
https://你的用户名.github.io/neon-ouroboros/
```

**分享给朋友：**
- 直接发送链接
- 可以在任何有网络的地方访问
- 无需安装任何软件
- 完全免费

---

## 💡 额外提示

1. **保护隐私：** 如果不想公开代码，可以：
   - 使用 GitHub Private 仓库 + GitHub Pages（需要 GitHub Pro，付费）
   - 或使用 Netlify/Vercel（支持私有仓库）

2. **性能优化：** 如果游戏较大，可以考虑：
   - 压缩图片资源
   - 使用 CDN 加速

3. **版本管理：** 每次更新游戏后记得提交并推送

---

祝部署顺利！🎮✨

