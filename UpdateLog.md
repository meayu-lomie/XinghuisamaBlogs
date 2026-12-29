# 更新日志与改造记录

## 2026-12-29 · 全站纸面刊物风补全与管理端运行模式根治（本地完成待验收）

- **运行模式根治（方案甲）**：`launcher.py` 源码环境默认固定走 `npm run dev` 开发源码模式（支持 HMR，不再自动加载 `.next/standalone` 旧产物），显式 `--prod` / `BLOG_PROD=1` 或 PyInstaller 打包后才走生产包；移走过期 2026-11-24 standalone 包；`next.config.ts` 关闭 `ignoreBuildErrors`，`npm run build` 实测通过；新增 `my-blog-manager/scripts/build-prod.bat`。
- **样式源统一（方案乙）**：新增 `scripts/sync-theme-css.py`，以博客端 `globals.css` 的 2–2c 变量/色板与 4–8 纸面映射/`.prose` 排版为唯一源同步到管理端（`--check` 校验一致）；管理端「预览成稿」直接挂载 `.prose` 不再另写一份样式；修正博客端桌面媒体查询里代码块 `0.875rem` 圆角覆盖为 `6px`。
- **纯展示组件两端同源**：`TimelineClient` / `TimelineNode` / `AboutClient` / `ClientTOC` 两端同骨架（管理端通过 `getHref`、`privateSlugs`、`headerAction` 注入编辑入口与私密标识）；`lib/markdown.ts` / `rehype-slug.ts` / `datetime.ts` 同步到管理端，详情页 TOC 目录由服务端锚点生成。
- **博客端剩余页面 100% 补齐**：说说改为短讯时间线、时间线改为编年横线目录（去掉矩阵/节点双模式切换）、标签总览改为索引目录、标签详情与目录流统一、照片墙去阴影去大圆角、项目页改为作品目录行、关于页改为细线 Tab 与无卡片热力图；404/错误页同步纸面刊物风；删除零引用的 `SearchBar.tsx`。
- **管理端外壳收敛**：杂谈列表改为横线目录 + 常驻编辑/删除/私密锁标（支持只看私密筛选）；杂谈详情改为博客详情排版 + 「修改此篇」；草稿箱改为横线列表并剥离 HTML 标签预览；编辑器、说说、照片墙、项目、5 个设置分区圆角统一收敛 `rounded-md`、去卡片浮起、清理 pink/amber/slate 残留色。

## 2026-12-29 · 阶段三（A + B + C 代码项）：创作字段闭环、系列知识网络与公开隐私保护

- **批次 A（创作与元数据闭环）**：
  - 修复「编辑器手填摘要写进 `description`、详情页/列表却读 `summary`，且读回时丢失 AI 摘要」的字段断裂；后端 `drafts.py` 与编辑器 state/快照统一读写 `summary`（同时写 `description` 兼容老文章）。
  - AI 摘要与标签合并为一次模型请求，按需生成（`summary` 为空，或正文长度变化 >20% 且摘要未被手改时生成摘要；`tags` 为空时建议 3–5 标签），编辑器新增「AI 生成摘要/标签」预览确认弹窗；模型报错原因（含 HTTP 响应 message）如实透传不弹空窗；发布时 AI 失败自动用本地干净正文前 80 字兜底摘要。
  - 「保存到博客」去掉强制 `window.location.reload()`，改为 `router.refresh()` 并在右上角给出「推送到 GitHub」引导条；修正「刷新会丢失队列」的错误提示（队列本就持久化于 `sessionStorage`）。
- **批次 B（知识组织与预览）**：
  - 新增可选 frontmatter 字段 `series`：草稿/发布/读取全链路支持，编辑器「所属系列」输入框带历史系列自动补全；详情页显示「第 x/y 篇」、系列阅读顺序列表与同系列前后导航；列表页支持系列徽标与系列筛选。
  - 新增站内文章引用：编辑器「引用」按钮弹出公开杂谈选择器插入 `/chatter/...` 链接；正文内站内链接在桌面端悬停 280ms 弹出纸面摘要预览卡（数据来自 `/api/chatter-index`，不含私密文章）。
  - 新增「预览成稿」：通过 React Portal 置顶全屏渲染（不落盘、不受父级层叠上下文遮挡），套用标题、提要、扁题图与对齐博客详情的正文样式。
- **批次 C（公开隐私与 RSS）**：
  - `git_publish.py` 私密保护：`excludePrivateFromPublish`（默认 `true`）开启时，写入临时索引后把 `chatters/*.md` 与 `moments/*.md` 中 `private: true` 的文件从索引移除（公开转私密的旧文件也会在下一次推送时从部署仓删除）；支持 GB18030 编码回退读取，frontmatter YAML 解析失败直接阻断发布（fail-safe）。
  - 新增 4 个社交隐藏开关（`hideQq/hideWechat/hideEmail/hideGoogle`）与 `excludePrivateFromPublish`，四份同步写入两份 `siteConfig.ts`、`config.py` 白名单与设置页 `formData`；`ClientSocials` 支持隐藏对应图标并把原生 `alert` 改为小字提示。
  - 修复关于页「近期更新」热力图未过滤 `private` 的问题；RSS 日期解析统一显式按东八区（`lib/datetime.ts`）避免 UTC 构建机相差 8 小时。
- **阶段三边界说明（公开那天再做）**：批次 D（撤掉 Cloudflare Access 登录墙、GitHub 部署仓改私有或清理历史提交中的私密文件）属于环境操作，需用户在场执行，未在本批代码中改动。

## 2026-12-29 · 阶段 1 底线修复 + 阶段 2 纸面刊物改版（青黛配色）

- **视觉方向与配色**：采用 C 方向「题图卷首」重构首页（纸面刊头 + 左题图右导语跨页 + 三栏篇目目录 + 短讯/博主双栏），删除首页杂谈/说说两个轮播与独立大名片卡组件；主题强调色由藏青蓝（`#2e4e7e` / `#7d9bc7`）切换为青黛（`#28536b` / `#86b3c9`），博客端与管理端同步；暗色 `--ink-faint` 提亮至 `#9a9183`（对比度 > 5.6）。
- **去卡片与目录流**：杂谈列表改为按年份分组的横线目录流（标题 + 干净摘要 + 时长 + 标签，配细线过滤框与文字标签筛选），移除 `rounded-2xl` 白卡与瀑布流；详情页去除外围白卡与 16:9 顶栏大横幅，改为标题 → 元信息 → 提要 → 扁题图 → 正文（17px / 1.95 行高，正文宽 680px），侧栏去卡片化；页脚增加 RSS 入口。
- **阶段 1 底线修复**：
  - 修复私密文章（`private: true`）在详情页「上一篇 / 下一篇」与「近期杂谈」中的标题泄露；
  - 修复 Tailwind `font-serif` 覆盖 `--font-reading` 导致正文中文字体未走思源宋体栈的问题，去除正文引用块伪斜体；
  - 新增服务端 `lib/rehype-slug.ts` 生成稳定去重的标题锚点 id（SSR 直出），`ClientTOC` 改用原生 `<a href="#...">` 支持 URL hash 分享与浏览器后退，支持「收起/展开小节」；移动端目录改为正文上方折叠面板；
  - 移动端去除右下角悬浮返回圆球、右侧拖拽球与目录圆钮（删除 `MobileBackButton`），改为顶部 48px 细条（返回 + 当前栏目 + 搜索 + 明暗）与底部单一 Dock（首页/杂谈/说说/更多，「更多」唤起罗盘菜单）；回顶按钮仅在桌面显示；
  - 全局搜索支持 `/` 唤起、按平台显示快捷键、展示正文命中上下文高亮（修复 `searchText` 被转小写的问题）；
  - 两份 `siteConfig.ts` 的 `siteUrl` 更新为 `https://meayu.dpdns.org`，`bgEnabled` 默认改为 `false`（保留 `bgImages`）；
  - 重写 `cms_core/api/git_publish.py`：改用临时 Git 索引 + plumbing 命令构造以远端 `meayu-blog/main` 为父提交、仅替换 `XHBlogs/` 子树的提交，不再污染本地分支/暂存区或产生半树提交。

## 2026-12-29 · 文档对齐与死代码清理

- **主开发仓库明确为 `origin`（`meayu-lomie/XinghuisamaBlogs`）**：本地 `main` 切回跟踪 `origin/main`；部署仓 `meayu-blog`（`shirakawaaya/meayu-blog`）仍专用于「推送到 GitHub」内容发布与远端 VM 轮询构建。
- **修复站点图标配置不生效**：博客前端 `XHBlogs/app/layout.tsx` 原先写死本地 `/favicon.ico` 与 `/favicon.png`，导致设置页「网站图标」写入的 `faviconUrl` 对博客端无效；现改为优先读取 `siteConfig.faviconUrl`，留空回落本地文件。
- **清理残留依赖与死代码**：
  - 两个子项目卸载零引用的 `@giscus/react`（含 lockfile 同步）；
  - `cms_core/api/deploy.py` 移除 `staticRepoUrl` / `staticBranch` / `sourceRepoUrl` / `sourceBranch` 历史默认字段与尾部孤儿注释；
  - 编辑器 `editor/page.tsx` 与 `MetaMatrix.tsx` 移除残留的 `'post'` 类型联合、`historyPostTags` 死状态及 `postTags` 字段读取（后端 `/api/drafts/all_tags` 早已只返回 `chatterTags`）。
- **文档口径对齐**：重写 `README.md` / `README_en.md` 并修订根 `AGENTS.md`，去除手账双版式、giscus 评论、Vercel/Deploy Key 部署助手等已删除特性描述，补充真实发布链路、设置分区保存模式与当前导航顺序。

## 2026-11（11-18 ~ 11-24）· 安全加固、界面收敛与发布链路重做

- **内容模型精简到底**：仅保留「杂谈」（`XHBlogs/chatters/`，有草稿）与「说说」（`XHBlogs/moments/`，弹窗直发无草稿）；post 类型、`/posts` 路由、轮播组件彻底移除。
- **去同步直写架构**：FastAPI 与管理端 Next 服务端组件直接读写 `XHBlogs/`（Python 走 `cms_core/paths.py`，TS 走 `lib/blog-paths.ts`，路径取 `data/deploy_config.json` 的 `blogPath`），相册与项目数据写入 `XHBlogs/data/`。
- **主题与视觉收敛**：手账版式（`.theme-journal`）下线，仅保留宣纸 `.theme-xuan` × 明暗两态；强调色改为绀青/藏青蓝 `--accent`（亮 `#2e4e7e` / 暗 `#7d9bc7`），`indigo/purple/pink` 色族全部重映射到 `--accent`；打磨排版层级、图片图注与大纲。
- **移除评论与运行天数**：giscus 组件、`giscusConfig` 白名单字段、页脚运行天数全部移除。
- **安全加固**：Markdown 渲染接入 `rehype-sanitize` 白名单过滤；FastAPI 增加 `X-Local-Token` 校验（`launcher.py` 生成令牌注入 `BLOG_LOCAL_TOKEN` 并写入 `backend_config.json`，管理端 `BackendAuthInit` 全局包装 `fetch` 自动补头）与非本机 `Origin` 拦截；文件 ID 统一经 `safe_id` 净化防目录穿越；32 项综合审查修复（编辑器防丢稿、私密过滤、可访问性、搜索口径等）。
- **图床迁移至 Cloudflare R2**：Lsky Pro 外链图床链路整体删除；R2 凭据仅存本地 `data/r2_config.json`（脱敏回显），未启用 R2 时回落本地 `public/images`；上传统一压缩（最长边 2000px、JPEG 85，透明 PNG 保留，GIF 不动）。图片工具箱内的旧配置面板已移除。
- **AI 润色与摘要**：支持 OpenAI 兼容与 Gemini 原生协议，Key 只存本地 `data/model_config.json`；润色改为预览确认后应用，提示词支持正文/纯文本双模式自定义；杂谈发布时自动生成不超过 80 字摘要写入 frontmatter `summary`（失败不阻塞发布）。
- **部署链路重做**：移除设置页 Vercel / Deploy Key / 源码同步部署区块（`9617ad3`）；`RepoSection` 只保留 `blogPath` 配置。Navbar 新增「推送到 GitHub」（`5e151ff`，`POST /api/git/publish`），只提交 `XHBlogs/` 子目录并推送到部署仓 `shirakawaaya/meayu-blog` 的 `main`（强制 HTTP/1.1 + 代理 `127.0.0.1:7890`），由远端 VM 轮询自动构建上线；本地落盘（「保存到博客」）与对外发布彻底分离。
- **站点信息切换**：域名切换至 `https://meayu.ipv64.net`（`b49f930`），启用 R2 背景轮播，站点图标更新为羽毛版。

## 2026-10 · Fork 初期个性化改造（基于上游 0.3.2）

> 以下为 fork 初期的阶段性记录，部分机制（如手账双版式、giscus 评论、运行统计）已在 2026-11 的下线清理中移除，仅作历史沿革保留。

- **纸张主题初版**：引入宣纸/手账双版式与墨色系色板（当时主色为印章红，后于 2026-11 调整为藏青蓝），`paper-card` 纸片卡压于全站背景轮播之上。
- **阅读与检索增强**：杂谈详情新增阅读时长与字数、目录 TOC、代码块一键复制、上一篇/下一篇导航；新增标签聚合页 `/tags` 与 `/tags/[tag]`；全站搜索同时覆盖杂谈与说说（带锚点直达）。
- **站点基建**：接入 RSS（`/feed.xml`）、`sitemap.ts`、`robots.ts` 与 OpenGraph metadata，新增 `siteUrl` 配置。
- **页面切换视图过渡**：接入 View Transitions（`next-view-transitions`），封面与头像共享元素过渡，不支持的浏览器自动降级。
- **AI 与图片本地体验**：编辑器接入 AI 润色与图片上传压缩；导航重排为内容优先，文案统一纸面化。

---

## 上游原始更新日志（存档，非当前代码状态）

> 以下为上游 `heiehiehi/XinghuisamaBlogs`（0.1.1 ~ 0.2.3）原始日志，涉及的音乐、友链、Lsky 等模块在本 fork 中均已删除。

### 版本 0.2.1 ~ 0.2.3

1. 优化移动端显示卡顿：调整移动端特效，减轻卡顿。
2. 增加各页面对移动端适配：首页、杂谈、归档等页面及移动端导航栏。
3. 关于页新增动态：展示提交记录。
4. 友链介绍可修改：控制台可编辑可复制信息。
5. 问题修复：`Start.dat` 闪退、标题无法修改。
6. 更新博客源码：实现源码更新。

### 版本 0.1.1

1. 标题页与图标自定义（`faviconUrl`、`navTitle` 等）。
2. 文章支持 LaTeX 公式显示（感谢 @inWunsch）。
3. 评论系统 bug 修复。
4. `siteconfig` 设置新增字段。
5. 增加环境变量配置项。
