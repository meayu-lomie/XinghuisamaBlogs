"""同步博客端与管理端共用主题样式块（Token、色板映射、纸片工具类与 .prose 正文排版）。

背景：博客端（XHBlogs）和管理端（my-blog-manager）是两个独立的 Next 项目，
`git_publish.py` 只推 XHBlogs/ 子目录到部署仓，跨项目相对路径 import CSS 在独立部署时会失败。
因此采用「博客端 globals.css 为唯一真源，运行脚本同步到管理端」的机制，保证两端 Token、配色和正文排版一致。

用法（仓库根目录执行）：
  python scripts/sync-theme-css.py          # 同步（幂等）
  python scripts/sync-theme-css.py --check  # 只检查同步块是否一致，不一致返回退出码 1
"""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "XHBlogs" / "app" / "globals.css"
DST = ROOT / "my-blog-manager" / "app" / "globals.css"

HEADER_MARK = "/* [SYNCED-FROM-XHBLOGS:DO-NOT-EDIT-START] 以下共用块由 scripts/sync-theme-css.py 从 XHBlogs/app/globals.css 同步，请勿手改 */"
FOOTER_MARK = "/* [SYNCED-FROM-XHBLOGS:DO-NOT-EDIT-END] */"


def extract_common(src: str) -> str:
    # 块 A：主题变量与色板重映射（2 / 2b / 2b-2 / 2c 节）
    i_vars = src.index("/* ========================================================\n   2. 纸张主题变量层")
    j_vars = src.index("/* ========================================================\n   3. 基础环境")
    block_vars = src[i_vars:j_vars].rstrip() + "\n"

    # 块 B：4-8 节（纸张映射、滚动条、表单、纸片工具类与 .prose 正文排版）
    i_paper = src.index("/* ========================================================\n   4. 纸张化")
    j_paper = src.index("/* ========================================================\n   9. 页面切换入场动画")
    block_paper = src[i_paper:j_paper].rstrip() + "\n"

    return f"{HEADER_MARK}\n{block_vars}\n{block_paper}{FOOTER_MARK}"


def build_from(src: str, mgr: str) -> str:
    """从当前管理端文件构造预期结果：若已有同步块则替换，否则执行首次迁移替换旧 2/4-8 段。"""
    if HEADER_MARK in mgr:
        i = mgr.index(HEADER_MARK)
        j = mgr.index(FOOTER_MARK, i) + len(FOOTER_MARK)
        return mgr[:i] + extract_common(src) + mgr[j:]

    # 首次迁移：移除旧的 2/2b/2b-2/2c 变量段（从主题变量注释起到 3. 基础环境 前）
    v_i = mgr.index("/* ========================================================\n   2. 纸张主题变量层")
    v_j = mgr.index("/* ========================================================\n   3. 基础环境")

    # 在 3. 基础环境 的 @layer base 内保留管理端 --font-serif 并补 --font-reading（与博客端 --font-reading 对齐）
    base_font_block = (
        "@layer base {\n"
        "  :root {\n"
        "    --font-reading: var(--font-serif), \"Noto Serif CJK SC\", \"Source Han Serif SC\", \"Songti SC\", \"SimSun\", \"STSong\", serif;\n"
        "  }\n"
        "}\n\n"
    )
    # 管理端 font-serif 映射由同步块中的博客端 .font-serif 规则统一接管，这里不重复写
    mgr = mgr[:v_i] + base_font_block + mgr[v_j:]

    # 移除管理端旧的 html --font-reading 片段与旧 @layer 外 .font-serif 片段
    mgr = mgr.replace(
        'html {\n  --font-reading: var(--font-serif), "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "SimSun", "STSong", serif;\n}\n',
        "",
    )
    mgr = mgr.replace(".font-serif {\n  font-family: var(--font-reading) !important;\n}\n", "")

    # 替换旧的 4-8 段（从 4. 纸张化 到 9. 页面切换 前）为统一同步块
    p_i = mgr.index("/* ========================================================\n   4. 纸张化")
    p_j = mgr.index("/* ========================================================\n   9. 页面切换入场动画")
    mgr = mgr[:p_i] + extract_common(src) + "\n\n" + mgr[p_j:]

    # 移除管理端旧首字下沉与手写 .preview-article 样式段（让编辑器预览与博客端共用同一份 .prose）
    import re
    mgr = re.sub(
        r"\.article-body \.prose > p:first-child::first-letter,\s*\.article-body\.prose > p:first-child::first-letter\s*\{[^}]*\}\n*",
        "",
        mgr,
    )
    if "编辑器「预览成稿」样式" in mgr:
        idx = mgr.index("/* ============================================================\n   编辑器「预览成稿」样式")
        mgr = mgr[:idx].rstrip() + "\n"

    # 管理端 @layer base 内的 .prose h1..p 规则可能与同步块重复，保留同步块（在 base 层之外，优先级更高）
    return mgr.rstrip() + "\n"


def main() -> int:
    check_only = "--check" in sys.argv
    src_raw = SRC.read_bytes().decode("utf-8").replace("\r\n", "\n")
    mgr_raw = DST.read_bytes().decode("utf-8").replace("\r\n", "\n")

    expected = build_from(src_raw, mgr_raw)
    if check_only:
        ok = (expected == mgr_raw)
        print("theme css sync check:", "OK" if ok else "OUT OF SYNC")
        return 0 if ok else 1

    crlf = b"\r\n" in DST.read_bytes()
    out = (expected.replace("\n", "\r\n") if crlf else expected).encode("utf-8")
    DST.write_bytes(out)
    print(f"synced common theme css -> {DST.relative_to(ROOT)} ({len(out)} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
