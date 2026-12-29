import os
import json
import time
import yaml
from fastapi import APIRouter, Request, Body
from typing import Any, Dict
from datetime import datetime
import re
import markdown  # 确保你已经安装了 markdown 库 (pip install markdown)
from markdownify import markdownify as md

router = APIRouter()

# 内容读写统一走博客前端目录（见 cms_core/paths.py），不再有"同步"环节
from cms_core.paths import get_blog_root, blog_path_or_none, MANAGER_ROOT, safe_id
from cms_core.api.model_config import _load_config, _openai_chat, _gemini_chat


def _strip_markdown_text(md_text: str) -> str:
    text = re.sub(r"```[\s\S]*?```|~~~[\s\S]*?~~~", " ", md_text or "")
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"^[#>\-*\s]+", "", text, flags=re.M)
    text = re.sub(r"(\*\*|__|~~|`)", "", text)
    return re.sub(r"\s+", " ", text).strip()


def _parse_ai_json(raw: str) -> dict:
    """从模型回复中稳健提取 JSON 对象（兼容 ```json 代码块或前后带解释文字）。"""
    s = (raw or "").strip()
    s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.I)
    s = re.sub(r"\s*```$", "", s)
    start = s.find("{")
    end = s.rfind("}")
    if start == -1 or end <= start:
        return {}
    try:
        obj = json.loads(s[start:end + 1])
        return obj if isinstance(obj, dict) else {}
    except Exception:
        return {}


def _generate_ai_meta(md_text: str, need_summary: bool, need_tags: bool,
                      current_tags: list | None = None, history_tags: list | None = None) -> dict:
    """一次模型调用同时产出摘要与标签（只生成需要的部分），返回 {summary, tags}。

    模型未配置或调用失败时返回空结果，绝不抛错阻断发布主流程。
    """
    result = {"summary": "", "tags": [], "error": ""}
    if not need_summary and not need_tags:
        return result
    try:
        cfg = _load_config()
        if not cfg.get("apiKey") or not cfg.get("modelId"):
            result["error"] = "模型未配置：请到【设置 → 模型设置】填写请求 URL、模型 ID 和 API Key"
            print("[drafts] AI 元数据跳过：模型未配置")
            return result

        excerpt = (md_text or "")[:4000]
        hints = []
        if need_summary:
            hints.append('"summary": "不超过 80 字的中文摘要，只概括核心内容，不加引号与前缀"')
        if need_tags:
            hints.append('"tags": ["3 到 5 个简短中文或通用技术标签，每个 2 到 8 字，不要带 # 号"]')
        history_hint = ""
        if need_tags and history_tags:
            sample = list(dict.fromkeys(str(t) for t in history_tags if t))[:40]
            if sample:
                history_hint = "\n历史标签（优先复用已有标签以保持一致性）：" + "、".join(sample)

        prompt = (
            "请阅读下面的博客正文，只输出一个严格的 JSON 对象（不要用 Markdown 代码块包裹，不要任何解释文字），包含以下键：\n"
            + "{\n  " + ",\n  ".join(hints) + "\n}\n"
            + (history_hint + "\n" if history_hint else "")
            + "\n正文：\n" + excerpt
        )
        if cfg.get("protocol") == "gemini":
            raw_reply = _gemini_chat(cfg, prompt, timeout=45)
        else:
            raw_reply = _openai_chat(cfg, prompt, timeout=45, max_tokens=400)

        parsed = _parse_ai_json(raw_reply)
        if need_summary and isinstance(parsed.get("summary"), str):
            s = parsed["summary"].strip().strip('"').strip("'").replace("\n", " ")
            if s:
                result["summary"] = s[:120]
        if need_tags and isinstance(parsed.get("tags"), list):
            clean_tags = []
            for t in parsed["tags"]:
                tag = re.sub(r"^[#\s]+|[#\s]+$", "", str(t)).strip()
                if tag and 1 <= len(tag) <= 20 and tag not in clean_tags:
                    clean_tags.append(tag)
            result["tags"] = clean_tags[:6]
        print(f"[drafts] AI 元数据生成完成：summary={len(result['summary'])}字, tags={result['tags']}")
        return result
    except Exception as e:
        err_detail = str(e)
        # 读取 HTTPError 响应体中的 message 字段（如分组无权限等具体原因），便于用户一眼定位
        try:
            if hasattr(e, 'read'):
                body_txt = e.read().decode('utf-8', errors='replace')
                import json as _json
                obj = _json.loads(body_txt)
                msg = obj.get('message') or obj.get('error', {}).get('message') if isinstance(obj, dict) else None
                if not msg and isinstance(obj.get('error'), dict):
                    msg = obj['error'].get('message')
                if msg:
                    err_detail = f"{err_detail}（{str(msg)[:160]}）"
        except Exception:
            pass
        result["error"] = f"模型请求失败：{err_detail}"
        print(f"[drafts] AI 元数据生成失败（发布走本地摘要兜底）: {err_detail}")
        return result


def _get_history_tags(base_dir: str) -> list:
    """扫描 chatters 目录收集已有标签名，供 AI 建议标签时优先复用。"""
    tags = set()
    cdir = os.path.join(base_dir, "chatters")
    if not os.path.isdir(cdir):
        return []
    for fn in os.listdir(cdir):
        if not fn.endswith(".md"):
            continue
        try:
            raw = open(os.path.join(cdir, fn), "r", encoding="utf-8").read()
            m = re.match(r"^---\s*\n([\s\S]*?)\n---", raw)
            if m:
                fm = yaml.safe_load(m.group(1)) or {}
                for t in (fm.get("tags") or []):
                    if t:
                        tags.add(str(t))
        except Exception:
            continue
    return sorted(tags)


def _read_existing_frontmatter(filepath: str) -> dict:
    if not os.path.exists(filepath):
        return {}
    try:
        raw = open(filepath, "r", encoding="utf-8").read()
        if raw.lstrip().startswith("---"):
            parts = raw.split("---", 2)
            if len(parts) >= 3:
                return yaml.safe_load(parts[1]) or {}
    except Exception:
        pass
    return {}


@router.post("/ai-meta")
async def generate_ai_meta_endpoint(payload: Dict[str, Any] = Body(...)):
    """编辑器手动触发「AI 生成摘要 / 标签」：返回预览结果，不直接落盘。"""
    md_text = str(payload.get("markdown") or payload.get("html") or "")
    # 若是 HTML（富文本模式），先剥标签供模型阅读
    if "<" in md_text and ">" in md_text:
        md_text = re.sub(r"<pre[^>]*>([\s\S]*?)</pre>", " ", md_text)
        md_text = md(md_text, heading_style="ATX")
    if len(_strip_markdown_text(md_text)) < 20:
        return {"success": False, "message": "正文太短（不足 20 字），没法提炼有效摘要或标签"}

    need_summary = bool(payload.get("needSummary", True))
    need_tags = bool(payload.get("needTags", True))
    current_tags = payload.get("existingTags") if isinstance(payload.get("existingTags"), list) else []
    base_dir = get_blog_root() or ""
    history = _get_history_tags(base_dir) if base_dir else []
    out = _generate_ai_meta(md_text, need_summary, need_tags, current_tags, history)
    if (need_summary and not out["summary"]) or (need_tags and not out["tags"]):
        return {"success": False, "message": out.get("error") or "AI 未返回有效摘要/标签，请检查【设置 → 模型设置】的模型配置"}
    return {"success": True, "summary": out["summary"], "tags": out["tags"]}


def get_manager_drafts_dir() -> str:
    # 草稿仍留在后端自己的 manager_data 下（草稿属于"未发布"状态，不该进博客仓库）
    drafts_dir = os.path.join(MANAGER_ROOT, "manager_data", "drafts")
    if not os.path.exists(drafts_dir):
        os.makedirs(drafts_dir)
    return drafts_dir


@router.post("/save")
async def save_draft(request: Request):
    try:
        payload = await request.json()
    except Exception:
        return {"success": False, "message": "后端无法解析传来的 JSON 数据"}

    drafts_dir = get_manager_drafts_dir()
    # id 来自请求体，会被拼成文件名，先净化防止 ../ 穿越
    raw_id = payload.get("id")
    draft_id = safe_id(raw_id) if raw_id and raw_id != 'new' else ""

    if not draft_id:
        draft_id = f"draft_{int(time.time() * 1000)}"
    elif payload.get("type") == "about":
        draft_id = "about"

    summary_val = payload.get("summary")
    if summary_val is None:
        summary_val = payload.get("description", "")

    draft_data = {
        "id": draft_id,
        "type": payload.get("type", "chatter"),
        "title": payload.get("title", ""),
        "summary": summary_val or "",
        "description": summary_val or "",
        "series": str(payload.get("series") or "").strip(),
        "content": payload.get("content", ""),
        "cover": payload.get("cover", ""),
        "tags": payload.get("tags", []),
        "mood": payload.get("mood", ""),
        "date": payload.get("date", ""),
        "isPrivate": bool(payload.get("isPrivate", payload.get("private", False))),
        "lastModified": int(time.time() * 1000)
    }

    file_path = os.path.join(drafts_dir, f"{draft_id}.json")
    try:
        with open(file_path, "w", encoding="utf-8") as f:
            json.dump(draft_data, f, ensure_ascii=False, indent=2)
        return {"success": True, "message": "草稿已保存", "id": draft_id}
    except Exception as e:
        return {"success": False, "message": f"草稿保存失败: {str(e)}"}


@router.post("/list")
async def list_drafts(request: Request):
    drafts_dir = get_manager_drafts_dir()
    drafts = []
    if not os.path.exists(drafts_dir):
        return {"success": True, "drafts": []}

    for filename in os.listdir(drafts_dir):
        if filename.endswith(".json"):
            file_path = os.path.join(drafts_dir, filename)
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    content = data.get("content", "")
                    data["contentPreview"] = content[:100] if content else ""
                    if "content" in data:
                        del data["content"]
                    drafts.append(data)
            except Exception:
                continue
    drafts.sort(key=lambda x: x.get("lastModified", 0), reverse=True)
    return {"success": True, "drafts": drafts}


@router.post("/get")
async def get_draft(request: Request):
    try:
        payload = await request.json()
    except Exception:
        return {"success": False, "message": "JSON 解析失败"}

    # id 会被拼成文件名，先净化防止 ../ 穿越
    raw_id = safe_id(payload.get("id", "").replace(".md", ""))
    doc_type = payload.get("type", "chatter")
    base_dir = get_blog_root()
    if not base_dir:
        return {"success": False, "message": "还没设置博客目录，请到【设置 → 项目仓库设置】里填一下"}

    drafts_dir = get_manager_drafts_dir()
    # 1. 优先从草稿箱读取 JSON
    file_path = os.path.join(drafts_dir, f"{raw_id}.json")
    if os.path.exists(file_path):
        with open(file_path, "r", encoding="utf-8") as f:
            d = json.load(f)
            d["isPrivate"] = bool(d.get("isPrivate", d.get("private", False)))
            d["summary"] = d.get("summary") or d.get("description", "")
            d["series"] = d.get("series", "")
            return {"success": True, "draft": d}

    # 2. 如果没有草稿，从物理 MD 文件读取并解析
    target_md = None
    if raw_id == "about" or doc_type == "about":
        target_md = os.path.join(base_dir, "app", "about", "about.md")
    else:
        target_md = os.path.join(base_dir, "chatters", f"{raw_id}.md")

    if target_md and os.path.exists(target_md):
        try:
            with open(target_md, "r", encoding="utf-8") as f:
                raw_content = f.read()

            title, cover, description, mood, date, summary, series = "", "", "", "", "", "", ""
            tags = []
            md_body = raw_content
            fm = {}

            # 拆解 YAML Front Matter
            if raw_content.strip().startswith("---"):
                parts = raw_content.split("---", 2)
                if len(parts) >= 3:
                    try:
                        fm = yaml.safe_load(parts[1]) or {}
                        title = fm.get("title", "") or ""
                        cover = fm.get("cover", "") or ""
                        description = fm.get("description", "") or ""
                        summary = fm.get("summary", "") or description
                        series = str(fm.get("series", "") or "")
                        mood = fm.get("mood", "") or ""
                        date = str(fm.get("date", "") or "")
                        tags = fm.get("tags", []) or []
                        if not isinstance(tags, list):
                            tags = [tags] if tags else []
                        md_body = parts[2].strip()
                    except Exception:
                        pass

            # 将 Markdown 转换为编辑器认识的 HTML
            html_content = markdown.markdown(md_body, extensions=['fenced_code', 'tables', 'nl2br'])

            draft_data = {
                "id": raw_id,
                "type": doc_type,
                "title": title or ("关于我" if doc_type == "about" else ""),
                "content": html_content,
                "tags": tags,
                "cover": cover,
                "summary": summary,
                "description": description or summary,
                "series": series,
                "mood": mood,
                "date": date,
                "isPrivate": bool(fm.get("private", False)) if fm else False
            }
            return {"success": True, "draft": draft_data}
        except Exception as e:
            return {"success": False, "message": f"解析物理文件失败: {str(e)}"}

    return {"success": False, "message": "未找到相关文件"}


@router.post("/delete")
async def delete_draft(request: Request):
    try:
        payload = await request.json()
    except Exception:
        return {"success": False, "message": "JSON 解析失败"}

    # id 会被拼成文件名，先净化防止 ../ 穿越
    raw_id = safe_id(payload.get("id", "").replace(".md", "").replace(".json", ""))
    base_dir = get_blog_root()
    if not base_dir:
        return {"success": False, "message": "还没设置博客目录，请到【设置 → 项目仓库设置】里填一下"}
    drafts_dir = get_manager_drafts_dir()

    possible_paths = [
        os.path.join(drafts_dir, f"{raw_id}.json"),
        os.path.join(base_dir, "chatters", f"{raw_id}.md")
    ]

    deleted_count = 0
    for p in possible_paths:
        if os.path.exists(p):
            try:
                os.remove(p)
                deleted_count += 1
            except Exception:
                continue

    if deleted_count > 0:
        return {"success": True, "message": "已删除"}
    return {"success": False, "message": "未找到相关文件"}


@router.post("/sync_local")
async def sync_local_operations(request: Request):
    payload = await request.json()
    operations = payload.get("operations", [])
    base_dir = get_blog_root()
    if not base_dir:
        return {"success": False, "message": "还没设置博客目录，请到【设置 → 项目仓库设置】里填一下"}
    drafts_dir = get_manager_drafts_dir()
    results = []
    history_tags = _get_history_tags(base_dir)

    for op in operations:
        if op.get("type") == "publish_article":
            data = op.get("value", {})
            doc_type = data.get("type", "chatter")
            # 净化后的 id 同时用于文件名与草稿清理，保证两者指向同一份草稿
            doc_id = safe_id(data.get("id", ""))

            final_id = doc_id
            if not final_id or final_id == 'new':
                final_id = f"{doc_type}_{int(time.time())}"

            # 编辑 Markdown 源码模式直接交 md 原文（contentFormat=markdown）；
            # 富文本模式走 markdownify 转换，保留 img 与 br
            if data.get("contentFormat") == "markdown":
                md_content = str(data.get("content", "")).replace("\r\n", "\n").rstrip() + "\n"
            else:
                raw_html = data.get("content", "")
                raw_html = re.sub(r'<p>&#12288;<\/p>', '<br><br>', raw_html)
                raw_html = re.sub(r'<p><\/p>', '<br><br>', raw_html)
                md_content = md(raw_html, heading_style="ATX", keep=['img', 'br'])
                md_content = re.sub(r'<br\s*\/?>', '\n\n', md_content)

            # 处理日期：长度 <= 10 时补当前时分秒；日期存储本地墙钟时间，不混用 UTC
            input_date = str(data.get("date", "")).strip()
            if input_date:
                if len(input_date) <= 10:
                    current_time = datetime.now().strftime("%H:%M:%S")
                    final_date = f"{input_date} {current_time}"
                else:
                    final_date = input_date
            else:
                final_date = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            is_about = doc_type == "about"
            target_check = (os.path.join(base_dir, "app", "about", "about.md") if is_about
                            else os.path.join(base_dir, "chatters", f"{final_id}.md"))
            existing_fm = _read_existing_frontmatter(target_check)

            # 摘要统一字段 summary（同时写入兼容字段 description，值一致），保留已有系列/私密字段
            user_summary = str(data.get("summary") or data.get("description") or "").strip()
            existing_summary = str(existing_fm.get("summary") or existing_fm.get("description") or "").strip()
            summary = user_summary

            tags = data.get("tags") if isinstance(data.get("tags"), list) else []
            series_val = str(data.get("series") or "").strip()

            # 仅在未显式手填新摘要时按需生成：原来无摘要、或正文长度较上次变化超过 20%（且摘要未被手改）
            need_summary = False
            need_tags = (not is_about and len(tags) == 0)

            if not is_about:
                new_plain = _strip_markdown_text(md_content)
                new_len = len(new_plain)
                if new_len >= 50:
                    if not summary:
                        need_summary = True
                    elif existing_summary and user_summary == existing_summary and data.get("autoRefreshSummaryOnMajorEdit", True):
                        # 读取旧正文长度用于判断大改
                        try:
                            old_raw = open(target_check, "r", encoding="utf-8").read().split("---", 2)[2]
                            old_len = len(_strip_markdown_text(old_raw))
                            if old_len > 0 and abs(new_len - old_len) / max(old_len, 1) > 0.2:
                                need_summary = True
                        except Exception:
                            pass
            else:
                need_tags = False

            if need_summary or need_tags:
                ai_out = _generate_ai_meta(md_content, need_summary, need_tags, tags, history_tags)
                if need_summary and ai_out.get("summary"):
                    summary = ai_out["summary"]
            if not is_about and not summary:
                # AI 未配置/调用失败时本地兜底：取第一段干净正文前 80 字作为摘要
                summary = _strip_markdown_text(md_content)[:80]
                if need_tags and ai_out.get("tags"):
                    tags = ai_out["tags"]

            fm = {
                "title": data.get("title", ""),
                "date": final_date,
                "tags": tags,
                "mood": data.get("mood", ""),
                "cover": data.get("cover", ""),
                "description": summary or "",
            }
            if summary:
                fm["summary"] = summary
            if series_val:
                fm["series"] = series_val

            if data.get("isPrivate") or data.get("private"):
                fm["private"] = True

            final_text = f"---\n{yaml.dump(fm, allow_unicode=True, sort_keys=False)}---\n\n{md_content}"

            save_path = os.path.join(base_dir, "app", "about", "about.md") if is_about \
                else os.path.join(base_dir, "chatters", f"{final_id}.md")

            os.makedirs(os.path.dirname(save_path), exist_ok=True)
            with open(save_path, "w", encoding="utf-8", newline="\n") as f:
                f.write(final_text)

            draft_path = os.path.join(drafts_dir, f"{doc_id}.json")
            if os.path.exists(draft_path):
                try:
                    os.remove(draft_path)
                except Exception:
                    pass

            extra_msg = ""
            if need_tags and len(tags) > 0:
                extra_msg = "（已自动建议标签：" + "、".join(tags) + "）"
            results.append(f"已发布: {fm['title']}{extra_msg}")

    return {"success": True, "message": "\n".join(results) if results else "没有可执行的发布操作"}


@router.get("/all_tags")
async def get_all_historical_tags():
    """收集历史标签与历史系列，供编辑器做候选补全（只扫公开+私密杂谈，仅管理端本地可见）。"""
    base_dir = get_blog_root()
    if not base_dir:
        return {"success": True, "chatterTags": [], "seriesList": []}

    chatter_tags = set()
    series_list = set()
    cdir = os.path.join(base_dir, "chatters")
    if os.path.exists(cdir):
        for filename in os.listdir(cdir):
            if not filename.endswith(".md"):
                continue
            try:
                raw = open(os.path.join(cdir, filename), "r", encoding="utf-8").read()
                m = re.match(r"^---\s*\n([\s\S]*?)\n---", raw)
                if m:
                    fm = yaml.safe_load(m.group(1)) or {}
                    for t in (fm.get("tags") or []):
                        if t:
                            chatter_tags.add(str(t))
                    s = str(fm.get("series") or "").strip()
                    if s:
                        series_list.add(s)
            except Exception:
                continue

    return {
        "success": True,
        "chatterTags": sorted(chatter_tags),
        "seriesList": sorted(series_list),
    }


@router.get("/published_index")
async def get_published_index():
    """列出全部已落盘杂谈（供编辑器「插入站内引用」选择文章）。"""
    base_dir = get_blog_root()
    items = []
    if base_dir:
        cdir = os.path.join(base_dir, "chatters")
        if os.path.exists(cdir):
            for fn in os.listdir(cdir):
                if not fn.endswith(".md"):
                    continue
                try:
                    raw = open(os.path.join(cdir, fn), "r", encoding="utf-8").read()
                    title, date, series, summary, is_private = fn[:-3], "", "", "", False
                    if raw.lstrip().startswith("---"):
                        parts = raw.split("---", 2)
                        if len(parts) >= 3:
                            fm = yaml.safe_load(parts[1]) or {}
                            title = fm.get("title") or title
                            date = str(fm.get("date") or "")[:10]
                            series = str(fm.get("series") or "")
                            summary = str(fm.get("summary") or fm.get("description") or "")
                            is_private = bool(fm.get("private"))
                    items.append({"slug": fn[:-3], "title": title, "date": date, "series": series, "summary": summary, "private": is_private})
                except Exception:
                    continue
    items.sort(key=lambda x: x["date"], reverse=True)
    return {"success": True, "items": items}
