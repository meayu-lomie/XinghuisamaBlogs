"""管理端「推送到 GitHub」：把本地 XHBlogs/ 当前内容发布到部署仓库。

设计要点：
1. 不污染本地分支与暂存区：全程用临时 GIT_INDEX_FILE 和 plumbing 命令构造提交。
2. 只把 XHBlogs/ 内容更新到部署仓：以远端 meayu-blog/main 最新提交为父提交，其余目录保持部署仓原样。
3. 私密内容不外发（由 siteConfig.excludePrivateFromPublish 控制，默认 True）：
   写入临时索引后扫描 chatters/*.md 与 moments/*.md，凡 frontmatter 含 private: true 的一律从索引中移除。
   这样即便某篇公开文章后来改成私密（或部署仓本身是公开仓库），下一次发布也会把它从部署仓树中删掉。
"""
import os
import re
import shutil
import subprocess
import tempfile
from datetime import datetime

import yaml
from fastapi import APIRouter

from cms_core.paths import get_blog_root, BLOG_NOT_CONFIGURED_MSG

router = APIRouter()

_GIT = ["git", "-c", "http.version=HTTP/1.1", "-c", "http.proxy=http://127.0.0.1:7890"]
_REMOTE = "meayu-blog"
_BRANCH = "main"


def _run(args, cwd, env=None, timeout=120):
    """执行 git 子进程，返回 (returncode, 合并输出)。输出只截取尾部，避免刷屏。"""
    merged_env = None
    if env is not None:
        merged_env = os.environ.copy()
        merged_env.update(env)
    try:
        p = subprocess.run(
            _GIT + args, cwd=cwd, env=merged_env, capture_output=True, text=True,
            timeout=timeout, encoding="utf-8", errors="replace",
        )
        out = ((p.stdout or "") + "\n" + (p.stderr or "")).strip()
        return p.returncode, out[-1500:]
    except subprocess.TimeoutExpired:
        return 124, "git 命令超时"
    except FileNotFoundError:
        return 127, "未找到 git 可执行文件，请确认 git 已安装并加入 PATH"
    except Exception as e:
        return 1, str(e)


def _is_private_md(filepath: str) -> bool:
    """判断是否标记为私密。兼容 UTF-8 / GB18030；解析异常时抛错阻断发布，绝不误当公开外发。"""
    try:
        raw_bytes = open(filepath, "rb").read(8192)
    except OSError as e:
        raise RuntimeError(f"无法读取文件 {filepath}：{e}") from e
    try:
        raw = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        try:
            raw = raw_bytes.decode("gb18030")
        except UnicodeDecodeError as e:
            raise RuntimeError(f"无法解码文件编码（非 UTF-8/GBK）：{filepath}") from e
    if not raw.lstrip().startswith("---"):
        return False
    parts = raw.split("---", 2)
    if len(parts) < 3:
        return False
    try:
        fm = yaml.safe_load(parts[1]) or {}
    except Exception as e:
        raise RuntimeError(f"frontmatter YAML 解析失败（为防止泄露已阻止本次发布）：{filepath}") from e
    return bool(isinstance(fm, dict) and fm.get("private"))


def _read_site_config_exclude_flag(repo_root: str, subdir: str) -> bool:
    """读取仓库内 XHBlogs/siteConfig.ts 的 excludePrivateFromPublish，默认 True。"""
    cfg_path = os.path.join(repo_root, subdir, "siteConfig.ts")
    try:
        text = open(cfg_path, "r", encoding="utf-8").read()
        m = re.search(r"excludePrivateFromPublish\s*:\s*(true|false)", text)
        if m:
            return m.group(1) == "true"
    except Exception:
        pass
    return True


@router.post("/publish")
async def git_publish():
    blog_root = get_blog_root()
    if not blog_root:
        return {"success": False, "message": BLOG_NOT_CONFIGURED_MSG}

    blog_root = os.path.abspath(blog_root)
    repo_root = os.path.dirname(blog_root)
    subdir = os.path.relpath(blog_root, repo_root).replace(os.sep, "/")
    if subdir.startswith("..") or subdir == ".":
        return {"success": False, "message": f"博客目录 {blog_root} 不在仓库根目录之下，无法定位子目录"}

    rc, out = _run(["rev-parse", "--show-toplevel"], repo_root, timeout=20)
    if rc != 0:
        return {"success": False, "message": f"博客目录的上一级不是 git 仓库：{out}"}

    # 1) 拉取部署仓最新 main，以它为父提交基准
    rc, out = _run(["fetch", _REMOTE, _BRANCH], repo_root, timeout=120)
    if rc != 0:
        return {"success": False, "message": f"同步部署仓 {_REMOTE}/{_BRANCH} 失败（未做任何本地提交）：{out}"}

    rc, base_out = _run(["rev-parse", "FETCH_HEAD"], repo_root, timeout=20)
    base_sha = base_out.strip().splitlines()[-1].strip() if base_out else ""
    if rc != 0 or not base_sha:
        return {"success": False, "message": "无法解析部署仓最新提交"}

    # 2) 使用临时索引构造新树：部署仓原树 + 当前本地工作区的 XHBlogs/ 子树（可选剔除私密文章）
    exclude_private = _read_site_config_exclude_flag(repo_root, subdir)
    removed_private_count = 0

    # 先做 fail-safe 预检：启用私密过滤时，任何文件解析失败都直接终止本次发布，不碰 Git 仓库
    if exclude_private:
        for content_sub in ("chatters", "moments"):
            local_dir = os.path.join(blog_root, content_sub)
            if not os.path.isdir(local_dir):
                continue
            for fn in os.listdir(local_dir):
                if fn.endswith(".md"):
                    try:
                        _is_private_md(os.path.join(local_dir, fn))
                    except RuntimeError as e:
                        return {"success": False, "message": str(e)}

    tmp_dir = tempfile.mkdtemp(prefix="git-publish-")
    tmp_index = os.path.join(tmp_dir, "index")
    try:
        env = {"GIT_INDEX_FILE": tmp_index}
        rc, out = _run(["read-tree", base_sha], repo_root, env=env, timeout=60)
        if rc != 0:
            return {"success": False, "message": f"读取部署仓目录树失败：{out}"}

        # -A 纳入 XHBlogs 内的新增、修改与删除（自动遵守 .gitignore）
        rc, out = _run(["add", "-A", "--", subdir], repo_root, env=env, timeout=60)
        if rc != 0:
            return {"success": False, "message": f"暂存 {subdir} 改动失败：{out}"}

        if exclude_private:
            private_relpaths = []
            for content_sub in ("chatters", "moments"):
                local_dir = os.path.join(blog_root, content_sub)
                if not os.path.isdir(local_dir):
                    continue
                for fn in os.listdir(local_dir):
                    if not fn.endswith(".md"):
                        continue
                    full_p = os.path.join(local_dir, fn)
                    if _is_private_md(full_p):
                        private_relpaths.append(f"{subdir}/{content_sub}/{fn}")

            # 同时也要清掉部署仓上一次已存在、但本地已被改成私密或删除的文件（read-tree 基线带来的旧条目）
            rc, ls_out = _run(["ls-files", "--", f"{subdir}/chatters", f"{subdir}/moments"], repo_root, env=env, timeout=30)
            if rc == 0 and ls_out:
                for entry in ls_out.splitlines():
                    rel = entry.strip()
                    if not rel.endswith(".md"):
                        continue
                    # 本地该相对路径已不存在（如重命名/删除）或已被标记为私密，一律确保不在索引中
                    local_full = os.path.join(repo_root, rel.replace("/", os.sep))
                    if not os.path.exists(local_full) or _is_private_md(local_full):
                        if rel not in private_relpaths:
                            private_relpaths.append(rel)

            to_rm = []
            for rel in private_relpaths:
                # 只有索引中确实存在才统计为移除
                rc, _ = _run(["ls-files", "--error-unmatch", "--", rel], repo_root, env=env, timeout=15)
                if rc == 0:
                    to_rm.append(rel)
            if to_rm:
                rc, out = _run(["rm", "--cached", "-q", "--ignore-unmatch", "--"] + to_rm, repo_root, env=env, timeout=30)
                if rc != 0:
                    return {"success": False, "message": f"从部署索引剔除私密文件失败：{out}"}
                removed_private_count = len(to_rm)

        rc, tree_out = _run(["write-tree"], repo_root, env=env, timeout=30)
        tree_sha = tree_out.strip().splitlines()[-1].strip() if tree_out else ""
        if rc != 0 or not tree_sha:
            return {"success": False, "message": f"生成部署目录树失败：{tree_out}"}

        rc, base_tree_out = _run(["rev-parse", f"{base_sha}^{{tree}}"], repo_root, timeout=20)
        base_tree = base_tree_out.strip() if rc == 0 and base_tree_out else ""
        if base_tree and base_tree == tree_sha:
            return {"success": False, "message": "部署仓已是最新内容（私密文章不外发已生效），没有需要推送的改动"}
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    # 3) 生成只挂在部署仓历史下的新提交（不改动本地任何分支）
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M")
    extra_note = f"（未外发 {removed_private_count} 篇私密内容）" if removed_private_count > 0 else ""
    message = f"blog: 发布管理端内容改动（{stamp}）"
    rc, out = _run(["commit-tree", tree_sha, "-p", base_sha, "-m", message], repo_root, timeout=30)
    commit_sha = out.strip().splitlines()[-1].strip() if out else ""
    if rc != 0 or not commit_sha:
        return {"success": False, "message": f"生成部署提交失败：{out}"}

    # 4) 仅推送该提交到部署仓 main
    rc, out = _run(["push", _REMOTE, f"{commit_sha}:refs/heads/{_BRANCH}"], repo_root, timeout=180)
    if rc != 0:
        return {
            "success": False,
            "message": f"已生成部署提交但未推送成功（未修改本地分支，可安全重试）：{out}",
            "committed": False,
        }

    return {
        "success": True,
        "message": f"已发布 {subdir} 到部署仓{extra_note}并等待自动构建（本地分支未改动）：{message}",
        "output": out,
    }
