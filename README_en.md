# Meayu の 拾光集

A paper-magazine personal blog system: a single Xuan-paper theme (`.theme-xuan`) in light and dark modes, a Qingdai (plant-dyed teal-blue) accent, cardless editorial list layouts, and a magazine-spread homepage. This is a personalized fork of [XinghuisamaBlogs](https://github.com/heiehiehi/XinghuisamaBlogs), consisting of a blog frontend (`XHBlogs/`) and a local management console (`my-blog-manager/`). It supports TipTap rich text + Markdown dual-mode writing, AI polishing and summaries, draft management, and publishing via GitHub push with remote VM auto-build.

Live site: [https://meayu.dpdns.org](https://meayu.dpdns.org) (protected by Cloudflare Access, private for now)

[![English](https://img.shields.io/badge/Language-English-blue.svg)](README_en.md)
[![中文](https://img.shields.io/badge/语言-中文-red.svg)](README.md)

---

## Content Model

Only two content types exist, with fixed names:

| Type | Location | Notes |
|---|---|---|
| Chatter (杂谈) | `XHBlogs/chatters/*.md` | Long-form posts; frontmatter `title / date / tags / mood / cover / description / summary` (plus `private` for private posts); supports drafts in `my-blog-manager/manager_data/drafts/` |
| Moments (说说) | `XHBlogs/moments/*.md` | Short updates; frontmatter `date / location / images`; published directly from a modal with no draft mechanism |

**Single source of truth = the `XHBlogs/` directory**:

- The FastAPI backend (`cms_core/paths.py`, `get_blog_root()`) and the console's Next.js server components (`lib/blog-paths.ts`, `getBlogRoot()` / `getBlogDir()`) read and write the blog directory directly. There is no sync step.
- The blog directory path comes from `blogPath` in `my-blog-manager/data/deploy_config.json` (configured under Settings → 项目仓库设置; gitignored).
- Albums and projects follow the same rule: the source of truth is `XHBlogs/data/albums.ts` and `XHBlogs/data/projects.ts`; the same-named files under `my-blog-manager/data/` only hold type definitions.
- The legacy `post` type, music, comments, friend links, and dual-track sync have been completely removed.

## Features

**Frontend (XHBlogs, Next.js 16 + Tailwind CSS v4)**

- Paper theme: Xuan-paper (`.theme-xuan`) only, light and dark modes; `indigo` / `purple` / `pink` palettes are all remapped to `--accent` (`#28536b` light, `#86b3c9` dark) and text to ink tones; `paper-card` translucent cards sit above the background.
- Home (magazine spread): masthead, featured spread (cover image on the left + lead copy on the right), secondary articles in columns, and recent moments/about strip; empty sections collapse automatically.
- Chatter detail: reading time & word count, table of contents, code copy button, prev/next navigation, clickable tag badges, AI summary card (no comments).
- Page transitions: View Transitions (graceful fallback on unsupported browsers).
- Pages: tags (`/tags`, `/tags/[tag]`), timeline (`/timeline`), chatters (`/chatter`, `/chatter/[slug]`), moments (`/moments`), photo wall (`/photowall`, lightbox), projects (`/projects`), about (`/about`).
- Infrastructure: RSS (`/feed.xml`), sitemap, robots, OpenGraph metadata; footer copyright year range derived from `buildDate` plus optional `icpConfig`.

**Console (my-blog-manager, Next.js + FastAPI)**

- Top navigation: `写杂谈 / 草稿箱 / 杂谈 / 说说 / 时间线 / 照片墙 / 项目 / 关于 / 设置` (`/` redirects to `/editor`).
- Editor: TipTap 3 rich text + Markdown source mode, Markdown paste-to-rich-text conversion, image upload & picbed tools, `type=about` for editing the about page.
- Drafts & publishing: drafts for chatters only; moments publish directly from a modal. The "保存到博客" action writes queued changes to local `XHBlogs/` files, separate from remote publishing.
- AI: polishing in the editor and moments composer (`POST /api/polish`, preview-then-apply/discard, never overwrites directly); each chatter publish generates an <=80-character Chinese summary into frontmatter `summary` (skipped on missing config or API failure without blocking publishing).
- Settings (5 tabs):
  - Profile (`ProfileSection`): site title, nav segments, favicon URL, avatar, author & bio, social links, ICP info (queue mode).
  - Background (`BackgroundSection`): slideshow toggle (immediate API call) and background image list (queue mode).
  - Gallery (`GallerySection`): Cloudflare R2 settings, save, and connection test (`/api/r2/*`, immediate, not via queue).
  - Model (`ModelSection`): OpenAI-compatible / Gemini-native protocol, base URL, model ID, API key, dual polish prompts, and test (`/api/model/*`, immediate).
  - Repository (`RepoSection`): local `blogPath` only (`/api/deploy/check-path` and `/api/deploy/config`).

## Quick Start

Requirements: Node.js **>= 20.9.0** (required by Next.js 16.2), npm, Python 3.10+ (Pillow is optional for image compression and falls back to uncompressed uploads), Git.

1. **Install dependencies** (first run or after pulling):
   ```bash
   cd XHBlogs && npm install
   cd ../my-blog-manager && npm install
   ```
2. **Blog frontend**: run `XHBlogs/启动博客前端.bat` (`npm run dev` → http://localhost:3000).
3. **Console**: run `my-blog-manager/启动管理端.bat` (`python launcher.py`; frontend and FastAPI ports are generated in pairs and written, with the local token, to `public/backend_config.json`). The console UI opened via the launcher automatically attaches `X-Local-Token`; when running the backend directly without `BLOG_LOCAL_TOKEN`, token checks are disabled.

> Notes:
> - After editing `my-blog-manager/cms_core/*.py`, restart the entire launcher (uvicorn has no hot reload, and frontend/backend ports are paired).
> - Next 16 allows only one dev server per directory.

## Deployment & Publishing

Two GitHub remotes with separate responsibilities:

| Remote | Repository | Role |
|---|---|---|
| `origin` | `meayu-lomie/XinghuisamaBlogs` | **Source & daily development repo**. Local `main` tracks `origin/main`. All code and doc changes are committed and pushed here. |
| `meayu-blog` | `shirakawaaya/meayu-blog` | **Deployment repo**. A remote VM polls its `main` branch and auto-builds the site. |

Workflow:

1. **Code changes**: commit and push to `origin` (`meayu-lomie/XinghuisamaBlogs`). The console's "推送到 GitHub" button does **not** push code changes to the deployment repo; push non-`XHBlogs/` changes to `meayu-blog` manually if needed.
2. **Content publishing** (chatters, moments, albums, projects, site config):
   - Click "保存到博客" in the console to write changes into local `XHBlogs/`.
   - Click "推送到 GitHub" (`POST /api/git/publish`, `my-blog-manager/cms_core/api/git_publish.py`): it builds a new commit on top of remote `meayu-blog/main` using a temporary Git index and plumbing commands, replacing **only the `XHBlogs/` subtree** (without touching local branches or the staging area) and pushes it to `meayu-blog/main` over HTTP/1.1 through proxy `127.0.0.1:7890`.
   - The remote VM polls `meayu-blog/main` and rebuilds automatically.
3. **Domain & icon**: set `siteUrl` in both `siteConfig.ts` files (currently `https://meayu.dpdns.org`). The site icon uses `faviconUrl` first, falling back to local `/favicon.ico` and `/favicon.png`.

## Configuration Notes

- **Site config**: `siteConfig.ts` exists in both projects. Adding a root field requires four synchronized places: both `siteConfig.ts` files, `VALID_ROOT_KEYS` in `cms_core/api/config.py`, and the settings `formData` initialization. See [AGENTS.md](AGENTS.md).
- **Security**: model API keys live only in `my-blog-manager/data/model_config.json`; R2 keys live only in `my-blog-manager/data/r2_config.json` (both gitignored and masked in responses, never written to `siteConfig.ts`). Backend APIs verify `X-Local-Token` and reject non-local `Origin` headers.
- **Images**: new uploads go to Cloudflare R2 when enabled in Gallery settings, otherwise fall back to local `XHBlogs/public/images/` (`GET /api/picbed/storage` is authoritative). Non-animated images are compressed before upload (max edge 2000px, JPEG quality 85; transparent PNGs stay PNG; GIFs are untouched). No jsDelivr or third-party CDNs other than R2.

## Key Differences from Upstream

- **Removed**: `post` type, Journal dual-layout theme, giscus comments, site running-days counter, music player, AI cat assistant, decorative effect components, friend links, toolbox, level system, dual-track sync, Lsky picbed, Vercel / Deploy Key deployment helper
- **Added & reworked**: Xuan-paper theme with navy accent, preview-first AI polishing and publish summaries, tag pages, RSS / sitemap / OpenGraph, View Transitions, background slideshow, Markdown sanitization and local-token auth, Cloudflare R2 uploads, direct-write architecture, and separation of local write ("保存到博客") from remote publish ("推送到 GitHub")

## License

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC%20BY--NC%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc/4.0/)

> Licensed under the upstream [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Free to study, share and modify (attribution required when republishing); **commercial use is strictly prohibited**.
>
> Upstream project: [heiehiehi/XinghuisamaBlogs](https://github.com/heiehiehi/XinghuisamaBlogs) — thanks to the original author for the great work.
