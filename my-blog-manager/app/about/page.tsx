import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import Link from 'next/link';
import { Suspense } from 'react';

import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeHighlight from 'rehype-highlight';
import rehypeStringify from 'rehype-stringify';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import { sanitizeSchema } from '../../lib/sanitize-schema';
import { rehypeFigcaption } from '../../lib/rehype-figcaption';
import rehypeKatex from 'rehype-katex';

import 'highlight.js/styles/atom-one-dark.css';
import 'katex/dist/katex.min.css';

import AboutClient from '../../components/AboutClient';
import { siteConfig } from '../../siteConfig';
import { getBlogRoot } from '../../lib/blog-paths';

// 管理端是本机控制台，内容随时会被后端改写（发布杂谈/说说、改相册等），
// 页面必须在每次请求时实时读盘，不能被构建期静态化固化。
export const dynamic = 'force-dynamic';


export const metadata = {
  title: "关于 | " + siteConfig.authorName + " の 控制台",
};

/** 汇总博客目录下某类内容的条目（与管理端详情页路径一致） */
function getDirActivities(dirPath: string, typeLabel: '杂谈' | '说说', linkPrefix: string) {
  if (!fs.existsSync(dirPath)) return [];

  const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'));

  return files.map(file => {
    const content = fs.readFileSync(path.join(dirPath, file), 'utf8');
    const { data } = matter(content);
    return {
      id: `${typeLabel}-${file}`,
      type: typeLabel,
      title: data.title || file.replace('.md', ''),
      date: data.date || '1970-01-01 00:00:00',
      url: `/${linkPrefix}/${file.replace('.md', '')}`
    };
  });
}

export default async function AboutPage() {
  const blogRoot = getBlogRoot();
  let contentHtml = "博主很懒，还没有写自我介绍…";
  let coverImage = "";

  // 与管理端其他页面一致：about.md 也只读博客目录
  const fullPath = blogRoot ? path.join(blogRoot, 'app', 'about', 'about.md') : '';

  try {
    if (!fullPath || !fs.existsSync(fullPath)) throw new Error('about.md 不存在或未配置博客路径');
    const fileContents = fs.readFileSync(fullPath, 'utf8');
    const { data, content: rawContent } = matter(fileContents);
    let content = rawContent; // content 后续要做文本预清洗重赋值
    if (data.cover) coverImage = data.cover;

    // 解析前物理清洗（与博客前端保持一致）
    content = content.replace(/^```\s*$/gm, '```cpp');
    content = content.replace(/^(\s*\d+)\.([^ \n])/gm, '$1. $2');
    content = content.replace(/\r\n/g, '\n').replace(/^[ \t]+$/gm, '');
    const blocks = content.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
    content = blocks.map((block, index) => {
      if (index % 2 === 1) return block;
      return block.replace(/\n{3,}/g, (match) => {
        const brCount = match.length - 2;
        return '\n\n' + '<br>'.repeat(brCount) + '\n\n';
      });
    }).join('');

    const processedContent = await unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMath)
      .use(remarkRehype, { allowDangerousHtml: true })
      .use(rehypeRaw)
      .use(rehypeHighlight, {
        detect: true,
        ignoreMissing: true,
        subset: ['cpp', 'c', 'python', 'java', 'javascript', 'typescript', 'go', 'rust', 'bash', 'json', 'html', 'css', 'sql', 'xml']
      })
      .use(rehypeKatex)
      .use(rehypeSanitize, sanitizeSchema)
      .use(rehypeFigcaption)
      .use(rehypeStringify, { allowDangerousHtml: true })
      .process(content);

    contentHtml = processedContent.toString();
  } catch (e) {
    console.error("读取 about.md 失败", e);
  }

  const chatters = blogRoot ? getDirActivities(path.join(blogRoot, 'chatters'), '杂谈', 'chatter') : [];
  const moments = blogRoot ? getDirActivities(path.join(blogRoot, 'moments'), '说说', 'moments') : [];

  const allActivities = [...chatters, ...moments].sort((a, b) => {
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  return (
    <div className="min-h-screen relative pb-16 pt-24 md:pt-28">
      <Suspense fallback={<div className="py-16 text-center text-sm text-[var(--ink-faint)]">正在载入…</div>}>
        <AboutClient
          contentHtml={contentHtml}
          coverImage={coverImage}
          activities={allActivities}
          momentLinkOverride="/moments"
          headerAction={
            <Link
              href="/editor?id=about&type=about"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[var(--accent)] text-white text-xs font-bold hover:opacity-90 transition-opacity"
            >
              编辑关于页
            </Link>
          }
        />
      </Suspense>
    </div>
  );
}
