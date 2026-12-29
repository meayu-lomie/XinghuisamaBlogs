import type { Root, Element, ElementContent } from 'hast';
import type { VFile } from 'vfile';

export type TocEntry = { level: number; text: string; id: string };

/**
 * 在服务端为正文 h1–h3 生成稳定且去重的锚点 ID，并把目录写进 file.data.toc。
 *
 * 放在 rehypeSanitize 之后执行：避开 sanitize 默认的 user-content- 前缀改写；
 * 保证首屏 HTML 自带 id（直接带 #hash 打开链接即可定位，无需客户端补 id）。
 */
export function rehypeSlug() {
  return (tree: Root, file: VFile) => {
    const used = new Map<string, number>();
    const toc: TocEntry[] = [];

    const visit = (node: Root | Element) => {
      for (const child of node.children as ElementContent[]) {
        if (child.type !== 'element') continue;
        if (child.tagName === 'h1' || child.tagName === 'h2' || child.tagName === 'h3') {
          const plain = extractText(child).trim();
          const cleaned = plain
            .replace(/[^\u4e00-\u9fa5a-zA-Z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .toLowerCase();
          const base = cleaned ? `sec-${cleaned.slice(0, 48)}` : 'sec';
          const count = (used.get(base) ?? 0) + 1;
          used.set(base, count);
          const id = count > 1 ? `${base}-${count}` : base;
          child.properties = { ...(child.properties || {}), id };
          toc.push({ level: Number(child.tagName.slice(1)), text: plain, id });
        } else {
          visit(child);
        }
      }
    };

    visit(tree);
    file.data.toc = toc;
  };
}

function extractText(node: Element): string {
  let out = '';
  for (const child of node.children) {
    if (child.type === 'text') out += child.value;
    else if (child.type === 'element') out += extractText(child);
  }
  return out;
}
