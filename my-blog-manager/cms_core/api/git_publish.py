"""管理端「推送到 GitHub」：把本地 XHBlogs/ 当前内容发布到部署仓库。

设计要点（2026-12-29 重做）：
1. 不污染本地 main 分支与暂存区：全程用临时 GIT_INDEX_FILE 和 plumbing 命令
   （read-tree / write-tree / commit-tree）构造提交，本地工作区与 HEAD 完全不动。
2. 只替换部署仓里的 XHBlogs/ 子树：新提交的父提交是远端 meayu-blog/main 的最新提交，
   其他目录保持部署仓原样，既不产生只含 XHBlogs 的游离提交，也不会把本地未推 origin 的
   管理端代码或分叉历史带上部署仓。
3. 推送走 HTTP/1.1 + 本机代理，避免直连 GitHub 报 TLS unexpected eof。
"""
import os
import shutil
import subprocess
import tempfile
from datetime import datetime

from fastapi import APIRouter

from cms_core.paths import get_blog_root, BLOG_NOT_CONFIGURED_MSG

router = APIRouter()

# 直连 GitHub 会因默认 HTTP/2 与本机代理不兼容报 TLS unexpected eof，
# 必须显式降 HTTP/1.1 并走代理。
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

    # 确认仓库根确实是 git 仓库
    rc, out = _run(["rev-parse", "--show-toplevel"], repo_root, timeout=20)
    if rc != 0:
        return {"success": False, "message": f"博客目录的上一级不是 git 仓库：{out}"}

    # 1) 拉取部署仓最新 main，以它为父提交基准，避免推送时非快进或夹带本地分叉历史
    rc, out = _run(["fetch", _REMOTE, _BRANCH], repo_root, timeout=120)
    if rc != 0:
        return {"success": False, "message": f"同步部署仓 {_REMOTE}/{_BRANCH} 失败（未做任何本地提交）：{out}"}

    rc, base_sha = _run(["rev-parse", f"FETCH_HEAD"], repo_root, timeout=20)
    base_sha = base_sha.strip().splitlines()[-1].strip() if base_sha else ""
    if rc != 0 or not base_sha:
        return {"success": False, "message": "无法解析部署仓最新提交"}

    # 2) 使用临时索引构造新树：部署仓原树 + 当前本地工作区的 XHBlogs/ 子树
    tmp_dir = tempfile.mkdtemp(prefix="git-publish-")
    tmp_index = os.path.join(tmp_dir, "index")
    try:
        env = {"GIT_INDEX_FILE": tmp_index}
        rc, out = _run(["read-tree", base_sha], repo_root, env=env, timeout=60)
        if rc != 0:
            return {"success": False, "message": f"读取部署仓目录树失败：{out}"}

        # -A 同时纳入 XHBlogs 内的新增、修改与删除（自动遵守 .gitignore，忽略 .next/node_modules）
        rc, out = _run(["add", "-A", "--", subdir], repo_root, env=env, timeout=60)
        if rc != 0:
            return {"success": False, "message": f"暂存 {subdir} 改动失败：{out}"}

        rc, tree_sha = _run(["write-tree"], repo_root, env=env, timeout=30)
        tree_sha = tree_sha.strip().splitlines()[-1].strip() if tree_sha else ""
        if rc != 0 or not tree_sha:
            return {"success": False, "message": f"生成部署目录树失败：{tree_sha}"}

        # 对比整个仓库根树与 XHBlogs 子树：完全相同则说明没有可发布改动
        rc, base_tree = _run(["rev-parse", f"{base_sha}^{{tree}}"], repo_root, timeout=20)
        base_tree = base_tree.strip() if rc == 0 and base_tree else ""
        if base_tree and base_tree == tree_sha:
            return {"success": False, "message": "部署仓已是最新内容，没有需要推送的改动"}
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    # 3) 生成只挂在部署仓历史下的新提交（不改动本地任何分支）
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M")
    message = f"blog: 发布管理端内容改动（{stamp}）"
    rc, out = _run(["commit-tree", tree_sha, "-p", base_sha, "-m", message], repo_root, timeout=30)
    commit_sha = out.strip().splitlines()[-1].strip() if out else ""
    if rc != 0 or not commit_sha:
        return {"success": False, "message": f"生成部署提交失败：{out}"}

    # 4) 仅推送这个新提交到部署仓 main（<sha>:refs/heads/main 不依赖本地分支指向）
    rc, out = _run(["push", _REMOTE, f"{commit_sha}:refs/heads/{_BRANCH}"], repo_root, timeout=180)
    if rc != 0:
        return {
            "success": False,
            "message": f"已生成部署提交但未推送成功（未修改本地分支，可安全重试）：{out}",
            "committed": False,
        }

    return {
        "success": True,
        "message": f"已发布 {subdir} 到部署仓并等待自动构建（本地分支未改动）：{message}",
        "output": out,
    }
