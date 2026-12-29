import fs from 'fs';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import path from 'path';
import matter from 'gray-matter';
import { Link } from 'next-view-transitions';

import { renderMarkdownHtml } from '../../../lib/markdown';
import { excerpt } from '../../../lib/excerpt';
import { parseSiteDate } from '../../../lib/datetime';
import type { TocEntry } from '../../../lib/rehype-slug';

import 'highlight.js/styles/atom-one-dark.css';
import 'katex/dist/katex.min.css';
import { siteConfig } from '../../../siteConfig';
import ClientSocials from '../../../components/ClientSocials';
import BackButton from '../../../components/BackButton';
import ClientTOC, { MobileArticleToc } from '../../../components/ClientTOC';
import CodeCopy from '../../../components/CodeCopy';
import Avatar from '../../../components/Avatar';
import ReadingProgressBar from '../../../components/ReadingProgressBar';
import ArticleImageZoom from '../../../components/ArticleImageZoom';
import LinkPreviewCard from '../../../components/LinkPreviewCard';

export async function generateStaticParams() {
  const chattersDirectory = path.join(process.cwd(), 'chatters');
  if (!fs.existsSync(chattersDirectory)) return [];
  return fs.readdirSync(chattersDirectory)
    .filter((name) => {
      if (!name.endsWith('.md')) return false;
      try {
        return !matter(fs.readFileSync(path.join(chattersDirectory, name), 'utf8')).data.private;
      } catch {
        return true;
      }
    })
    .map((name) => ({ slug: name.replace(/\.md$/, '') }));
}

const getChatterData = cache(async (slug: string) => {
  if (!slug || slug.includes('/') || slug.includes('\\') || slug.includes('..')) notFound();
  const fullPath = path.join(process.cwd(), 'chatters', `${slug}.md`);
  if (!fs.existsSync(fullPath)) notFound();

  const { data, content: rawContent } = matter(fs.readFileSync(fullPath, 'utf8'));
  if (data.private) notFound();

  const content = rawContent;
  const plainText = content.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' ');
  const charCount = plainText.replace(/\s/g, '').length;
  const readingMinutes = Math.max(1, Math.ceil(charCount / 300));

  const rendered = await renderMarkdownHtml(content, true);
  const summary = (typeof data.summary === 'string' && data.summary.trim())
    ? data.summary.trim()
    : (typeof data.description === 'string' ? data.description.trim() : '');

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
    charCount,
    readingMinutes,
    tocItems: rendered.toc,
  };
});

type AdjacentItem = { slug: string; title: string; date: string; series: string };

const listPublicPosts = cache((): AdjacentItem[] => {
  const dir = path.join(process.cwd(), 'chatters');
  let fileNames: string[] = [];
  try { fileNames = fs.readdirSync(dir).filter((f) => f.endsWith('.md')); } catch {}
  return fileNames.map((f) => {
    const { data } = matter(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (data.private) return null;
    return {
      slug: f.replace(/\.md$/, ''),
      title: data.title || '无标题',
      date: String(data.date || '1970-01-01'),
      series: typeof data.series === 'string' ? data.series.trim() : '',
    };
  }).filter((p): p is AdjacentItem => Boolean(p))
    .sort((a, b) => {
      const diff = parseSiteDate(b.date).getTime() - parseSiteDate(a.date).getTime();
      return diff !== 0 ? diff : b.slug.localeCompare(a.slug);
    });
});

const getPrevNext = cache((currentSlug: string, seriesName?: string) => {
  const sorted = listPublicPosts();
  // 若指定系列，优先在系列内部做前后导航（按正序阅读顺序：早期 -> 最新）
  if (seriesName) {
    const seriesAsc = sorted.filter((p) => p.series === seriesName).reverse();
    const sIdx = seriesAsc.findIndex((p) => p.slug === currentSlug);
    if (sIdx !== -1) {
      // 系列内按「第 1 篇 -> 第 N 篇」顺序阅读：上一篇=更早一篇(sIdx-1)，下一篇=较新一篇(sIdx+1)
      return {
        prev: sIdx > 0 ? seriesAsc[sIdx - 1] : null,
        next: sIdx < seriesAsc.length - 1 ? seriesAsc[sIdx + 1] : null,
        inSeries: true,
      };
    }
  }
  const idx = sorted.findIndex((p) => p.slug === currentSlug);
  return {
    prev: idx > 0 ? sorted[idx - 1] : null,
    next: idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null,
    inSeries: false,
  };
});

const getRecentChatters = cache((currentSlug: string) => {
  return listPublicPosts().filter((p) => p.slug !== currentSlug).slice(0, 3);
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getChatterData(slug);
  const title = data.title || slug;
  const description = data.summary || excerpt(siteConfig.bio, 80);
  const url = `${siteConfig.siteUrl}/chatter/${slug}`;
  const cover = data.cover || siteConfig.defaultPostCover || siteConfig.avatarUrl;

  return {
    title: `${title} | ${siteConfig.title}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.title,
      type: 'article',
      publishedTime: data.date,
      images: cover ? [{ url: cover }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: cover ? [cover] : undefined,
    },
  };
}

export default async function ChatterDetail({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const chatterData = await getChatterData(resolvedParams.slug);

  // 同系列文章（按时间正序：第 1 篇在前）
  const seriesPosts = chatterData.series
    ? listPublicPosts().filter((p) => p.series === chatterData.series).reverse()
    : [];
  const seriesIndex = seriesPosts.findIndex((p) => p.slug === chatterData.slug);
  const recentChatters = getRecentChatters(resolvedParams.slug);
  const { prev, next } = getPrevNext(resolvedParams.slug, chatterData.series || undefined);

  const cover = chatterData.cover || siteConfig.defaultPostCover || '';
  const coverUrl = cover
    ? (/^https?:\/\//.test(cover) ? cover : `${siteConfig.siteUrl}${cover}`)
    : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: chatterData.title,
    datePublished: chatterData.date,
    image: coverUrl ? [coverUrl] : undefined,
    description: chatterData.summary || siteConfig.bio,
    author: { '@type': 'Person', name: siteConfig.authorName },
    mainEntityOfPage: `${siteConfig.siteUrl}/chatter/${resolvedParams.slug}`,
    keywords: chatterData.tags?.join(', '),
  };

  return (
    <div className="min-h-screen relative pb-16">
      <ReadingProgressBar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-8 mt-20 md:mt-24 relative z-10">
        <div className="pt-3 flex items-center justify-between">
          <BackButton />
          <Link href="/chatter" className="ml-auto mb-6 font-sans text-xs text-[var(--ink-faint)] hover:text-[var(--accent)] transition-colors">
            杂谈目录 · Index
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-10 lg:gap-16 items-start">

          <article className="min-w-0">
            <header className="border-b border-[var(--rule)] pb-6 mb-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="ed-label">杂谈 · Records</span>
                {chatterData.series && (
                  <a href="#series-nav" className="font-sans text-xs font-bold text-[var(--accent)] hover:underline underline-offset-4">
                    系列：{chatterData.series}{seriesIndex >= 0 && seriesPosts.length > 1 ? `（第 ${seriesIndex + 1} / ${seriesPosts.length} 篇）` : ''}
                  </a>
                )}
              </div>
              <h1 className="mt-3 text-[26px] sm:text-3xl md:text-[38px] font-black text-[var(--ink)] tracking-[-0.01em] leading-[1.28]">
                {chatterData.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-sans text-xs text-[var(--ink-soft)]">
                <time className="font-mono">{chatterData.date.slice(0, 16)}</time>
                <span className="text-[var(--rule)]">|</span>
                <span>约 {chatterData.readingMinutes} 分钟 · {chatterData.charCount.toLocaleString()} 字</span>
                {chatterData.mood && (
                  <>
                    <span className="text-[var(--rule)]">|</span>
                    <span>心情 · {chatterData.mood}</span>
                  </>
                )}
                {chatterData.tags.length > 0 && (
                  <span className="flex flex-wrap gap-x-2.5 ml-1">
                    {chatterData.tags.map((tag: string) => (
                      <Link
                        key={tag}
                        href={`/tags/${encodeURIComponent(tag)}`}
                        className="text-[var(--accent)] hover:underline underline-offset-4 font-medium"
                      >
                        # {tag}
                      </Link>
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
                  <img
                    loading="eager"
                    decoding="async"
                    src={chatterData.cover}
                    alt={chatterData.title}
                    className="vt-chatter-cover w-full h-full object-cover"
                  />
                </div>
                <figcaption className="mt-2 text-center font-sans text-[11px] text-[var(--ink-faint)]">题图 · {chatterData.title}</figcaption>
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
              <LinkPreviewCard containerId="article-content" />

              <div className="mt-14 pt-5 border-t border-[var(--rule)] flex items-center justify-between font-sans text-xs text-[var(--ink-faint)]">
                <span>全文完</span>
                <span>纸短情长 · 感谢阅读</span>
              </div>
            </div>

            {chatterData.series && seriesPosts.length > 1 && (
              <nav id="series-nav" aria-label="系列目录" className="mt-10 pt-6 border-t-2 border-[var(--ink)]">
                <div className="flex items-baseline justify-between mb-4">
                  <p className="font-sans text-xs font-black tracking-widest text-[var(--ink)]">
                    系列阅读顺序 · {chatterData.series}
                  </p>
                  <span className="font-mono text-[11px] text-[var(--ink-faint)]">共 {seriesPosts.length} 篇</span>
                </div>
                <ol className="space-y-2 font-sans text-sm">
                  {seriesPosts.map((sp, i) => (
                    <li key={sp.slug} className="flex items-baseline gap-3">
                      <span className="font-mono text-xs text-[var(--ink-faint)] w-5 shrink-0">{i + 1}.</span>
                      {sp.slug === chatterData.slug ? (
                        <span className="font-bold text-[var(--accent)]">{sp.title}（本篇）</span>
                      ) : (
                        <Link href={`/chatter/${sp.slug}`} className="text-[var(--ink-soft)] hover:text-[var(--accent)] transition-colors">
                          {sp.title}
                        </Link>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            {(prev || next) && (
              <div className="mt-8 pt-6 border-t border-[var(--rule)] grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  {prev && (
                    <Link href={`/chatter/${prev.slug}`} className="group block">
                      <span className="font-sans text-[11px] text-[var(--ink-faint)]">
                        {chatterData.series ? '← 系列上一篇' : '← 较新一篇'}
                      </span>
                      <p className="mt-1.5 text-sm font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors line-clamp-2">{prev.title}</p>
                    </Link>
                  )}
                </div>
                <div className="sm:text-right">
                  {next && (
                    <Link href={`/chatter/${next.slug}`} className="group block">
                      <span className="font-sans text-[11px] text-[var(--ink-faint)]">
                        {chatterData.series ? '系列下一篇 →' : '更早一篇 →'}
                      </span>
                      <p className="mt-1.5 text-sm font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors line-clamp-2">{next.title}</p>
                    </Link>
                  )}
                </div>
              </div>
            )}
          </article>

          <aside className="w-full lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto custom-scrollbar flex flex-col gap-7 flex-shrink-0">
            <ClientTOC toc={chatterData.tocItems} />

            <div className="hidden lg:block border-t border-[var(--rule)] pt-6 text-center">
              <div className="w-16 h-16 mx-auto rounded-full overflow-hidden border border-[var(--accent-soft)] mb-3">
                <Avatar src={siteConfig.avatarUrl} name={siteConfig.authorName} className="w-full h-full rounded-full" />
              </div>
              <p className="text-base font-bold text-[var(--ink)] mb-1.5">{siteConfig.authorName}</p>
              <p className="text-xs text-[var(--ink-soft)] leading-relaxed mb-4">{siteConfig.bio}</p>
              <ClientSocials />
            </div>

            {recentChatters.length > 0 && (
              <div className="hidden lg:block border-t border-[var(--rule)] pt-6">
                <p className="font-sans text-[11px] font-bold text-[var(--ink-faint)] mb-3 tracking-[0.14em]">近期杂谈 · RECENT</p>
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
