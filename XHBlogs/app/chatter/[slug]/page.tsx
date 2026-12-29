import fs from 'fs';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import path from 'path';
import matter from 'gray-matter';
import { Link } from 'next-view-transitions';

// 核心升级：引入 Next.js 现代统一解析流
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm'; // 挂载 GFM 支持删除线
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeHighlight from 'rehype-highlight';
import rehypeStringify from 'rehype-stringify';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import { sanitizeSchema } from '../../../lib/sanitize-schema';
import { rehypeFigcaption } from '../../../lib/rehype-figcaption';
import { rehypeSlug, type TocEntry } from '../../../lib/rehype-slug';
import rehypeKatex from 'rehype-katex';

// 引入神仙代码高亮主题（Atom One Dark）
import 'highlight.js/styles/atom-one-dark.css';
import { siteConfig } from '../../../siteConfig';
import ClientSocials from '../../../components/ClientSocials';
import BackButton from '../../../components/BackButton';
import ClientTOC, { MobileArticleToc } from '../../../components/ClientTOC';
import CodeCopy from '../../../components/CodeCopy';
import Avatar from '../../../components/Avatar';
import ReadingProgressBar from '../../../components/ReadingProgressBar';
import ArticleImageZoom from '../../../components/ArticleImageZoom';

export async function generateStaticParams() {
  const chattersDirectory = path.join(process.cwd(), 'chatters');
  if (!fs.existsSync(chattersDirectory)) return [];
  const filenames = fs.readdirSync(chattersDirectory);
  return filenames
    .filter((name) => {
      if (!name.endsWith('.md')) return false;
      try {
        const { data } = matter(fs.readFileSync(path.join(chattersDirectory, name), 'utf8'));
        return !data.private;
      } catch {
        return true;
      }
    })
    .map((name) => ({
      slug: name.replace(/\.md$/, ''),
    }));
}

const getChatterData = cache(async (slug: string) => {
  // 防目录穿越：slug 来自 URL，只允许纯文件名
  if (!slug || slug.includes('/') || slug.includes('\\') || slug.includes('..')) {
    notFound();
  }
  const fullPath = path.join(process.cwd(), 'chatters', `${slug}.md`);
  // 访问不存在的 slug 时抛异常会落到默认错误页，这里直接走 404
  if (!fs.existsSync(fullPath)) {
    notFound();
  }
  const fileContents = fs.readFileSync(fullPath, 'utf8');

  const { data, content: rawContent } = matter(fileContents);
  let content = rawContent; // content 后续要做文本预清洗重赋值
  if (data.private) {
    notFound();
  }

  // ==========================================
  // 前台渲染清洗区：终极防吞换行 + 安全保护补丁！（从 Post 完美移植）
  // ==========================================

  // 1. 基础物理清洗：统一换行符，干掉幽灵占位符和纯空格废行
  content = content.replace(/\r\n/g, '\n');
  content = content.replace(/[\u200B-\u200D\uFEFF]/g, '');
  content = content.replace(/^[ \t]+$/gm, '');

  // 2. 强行修复数字列表缺少空格导致无法渲染为列表的 Bug (1.百度 -> 1. 百度)
  content = content.replace(/^(\s*\d+)\.([^ \n])/gm, '$1. $2');

  // 3. 空间隔离防吞换行阵法（绝对不伤代码块！）
  const blocks = content.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
  content = blocks.map((block, index) => {
    // 奇数索引是代码块
    if (index % 2 === 1) {
      // 安全注入：如果代码块没写明语言，只在开头安全补上 cpp，绝不破坏结尾！
      if (/^```[ \t]*(\n|$)/.test(block)) {
         return block.replace(/^```[ \t]*/, '```cpp');
      }
      return block;
    }

    // 偶数索引是正文。把 3 个以上的连续 \n 替换为真实的 <br> 标签。
    // （3 个 \n 相当于中间空了 1 行真正的空白）
    return block.replace(/\n{3,}/g, (match) => {
      const brCount = match.length - 2;
      return '\n\n' + '<br>'.repeat(brCount) + '\n\n';
    });
  }).join('');

  // ==========================================

  // ---- 阅读统计：正文纯文本字数 + 阅读时长（中文按 300 字/分钟） ----
  const plainText = content.replace(/```[\s\S]*?```/g, ' ').replace(/~~~[\s\S]*?~~~/g, ' ');
  const charCount = plainText.replace(/\s/g, '').length;
  const readingMinutes = Math.max(1, Math.ceil(charCount / 300));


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
    .use(rehypeSlug)
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(content);

  const tocItems: TocEntry[] = Array.isArray(processedContent.data.toc) ? (processedContent.data.toc as TocEntry[]) : [];

  return {
    slug,
    contentHtml: processedContent.toString(),
    title: data.title || '无标题',
    date: data.date,
    mood: data.mood,
    summary: typeof data.summary === 'string' ? data.summary : '',
    tags: data.tags && Array.isArray(data.tags) ? data.tags : [],
    cover: data.cover || siteConfig.defaultPostCover,
    charCount,
    readingMinutes,
    tocItems
  };
});

/** 相邻文章：按日期降序，prev = 更新的一篇，next = 更早的一篇 */
const getPrevNext = cache((currentSlug: string) => {
  const chattersDirectory = path.join(process.cwd(), 'chatters');
  let fileNames: string[] = [];
  try { fileNames = fs.readdirSync(chattersDirectory).filter(f => f.endsWith('.md')); } catch {}

  const sorted = fileNames.map(f => {
    const s = f.replace(/\.md$/, '');
    const c = fs.readFileSync(path.join(chattersDirectory, f), 'utf8');
    const { data } = matter(c);
    if (data.private) return null;
    return { slug: s, title: data.title || '无标题', date: data.date || '1970-01-01' };
  }).filter((p): p is { slug: string; title: string; date: string } => Boolean(p))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const idx = sorted.findIndex(p => p.slug === currentSlug);
  return {
    prev: idx > 0 ? sorted[idx - 1] : null,
    next: idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null,
  };
});

const getRecentChatters = cache((currentSlug: string) => {
  const chattersDirectory = path.join(process.cwd(), 'chatters');
  let fileNames: string[] = [];
  try { fileNames = fs.readdirSync(chattersDirectory).filter(f => f.endsWith('.md')); } catch {}
  if (!fileNames) return [];

  return fileNames.map(f => {
    const s = f.replace(/\.md$/, '');
    const c = fs.readFileSync(path.join(chattersDirectory, f), 'utf8');
    const { data } = matter(c);
    if (data.private) return null;
    return { slug: s, title: data.title || '无标题', date: data.date || '1970-01-01' };
  }).filter((p): p is { slug: string; title: string; date: string } => Boolean(p))
    .filter(p => p.slug !== currentSlug)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 3);
});

/**
 * 每篇杂谈独立生成 metadata。
 *
 * UpdateLog 里写过「新增 OpenGraph metadata」，但此前全仓没有任何
 * generateMetadata / openGraph 实现，分享到社交平台时标题与摘要
 * 都是站点默认值。这里按内容补齐。
 */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getChatterData(slug);

  const title = data.title || slug;
  const description = data.summary || siteConfig.bio;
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
    // X/Twitter 分享卡片：沿用同一套 OG 数据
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
  const recentChatters = getRecentChatters(resolvedParams.slug);
  const { prev, next } = getPrevNext(resolvedParams.slug);

  const cover = chatterData.cover || siteConfig.defaultPostCover;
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
              <span className="ed-label">杂谈 · Records</span>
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

              <div className="mt-14 pt-5 border-t border-[var(--rule)] flex items-center justify-between font-sans text-xs text-[var(--ink-faint)]">
                <span>全文完</span>
                <span>纸短情长 · 感谢阅读</span>
              </div>
            </div>

            {(prev || next) && (
              <div className="mt-8 pt-6 border-t border-[var(--rule)] grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  {prev && (
                    <Link href={`/chatter/${prev.slug}`} className="group block">
                      <span className="font-sans text-[11px] text-[var(--ink-faint)]">← 较新一篇</span>
                      <p className="mt-1.5 text-sm font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors line-clamp-2">{prev.title}</p>
                    </Link>
                  )}
                </div>
                <div className="sm:text-right">
                  {next && (
                    <Link href={`/chatter/${next.slug}`} className="group block">
                      <span className="font-sans text-[11px] text-[var(--ink-faint)]">更早一篇 →</span>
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
