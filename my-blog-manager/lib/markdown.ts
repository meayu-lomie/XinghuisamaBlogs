import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeHighlight from 'rehype-highlight';
import rehypeStringify from 'rehype-stringify';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import rehypeKatex from 'rehype-katex';
import { sanitizeSchema } from './sanitize-schema';
import { rehypeFigcaption } from './rehype-figcaption';
import { rehypeSlug, type TocEntry } from './rehype-slug';

export type RenderResult = { html: string; toc: TocEntry[] };

/** 清洗编辑器/转换带来的多余空行与残缺标记，但不触碰代码块内容 */
export function cleanMarkdownForRender(rawContent: string): string {
  let content = (rawContent || '').replace(/\r\n/g, '\n');
  content = content.replace(/[\u200B-\u200D\uFEFF]/g, '');
  content = content.replace(/^[ \t]+$/gm, '');
  content = content.replace(/^(\s*\d+)\.([^ \n])/gm, '$1. $2');

  const blocks = content.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
  return blocks.map((block, index) => {
    if (index % 2 === 1) {
      if (/^```[ \t]*(\n|$)/.test(block)) return block.replace(/^```[ \t]*/, '```cpp');
      return block;
    }
    return block.replace(/\n{3,}/g, (m) => '\n\n' + '<br>'.repeat(m.length - 2) + '\n\n');
  }).join('');
}

/** 全站唯一 Markdown 渲染管线：详情页与编辑器预览共用同一套插件与顺序 */
export async function renderMarkdownHtml(rawContent: string, withToc = true): Promise<RenderResult> {
  const content = cleanMarkdownForRender(rawContent);
  const pipeline = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeHighlight, {
      detect: true,
      ignoreMissing: true,
      subset: ['cpp', 'c', 'python', 'java', 'javascript', 'typescript', 'go', 'rust', 'bash', 'json', 'html', 'css', 'sql', 'xml'],
    })
    .use(rehypeKatex)
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeFigcaption);

  if (withToc) pipeline.use(rehypeSlug);
  const processed = await pipeline.use(rehypeStringify, { allowDangerousHtml: true }).process(content);
  const toc: TocEntry[] = withToc && Array.isArray(processed.data.toc) ? (processed.data.toc as TocEntry[]) : [];
  return { html: processed.toString(), toc };
}
