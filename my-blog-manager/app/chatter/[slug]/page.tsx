import fs from 'fs';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import path from 'path';
import matter from 'gray-matter';
import Link from 'next/link';
import { Pencil, Lock } from 'lucide-react';

import { renderMarkdownHtml } from '../../../lib/markdown';
import { excerpt } from '../../../lib/excerpt';
import { parseSiteDate } from '../../../lib/datetime';

import 'highlight.js/styles/atom-one-dark.css';
import 'katex/dist/katex.min.css';
import { siteConfig } from '../../../siteConfig';
import { getBlogDir } from '../../../lib/blog-paths';
import ClientTOC, { MobileArticleToc } from '../../../components/ClientTOC';
import CodeCopy from '../../../components/CodeCopy';
import Avatar from '../../../components/Avatar';
import ReadingProgressBar from '../../../components/ReadingProgressBar';
import ArticleImageZoom from '../../../components/ArticleImageZoom';

export const dynamic = 'force-dynamic';

const getChatterData = cache(async (slug: string) => {
  if (!slug || slug.includes('/') || slug.includes('\\') || slug.includes('..')) notFound();
  const fullPath = getBlogDir('chatters', `${slug}.md`);
  if (!fullPath || !fs.existsSync(fullPath)) notFound();

  const { data, content } = matter(fs.readFileSync(fullPath, 'utf8'));
  // 管理端允许查看私密文章（本机控制台），但明确显示「私密」标识
  const plainText = content.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' ');
  const charCount = plainText.replace(/\s/g, '').length;
  const readingMinutes = Math.max(1, Math.ceil(charCount / 300));

  const rendered = await renderMarkdownHtml(content, true);
  const summary = (typeof data.summary === 'string' && data.summary.trim())
    ? data.summary.trim()
    : (typeof data.description === 'string' ? data.description.trim() : excerpt(content, 90));

  return {
    slug,
    contentHtml: rendered.html,
    title: data.title || '无标题',
    date: String(data.date || ''),
    mood: data.mood || '',
    summary,
    series: typeof data.series === 'string' ? data.series.trim() : '',
    tags: Array.isArray(data.tags) ? data.tags : [],
    cover: data.cover || siteConfig.defaultPostCover || '',
    isPrivate: Boolean(data.private),
    charCount,
    readingMinutes,
    tocItems: rendered.toc,
  };
});

const getRecentChatters = cache((currentSlug: string) => {
  const dir = getBlogDir('chatters');
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
    const { data } = matter(fs.readFileSync(path.join(dir, f), 'utf8'));
    return { slug: f.replace(/\.md$/, ''), title: data.title || '无标题', date: String(data.date || '') };
  }).filter(p => p.slug !== currentSlug)
    .sort((a, b) => parseSiteDate(b.date).getTime() - parseSiteDate(a.date).getTime())
    .slice(0, 4);
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const d = await getChatterData(slug);
    return { title: `${d.title}（预览）| 控制台` };
  } catch {
    return { title: '预览 | 控制台' };
  }
}

export default async function ChatterDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const chatterData = await getChatterData(slug);
  const recentChatters = getRecentChatters(chatterData.slug);
  const editHref = `/editor?id=${encodeURIComponent(chatterData.slug)}&type=chatter`;

  return (
    <div className="min-h-screen relative pb-16">
      <ReadingProgressBar />

      <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-8 mt-20 md:mt-24 relative z-10">
        {/* 管理端工具条：返回目录 + 编辑此篇（与博客端「返回上一级 + 目录索引」骨架同位置） */}
        <div className="pt-3 flex items-center justify-between mb-2">
          <Link href="/chatter" className="text-xs font-sans font-bold text-[var(--ink-soft)] hover:text-[var(--accent)] transition-colors">
            ← 返回杂谈列表
          </Link>
          <div className="flex items-center gap-3">
            <Link href={editHref} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[var(--accent)] text-white text-xs font-bold hover:opacity-90 transition-opacity">
              <Pencil size={12} /> 修改此篇
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-10 lg:gap-16 items-start">
          <article className="min-w-0">
            <header className="border-b border-[var(--rule)] pb-6 mb-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="ed-label">杂谈 · Records</span>
                {chatterData.isPrivate && (
                  <span className="inline-flex items-center gap-1 font-sans text-xs font-bold text-[var(--accent)]">
                    <Lock size={12} /> 私密文章（仅本机可见，不外发）
                  </span>
                )}
                {chatterData.series && (
                  <span className="font-sans text-xs font-bold text-[var(--accent)]">系列：{chatterData.series}</span>
                )}
              </div>
              <h1 className="mt-3 text-[26px] sm:text-3xl md:text-[38px] font-black text-[var(--ink)] tracking-[-0.01em] leading-[1.28]">
                {chatterData.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-sans text-xs text-[var(--ink-soft)]">
                <time className="font-mono">{chatterData.date.slice(0, 16)}</time>
                <span className="text-[var(--rule)]">|</span>
                <span>约 {chatterData.readingMinutes} 分钟 · {chatterData.charCount.toLocaleString()} 字</span>
                {chatterData.mood && (<><span className="text-[var(--rule)]">|</span><span>心情 · {chatterData.mood}</span></>)}
                {chatterData.tags.length > 0 && (
                  <span className="flex flex-wrap gap-x-2.5 ml-1">
                    {chatterData.tags.map((tag: string) => (
                      <span key={tag} className="text-[var(--accent)] font-medium"># {tag}</span>
                    ))}
                  </span>
                )}
              </div>
            </header>

            {chatterData.summary && (
              <div className="mb-7 border-l-2 border-[var(--accent)] pl-4 py-0.5">
                <p className="font-sans text-[10px] font-bold tracking-[0.14em] text-[var(--accent)] mb-1.5">提要 · SUMMARY</p>
                <p className="text-sm leading-[1.85] text-[var(--ink-soft)]">{chatterData.summary}</p>
              </div>
            )}

            {chatterData.cover && (
              <figure className="mb-8">
                <div className="w-full h-[180px] sm:h-[220px] overflow-hidden rounded-[2px] border border-[var(--card-border)] bg-[var(--paper-deep)]">
                  <img src={chatterData.cover} alt={chatterData.title} className="w-full h-full object-cover" />
                </div>
              </figure>
            )}

            <div className="relative max-w-[680px] mx-auto lg:mx-0">
              <MobileArticleToc toc={chatterData.tocItems} />
              <div
                id="article-content"
                className="article-body prose prose-slate dark:prose-invert prose-base md:prose-lg max-w-none text-[var(--ink)] leading-[1.95] transition-colors duration-200"
                dangerouslySetInnerHTML={{ __html: chatterData.contentHtml }}
              />
              <CodeCopy containerId="article-content" />
              <ArticleImageZoom />
            </div>
          </article>

          <aside className="w-full lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto custom-scrollbar flex flex-col gap-7 flex-shrink-0">
            <ClientTOC toc={chatterData.tocItems} />

            <div className="hidden lg:block border-t border-[var(--rule)] pt-6 text-center">
              <div className="w-16 h-16 mx-auto rounded-full overflow-hidden border border-[var(--accent-soft)] mb-3">
                <Avatar src={siteConfig.avatarUrl} name={siteConfig.authorName} className="w-full h-full rounded-full" />
              </div>
              <p className="text-base font-bold text-[var(--ink)] mb-3">{siteConfig.authorName}</p>
              <Link href={editHref} className="inline-flex items-center gap-1.5 text-xs font-sans font-bold text-[var(--accent)] hover:underline underline-offset-4">
                <Pencil size={12} /> 在编辑器中修改这篇
              </Link>
            </div>

            {recentChatters.length > 0 && (
              <div className="hidden lg:block border-t border-[var(--rule)] pt-6">
                <p className="font-sans text-[11px] font-bold text-[var(--ink-faint)] mb-3 tracking-[0.14em]">其他杂谈</p>
                <div className="space-y-3">
                  {recentChatters.map(p => (
                    <Link key={p.slug} href={`/chatter/${p.slug}`} className="group block">
                      <p className="text-sm font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors line-clamp-2 leading-snug">{p.title}</p>
                      <p className="font-mono text-[11px] text-[var(--ink-faint)] mt-1">{p.date.split(' ')[0]}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
