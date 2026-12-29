# 星辉拾光集 · 项目规则（AGENTS.md）

> 主仓库（源码与日常开发，远端 `origin`）：`meayu-lomie/XinghuisamaBlogs`（fork 自 `heiehiehi/XinghuisamaBlogs`）。
> 部署仓库（远端 `meayu-blog`）：`shirakawaaya/meayu-blog`。本地 `main` 跟踪 `origin/main`；内容发布时通过管理端「推送到 GitHub」把 `XHBlogs/` 子目录推到 `meayu-blog/main`，由远端 VM 轮询自动构建上线。
> 两个子目录各有 Next.js 自动生成的 `AGENTS.md`（Next 版本提示），**不要修改它们**；本文件是仓库根的项目规则总纲。

## 1. 仓库结构

| 路径 | 说明 |
|---|---|
| `XHBlogs/` | **博客前端**（Next.js，端口 3000），对外展示 |
| `my-blog-manager/` | **管理控制台**（Next.js + Python FastAPI），后台创作与设置 |
| `my-blog-manager/cms_core/` | Python 后端（FastAPI + uvicorn，由 `launcher.py` 拉起） |

## 2. 内容模型（铁律）

- **只有两种内容类型**：`杂谈`（`XHBlogs/chatters/`）和 `说说`（`XHBlogs/moments/`）。
- **`文章`（post）类型已彻底删除**，不要恢复：不要重建 `/posts` 路由、不要恢复 `post` 类型、不要恢复 `LatestPostsCarousel`。
- **私密不外发**：`private: true` 的杂谈/说说在博客页面全隐藏（含详情上下篇、侧栏、关于页热力图、标签、RSS），且当 `siteConfig.excludePrivateFromPublish` 为 `true`（默认）时 `git_publish.py` 会把它们从部署仓提交中剔除；YAML 解析失败会阻断发布（fail-safe）。
- **名称固定**「杂谈」「说说」，不要再改（曾用备选：随笔 / 动态）。
- **内容唯一真相源 = `XHBlogs/` 目录**。后端（Python `cms_core/paths.py` 的 `get_blog_root()`、管理端 Next 服务端组件 `lib/blog-paths.ts` 的 `getBlogRoot()` / `getBlogDir()`）直接读写博客目录，路径取自 `my-blog-manager/data/deploy_config.json` 的 `blogPath`（本机已配为本仓 `XHBlogs`）。**没有同步环节**（同步架构已删除，不要重建）。
- 相册与项目数据同理：真相源是 `XHBlogs/data/albums.ts` 与 `XHBlogs/data/projects.ts`；`my-blog-manager/data/` 下同名文件只放类型定义，不是数据副本。
- **frontmatter 字段**：杂谈除 `title/date/tags/mood/cover/description` 外，另有 `summary`（提要，编辑器「摘要」与 AI 生成统一写入它，`description` 同步存一份作兜底）与可选 `series`（系列合集名，详情页/列表自动串联同系列）。
- **草稿**：只有「杂谈」有草稿（存 `my-blog-manager/manager_data/drafts`）。**说说没有草稿机制**（说说页弹窗发布即落盘，别给说说加草稿，除非用户明确要求）。

## 3. 后台导航（管理端）

`写杂谈 / 草稿箱 / 杂谈 / 说说 / 时间线 / 照片墙 / 项目 / 关于 / 设置`

- 管理端首页 `/` 直接重定向到 `/editor`。
- 「写杂谈」→ `/editor`（编辑器默认 `type=chatter`，也支持 `type=about` 编辑关于页）。
- 「关于」→ 管理端展示页（读博客目录 `app/about/about.md`）＋「编辑关于页」入口。

## 4. 主题与样式

- 纸张主题：只有宣纸一套（`.theme-xuan`），× 明/暗；手账版式已于 2026-11-19 下线（变量层与切换 UI 均已删除，导航只保留明暗切换按钮），不要恢复双版式。
- CSS 变量：`--paper`、`--paper-deep`、`--ink`、`--ink-soft`、`--ink-faint`、`--rule`、`--accent`（青黛，明 `#28536b` / 暗 `#86b3c9`）、`--accent-soft`、`--card`、`--card-border`、`--code-bg`、`--paper-grain-*`、`--grid`、`--tape-*`。
- **`indigo/pink/purple` 色族已重映射到 `--accent`**，所以 `bg-indigo-500` / `text-indigo-500` 就是强调色（青黛，#28536b / 暗 #86b3c9）。新增 UI 用这些工具类表达强调色，不要写死 hex。
- 层级：**背景轮播 `z-0`** ← 纸纹 `body::after` `z-1` ← 内容 `z-10`。
- **禁止 emoji**，界面文案中文。
- 保留英文装饰标签时格式：`中文 · English`（如 `杂谈 · Records`、`说说 · Moments`）。
- Tailwind v4：自定义动画用 `@utility` 写在 `globals.css`，裸 CSS 类不会生效。

## 5. 设置页的配置写入机制（重点）

两种模式：

**A. 队列模式（siteConfig 类：个人名片 ProfileSection、视觉背景图列表 BackgroundSection）**
`handleUpdate` 改 `formData` → 点「暂存」按钮 `pushToQueue` → Navbar「保存到博客」→ `POST /api/config/update { updates: payload }` → **同时写两份 siteConfig.ts**（管理端＋博客前端）。

⚠️ **`pushToQueue` 的 payload 是整个 `formData` 快照**；它接收的 `key`/`value` 参数在 Navbar 的 `CONFIG` 分支**被忽略**。所以：
- 开关类控件要么先 `handleUpdate` 再让用户点「暂存」；
- 要么（如「全站背景轮播」开关）**直接调 API 立即生效**，不要只 `pushToQueue` 传个 value 就完了——那会产生"假消息"。

**B. 直接 API 模式（不经队列，立即生效）**
- `bgEnabled` 开关：`POST /api/config/update`（见 `BackgroundSection.tsx`；默认 `false` 纯色宣纸背景，开启背景轮播时展示卡片需注意文字对比度）。
- 图库配置（现只含 Cloudflare R2 配置）：`POST /api/r2/update`，读 `GET /api/r2/get`，测连通 `POST /api/r2/test`。
- 模型设置：`POST /api/model/update`（见 `ModelSection.tsx`）。
- 仓库路径（`blogPath`）：`POST /api/deploy/config`，校验用 `POST /api/deploy/check-path`。

**新增 siteConfig 根字段必须同时做四件事**（漏一件就写不进去）：
1. 加进 `XHBlogs/siteConfig.ts`
2. 加进 `my-blog-manager/siteConfig.ts`
3. 加进 `cms_core/api/config.py` 的 `VALID_ROOT_KEYS`（否则被静默拦截）
4. 加进 `my-blog-manager/app/settings/page.tsx` 的 `formData` 初始化

**不要假装成功**：`config.py` 在"0 个字段被写入"时返回 `success: False`。前端要如实报错，不要只显示"已加入队列"。

## 6. 日期处理

- **禁止用 `toISOString()` 生成用户可见日期**（UTC+8 凌晨会差一天，已踩过坑）。
- 用 `toLocaleDateString('sv-SE')` / `toLocaleString('sv-SE')`。
- 存储：说说用完整时间戳；杂谈用 `YYYY-MM-DD HH:MM:SS`。

## 7. 已删除、不要恢复

- 手账版式：`.theme-journal`、版式切换 UI、双主题切换按钮
- giscus 评论：组件、`giscusConfig` 字段、`@giscus/react` 依赖（2026-12-29 已从两个 `package.json` 卸载）
- Vercel / Deploy Key 部署助手与 Lsky 图床（见第 8 节）
- 音乐链路：`MusicPlayer` / `MusicProvider` / `CloudPlayer` / `LyricBar` / `SidebarLyric` / `app/api/music`
- 小猫 AI：`app/api/chat`（两个子项目）、`app/api/test`、`app/api/weather`
- 特效组件：`BackgroundEffects`、`BackgroundSlider`、`Sakura`、`Fireflies`、`GlobalSnow`、`ClickEffect`、`SplashScreen`、`SiteDashboard`、`ThemeToggleBlock`、`WeatherWidget`、`WindyGrass`、`DanmakuBackground`、`CyberCat`、`LabComments`、`GlobalToolbox`
- 友链：`friends`
- 早期遗留零引用搜索组件 `SearchBar.tsx`（搜索弹窗统一在 Navbar 内实现）
- 工具箱：`components/toolbox/CalculatorTool`
- 「归档」已改名**「时间线」**（`/timeline`）

## 8. 图片

- **双存储**：存量图片在本地 `XHBlogs/public/images/`，内容里写 `/images/xxx.png`；**新图片默认走 Cloudflare R2 图床**（管理端设置 → 图库里启用并配置后，上传经后端 `POST /api/picbed/upload` 直传 R2，内容里写公开地址全 URL）。R2 未启用/未配全时自动回落本地存储，前端以 `GET /api/picbed/storage` 的返回为准，不要自己判断。
- **R2 凭据只存后端本地 `my-blog-manager/data/r2_config.json`**（已 gitignore，脱敏回显），**绝不写入 siteConfig**。Lsky Pro 外链图床链路已于 2026-11-18 整体删除，不要恢复（`picBedName/picBedUrl/picBedToken` 字段与白名单条目一并清除）。
- 上传自动压缩：最长边 2000px + JPEG 质量 85（PNG 带透明通道保留），本地与 R2 两条上传路径都先压缩再存。
- 不用 jsDelivr、不用除 R2 外的远程 CDN。`defaultPostCover` / `photoWallImage` 的历史外链可保留，但**不要再新增外链依赖**。
- 管理端预览图片走 `app/images/[name]/route.ts`（代理到博客目录，含目录穿越防护）；R2 图片是全 URL，预览直接用原地址。

## 9. AI 润色

- 入口：编辑器工具栏按钮、说说发布框「AI 润色」→ `POST /api/polish`（Node route，服务端读 `data/model_config.json`，Key 不出服务端）。
- 模型设置（设置 → 模型设置）：协议（OpenAI 兼容 / Gemini 原生）、请求 URL、模型 ID、API Key（存 `my-blog-manager/data/model_config.json`，**不入库**，脱敏回显 `****xxxx`）。
- 润色提示词可配置（正文模式 / 纯文本模式两个文本框 +「恢复默认」）。
- 交互：**预览确认**（展示润色结果 → 「应用」/「丢弃」），不要直接覆盖原文。

## 10. 命令与端口

- 博客前端：`XHBlogs/启动博客前端.bat`（npm run dev → 3000）。
- 管理端：`my-blog-manager/启动管理端.bat`（`python launcher.py` → 随机端口）；`api_port` 从 `my-blog-manager/public/backend_config.json` 读取。
- ⚠️ **管理端运行模式（2026-12-29 方案甲拍板）**：源码环境下 `launcher.py` **默认永远走 `npm run dev` 开发源码模式**（支持 HMR 热更新，改代码即生效，绝不自动加载 `.next/standalone` 旧包）；只有显式传 `python launcher.py --prod` 或设 `BLOG_PROD=1` 才跑生产包（PyInstaller 打包成 exe 后 `sys.frozen=True` 固定走 standalone）。需要打生产包时运行 `my-blog-manager/scripts/build-prod.bat`（内含 `npm run build`，且 `ignoreBuildErrors` 已改为 `false`，类型报错会阻断构建）。
- **两端主题样式唯一源**：`XHBlogs/app/globals.css` 的变量/色板（2-2c 节）与纸面映射、`.prose` 正文排版（4-8 节）是唯一真源，管理端通过 `scripts/sync-theme-css.py` 同步（带 `[SYNCED-FROM-XHBLOGS]` 标记块），**改这段必须改博客端并运行 `python scripts/sync-theme-css.py`**（`--check` 可验收两端一致），不要手改管理端标记块。
- **纯展示组件同源**：`TimelineClient.tsx`、`TimelineNode.tsx`、`AboutClient.tsx`、`ClientTOC.tsx` 两端保持同骨架（管理端 Link 用 `next/link`），管理端通过可选 props（`getHref`、`privateSlugs`、`headerAction`）注入编辑/私密标识；Markdown 渲染管线 `lib/markdown.ts` 两端一致（含 `rehype-slug` 服务端锚点）。
- ⚠️ **改 `cms_core/*.py` 后必须重启后端**（uvicorn 不热重载）。建议整个 launcher 一起重启：前端与后端端口成对生成，只重启其中一个会导致 `backend_config.json` 的端口与现役后端不匹配 → 设置页报"后端未连接"。
- ⚠️ Next 16 同一目录只允许一个 dev 实例，重复启动会报 `Another next dev server is already running`。**不要动用户自己跑着的 3000 端口博客前端进程**；验证优先用现役实例或临时端口，验证完关掉临时进程。

## 11. 验证流程（改完必做）

1. **两个项目分别 `npx tsc --noEmit`，必须 0 错误**（当前基线就是 0，不要引入新错误）。
2. 页面渲染检查：博客端 `http://localhost:3000`（首页 / 时间线 / 杂谈 / 说说）；管理端现役端口（首页重定向到 `/editor`，设置页 `/settings`）。
3. **API / 配置改动必须端到端验证**：确认字段真的写进**两份** `siteConfig.ts`，且对应页面渲染真的变化。**不要只看 `success: true`**——曾出现 `success=True` 但 0 字段写入的"假消息"（因为后端白名单没加载）。**改 `config.py` 白名单后未重启后端 = 静默失败**。教训：宁可重启后端再验证；测试后把临时改的配置恢复原值。

## 12. 协作偏好

- **先梳理、不确定就问，再动手**（用户明确要求："不确定先问我再动手，明确之后再改"）。
- 修改前先勘察（grep / read），改完如实汇报"改了什么 / 实际验证了什么 / 残留风险"。
- 端到端验证要渲染确认，不靠推断；没打通就说没打通，不要报告"已完成"。

## 13. Git 与提交

- **日常开发与代码提交全部在 `origin`（`meayu-lomie/XinghuisamaBlogs`）**：本地 `main` 跟踪 `origin/main`，功能分支也从 `origin/main` 拉。
- **部署仓 `meayu-blog`（`shirakawaaya/meayu-blog`）只由「推送到 GitHub」发布内容**：`POST /api/git/publish`（`cms_core/api/git_publish.py`）以远端 `meayu-blog/main` 最新提交为父提交，用临时 `GIT_INDEX_FILE` + plumbing（`read-tree`/`write-tree`/`commit-tree`）只把本地 `XHBlogs/` 子树拼成新提交（message 形如 `blog: 发布管理端内容改动（YYYY-MM-DD HH:MM）`），再推送 `<sha>:refs/heads/main`（强制 HTTP/1.1 + 代理 `127.0.0.1:7890`）。不改动本地分支、不碰暂存区，也不把本地管理端改动或分叉历史带上部署仓。
- 未经用户明确要求，不要主动 commit 或 push；commit message 用**中文**（代码提交按 `feat:` / `fix:` / `refactor:` / `chore:` 前缀），**禁止** AI 署名 / `Co-Authored-By`。
- 提交前确认只含目标文件；不要提交密钥与本机配置（见第 14 节）。

## 14. `.gitignore` 已排除（不要提交）

- `data/model_config.json`（含 API Key）
- `data/r2_config.json`（含 R2 Access Key / Secret）
- `data/deploy_config.json`（本机博客路径）
- `public/backend_config.json`（端口）
- `window_config.json`、`__pycache__/`、`manager_data/`
- `XHBlogs/_sync_backup/`（同步时代备份）
- `my-blog-manager/posts`、`chatters`、`moments`（陈旧副本，真相源在 XHBlogs）

## 15. 编辑工具注意事项

- 同一 `Edit` 调用内的多个 `ops` 共享同一份行号基线且不重叠；改完一处要重新 `Read` 再改下一处（否则会错位 / 吞行，曾多次造成结构损坏）。
- PowerShell 里正则用**单引号**；路径含 `[]` 或 `()` 用 `-LiteralPath`；含 `(` 的文件名（如 `(3`）要用变量拼接路径，否则报错。

## 16. 关键文件路径速查

| 用途 | 文件 |
|---|---|
| 内容读写路径解析 | `my-blog-manager/cms_core/paths.py` |
| 站点配置读写 + 白名单 | `my-blog-manager/cms_core/api/config.py` |
| 草稿 / 杂谈读写 | `my-blog-manager/cms_core/api/drafts.py` |
| 图片上传 / 压缩 | `my-blog-manager/cms_core/api/picbed.py` |
| 模型配置 | `my-blog-manager/cms_core/api/model_config.py` |
| 润色代理 | `my-blog-manager/app/api/polish/route.ts` |
| 推送到 GitHub（部署） | `my-blog-manager/cms_core/api/git_publish.py` |
| 博客路径配置（blogPath） | `my-blog-manager/cms_core/api/deploy.py` |
| 博客首页 | `XHBlogs/app/page.tsx` |
| 博客布局（背景轮播挂载点） | `XHBlogs/app/layout.tsx` |
| 主题变量 + 色板重映射 | `XHBlogs/app/globals.css` |
