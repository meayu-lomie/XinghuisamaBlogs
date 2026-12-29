import Link from 'next/link';
import { collectTags } from '../../../lib/tags-data';
import { siteConfig } from '../../../siteConfig';
import { parseSiteDate } from '../../../lib/datetime';

export async function generateStaticParams() {
  return Array.from(collectTags().keys()).map((tag) => ({ tag: encodeURIComponent(tag) }));
}

export async function generateMetadata({ params }: { params: Promise<{ tag: string }> }) {
  const { tag } = await params;
  const name = decodeURIComponent(tag);
  const count = collectTags().get(name)?.length ?? 0;
  return {
    title: `#${name} | ${siteConfig.title}`,
    description: `标签「${name}」下共 ${count} 篇杂谈`,
  };
}

export default async function TagDetailPage({ params }: { params: Promise<{ tag: string }> }) {
  const resolved = await params;
  const tag = decodeURIComponent(resolved.tag);
  const posts = (collectTags().get(tag) || []).slice().sort((a, b) => parseSiteDate(b.date).getTime() - parseSiteDate(a.date).getTime());

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 pt-24 md:pt-28 pb-16 relative z-10">
      <header className="pb-5">
        <Link href="/tags" className="font-sans text-xs text-[var(--accent)] hover:underline underline-offset-4">← 全部标签索引</Link>
        <h1 className="ed-title mt-3 text-3xl sm:text-5xl"><span className="text-[var(--accent)]">#</span> {tag}</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">共 {posts.length} 篇相关杂谈</p>
      </header>
      <div className="h-[2px] bg-[var(--ink)] w-full" />

      {posts.length === 0 ? (
        <div className="py-16 text-center border-b border-[var(--rule)] text-sm text-[var(--ink-soft)]">这个标签下暂时没有公开内容</div>
      ) : (
        <div className="mt-6 flex flex-col">
          {posts.map((p) => (
            <Link
              key={p.slug}
              href={`/chatter/${p.slug}`}
              className="group py-4 border-b border-[var(--rule)] flex items-baseline justify-between gap-6 hover:bg-[color-mix(in_oklab,var(--paper-deep)_55%,transparent)] sm:-mx-3 sm:px-3 transition-colors"
            >
              <h2 className="text-base sm:text-lg font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">{p.title}</h2>
              <span className="font-mono text-xs text-[var(--ink-faint)] shrink-0">{String(p.date).split(/[ T]/)[0].replace(/-/g, '.')}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
