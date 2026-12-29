# Meayu の 拾光集

一套纸面刊物风格的个人博客系统：宣纸版式（`.theme-xuan`）× 明暗双态，青黛强调色，去卡片化与报刊目录流排版（C 题图卷首首页 + 横线细目列表 + 阅读页），默认纯色宣纸纸纹背景。本项目是 [XinghuisamaBlogs](https://github.com/heiehiehi/XinghuisamaBlogs) 的个性化改造版，由本地前端展示（`XHBlogs/`）与本地管理控制台（`my-blog-manager/`）组成，支持 TipTap 富文本与 Markdown 双模式写作、AI 润色与摘要、草稿管理，并通过推送 GitHub 触发远端自动构建上线。

线上地址：[https://meayu.dpdns.org](https://meayu.dpdns.org)（当前配置了 Cloudflare Access 保护，仅授权用户可访问）

[![English](https://img.shields.io/badge/Language-English-blue.svg)](README_en.md)
[![中文](https://img.shields.io/badge/语言-中文-red.svg)](README.md)

---

## 内容模型

内容只有两种，命名固定：

| 类型 | 位置 | 说明 |
|---|---|---|
| 杂谈 | `XHBlogs/chatters/*.md` | 长文，frontmatter：`title / date / tags / mood / cover / description / summary`（私密杂谈另有 `private`）；支持草稿（存 `my-blog-manager/manager_data/drafts/`） |
| 说说 | `XHBlogs/moments/*.md` | 短动态，frontmatter：`date / location / images`；弹窗发布即落盘，无草稿机制 |

**内容唯一真相源 = `XHBlogs/` 目录**：

- Python 后端通过 `cms_core/paths.py`（`get_blog_root()`）直接读写博客目录；管理端 Next.js 服务端组件通过 `lib/blog-paths.ts`（`getBlogRoot()` / `getBlogDir()`）读取同一目录。
- 博客目录路径来自 `my-blog-manager/data/deploy_config.json` 的 `blogPath`（在管理端【设置 → 项目仓库设置】中配置，该文件已被 gitignore）。
- 相册与项目数据同理：真相源是 `XHBlogs/data/albums.ts` 与 `XHBlogs/data/projects.ts`；`my-blog-manager/data/` 下的同名文件只存类型定义。
- 早期「文章（post）」类型、音乐、评论、友链、同步双轨机制均已彻底删除，不再保留。

## 功能特性

**前端（XHBlogs，Next.js 16 + Tailwind CSS v4）**

- 纸面主题：仅宣纸（`.theme-xuan`）× 明暗两态；强调色为青黛（亮 `#28536b`、暗 `#86b3c9`），`indigo` / `purple` / `pink` 色族均重映射到 `--accent`，文字映射到墨色系，正文统一 `--font-reading` 衬线栈；背景轮播默认关闭（`bgEnabled: false`，可开启）
- 首页（C · 题图卷首）：纸面刊头 + 左题图右导语的主打跨页 + 三栏其余篇目目录 + 短讯/博主信息双栏；无内容的短讯或相册模块自动省略
- 杂谈详情：阅读时长与字数、目录 TOC、代码块一键复制、上一篇/下一篇、可点击标签徽标、AI 摘要卡（无评论功能）
- 页面切换：View Transitions 过渡（不支持浏览器自动降级为入场动画）
- 页面：标签聚合页（`/tags`、`/tags/[tag]`）、时间线（`/timeline`）、杂谈（`/chatter`、`/chatter/[slug]`）、说说（`/moments`）、照片墙（`/photowall`，灯箱）、项目（`/projects`）、关于（`/about`）
- 基建：RSS（`/feed.xml`）、sitemap、robots、OpenGraph metadata；页脚展示版权年份区间（取 `buildDate` 年份为起始）与可选备案信息（`icpConfig`）

**管理控制台（my-blog-manager，Next.js + FastAPI）**

- 顶部导航：`写杂谈 / 草稿箱 / 杂谈 / 说说 / 时间线 / 照片墙 / 项目 / 关于 / 设置`（访问 `/` 重定向到 `/editor`）
- 编辑器：TipTap 3 富文本 + Markdown 源码模式，支持粘贴 Markdown 转富文本、图片上传与图床工具、`type=about` 编辑关于页；「关于」导航项展示博客关于页并提供编辑入口
- 草稿与发布：仅杂谈有草稿箱；说说在说说页弹窗直接发布；「保存到博客」把待保存队列写入本地 `XHBlogs/` 文件，与对外发布分离
- 系列合集与站内引用：杂谈 frontmatter 可选 `series` 字段，详情页自动显示「系列：xxx（第 x/y 篇）」与系列阅读顺序列表，列表页可按系列筛选；正文里指向本站其他公开杂谈的链接在桌面端鼠标悬停 280ms 弹出摘要预览卡
- 私密与公开边界：`private: true` 内容在所有公开入口隐藏，且默认在「推送到 GitHub」时从部署仓提交中剔除（可在【设置 → 个人名片设置】关闭该保护）；设置页提供 QQ / 微信 / 邮箱 / Google 图标隐藏开关
- AI 能力：编辑器与说说发布框支持 AI 润色（`POST /api/polish`，预览确认后「应用」或「丢弃」，不直接覆盖原文）；杂谈发布时若 `summary` 为空（或正文较上次变化超过 20% 且未手改摘要）自动调用 AI 生成不超过 80 字摘要；标签为空时在同一次请求中顺带建议 3–5 个标签；模型未配置或调用失败时发布不阻塞（自动用本地干净正文前 80 字作摘要），编辑器内也有手动「AI 生成摘要/标签（预览确认）」按钮
- 设置页（5 个分区）：
  - 个人名片设置：站名、导航分段标题、网站图标、头像、作者与简介、社交链接、备案信息等（队列模式）
  - 视觉背景配置：背景轮播开关（直调 API 立即生效）与背景图列表（队列模式）
  - 图库配置管理：Cloudflare R2 图床配置与连通性测试（直调 `/api/r2/*` 立即生效，不经队列）
  - 模型设置：OpenAI 兼容 / Gemini 原生协议、请求 URL、模型 ID、API Key、润色提示词（正文 / 纯文本双模式）与测试（直调 `/api/model/*` 立即生效）
  - 项目仓库设置：仅配置本地 `blogPath`（校验 `/api/deploy/check-path`，保存 `/api/deploy/config`）

## 快速开始

环境要求：Node.js **>= 20.9.0**（Next.js 16.2 要求）、npm、Python 3.10+（图片压缩依赖 Pillow，未安装时自动降级为原图上传）、Git。

1. **安装依赖**（首次或拉取更新后）：
   ```bash
   cd XHBlogs && npm install
   cd ../my-blog-manager && npm install
   ```
2. **启动博客前端**：双击 `XHBlogs/启动博客前端.bat`（`npm run dev` → http://localhost:3000）。
3. **启动管理控制台**：双击 `my-blog-manager/启动管理端.bat`（`python launcher.py`，前后端端口成对随机生成，后端端口与令牌写入 `public/backend_config.json`）。浏览器从启动器打开的管理端会自动携带 `X-Local-Token` 访问后端；直接运行后端且未设 `BLOG_LOCAL_TOKEN` 时后端不校验令牌。

> 注意：
> - 修改 `my-blog-manager/cms_core/*.py` 后必须整体重启 launcher（uvicorn 不热重载；前后端端口成对生成，不能只重启其中一个）。
> - Next 16 同一目录只允许一个 dev 实例。

## 部署与发布链路

本仓库有两套 GitHub 远端，职责分开：

| 远端名 | 仓库 | 用途 |
|---|---|---|
| `origin` | `meayu-lomie/XinghuisamaBlogs` | **源码与日常开发主仓库**，本地 `main` 跟踪 `origin/main`；代码修改、文档更新都提交并推到这里 |
| `meayu-blog` | `shirakawaaya/meayu-blog` | **部署仓库**，远端 VM 轮询其 `main` 分支并自动构建上线 |

日常流程：

1. **代码开发**：修改代码后在 `origin`（`meayu-lomie/XinghuisamaBlogs`）提交并推送。管理端代码改动不会被「推送到 GitHub」按钮带上部署仓；如需更新部署仓中的非 `XHBlogs/` 内容，需手动向 `meayu-blog` 推送。
2. **发布内容**（杂谈、说说、相册、项目、站点配置）：
   - 先在管理端把改动「保存到博客」（写入本地 `XHBlogs/`）；
   - 再点右上角「推送到 GitHub」（`POST /api/git/publish`，见 `my-blog-manager/cms_core/api/git_publish.py`）：以远端 `meayu-blog/main` 最新提交为父提交，通过临时 Git 索引与底层命令生成一个只替换 `XHBlogs/` 子树的新提交（不改动本地分支与暂存区，也不夹带管理端代码改动），再以 HTTP/1.1 经代理 `127.0.0.1:7890` 推送到 `meayu-blog/main`；
   - 远端 VM 轮询 `meayu-blog/main` 自动构建上线。
3. **域名与图标**：站点域名配置在两份 `siteConfig.ts` 的 `siteUrl`（当前 `https://meayu.dpdns.org`）；站点图标优先取 `faviconUrl`（未配置时回落本地 `/favicon.ico` 与 `/favicon.png`）。

## 配置要点

- **站点配置**：`siteConfig.ts` 有两份（`XHBlogs/` 与 `my-blog-manager/`）。新增根字段必须四处同步：两份 `siteConfig.ts`、`cms_core/api/config.py` 的 `VALID_ROOT_KEYS` 白名单、设置页 `formData` 初始化，详见 [AGENTS.md](AGENTS.md)。
- **安全边界**：模型 API Key 只存 `my-blog-manager/data/model_config.json`；R2 Access Key / Secret 只存 `my-blog-manager/data/r2_config.json`；两者均已 gitignore、脱敏回显，绝不写入 `siteConfig.ts`。后端接口校验 `X-Local-Token` 并拦截非本机 Origin。
- **图片存储**：新图默认走 Cloudflare R2（设置 → 图库配置管理中启用并保存凭据），写入公开地址全 URL；R2 未启用或未配全时回落本地 `XHBlogs/public/images/`（前端以 `GET /api/picbed/storage` 返回为准）。所有非动图上传前自动压缩（最长边 2000px、JPEG 质量 85，带透明通道 PNG 保留 PNG，GIF 动图原样保留）。不使用 jsDelivr 或 R2 以外的远程 CDN。

## 与上游的主要差异

- **移除**：post 文章类型、手账双版式、giscus 评论、运行天数、音乐链路、小猫 AI、特效组件、友链、工具箱、等级系统、内容同步双轨、Lsky 图床、Vercel / Deploy Key 部署助手
- **新增与重做**：宣纸纸面主题体系（绀青强调色）、AI 润色（预览确认）与发布摘要、标签聚合页、RSS / sitemap / OpenGraph、View Transitions、全站背景轮播、Markdown 安全过滤与本地令牌鉴权、Cloudflare R2 直传、直写 `XHBlogs/` 架构、「保存到博客」与「推送到 GitHub」分离发布

## 许可证

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC%20BY--NC%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc/4.0/)

> 本项目沿用上游的 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 许可协议。允许免费学习、分享和二次修改后发布（二次开源发布需提及原作者），但**严禁用于任何商业用途**。
>
> 上游原项目：[heiehiehi/XinghuisamaBlogs](https://github.com/heiehiehi/XinghuisamaBlogs)，感谢原作者的出色工作。
