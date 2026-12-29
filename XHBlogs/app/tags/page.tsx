import Link from 'next/link';
import { collectTags } from '../../lib/tags-data';
import { siteConfig } from '../../siteConfig';

export const metadata = {
  title: '标签 | ' + siteConfig.title,
  description: '按话题检索全部杂谈',
};

export default function TagsPage() {
  const tagMap = collectTags();
  const tags = Array.from(tagMap.entries()).sort((a, b) => {
    const diff = b[1].length - a[1].length;
    return diff !== 0 ? diff : a[0].localeCompare(b[0], 'zh-CN');
  });

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 pt-24 md:pt-28 pb-16 relative z-10">
      <header className="pb-5">
        <span className="ed-label">标签索引 · Index</span>
        <h1 className="ed-title mt-3 text-4xl sm:text-5xl">标签</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">按话题检索杂谈 · 共 {tags.length} 个话题标签</p>
      </header>
      <div className="h-[2px] bg-[var(--ink)] w-full" />

      {tags.length === 0 ? (
        <div className="py-20 text-center border-b border-[var(--rule)] text-sm text-[var(--ink-soft)]">
          还没有任何标签，在杂谈的 frontmatter 里写上 tags 就会出现在这里。
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2">
          {tags.map(([tag, posts]) => (
            <Link
              key={tag}
              href={`/tags/${encodeURIComponent(tag)}`}
              className="group flex items-baseline justify-between border-b border-[var(--rule)] py-3.5 hover:border-[var(--accent)] transition-colors"
            >
              <span className="text-[15px] font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors"># {tag}</span>
              <span className="font-mono text-xs text-[var(--ink-faint)]">{posts.length} 篇</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
