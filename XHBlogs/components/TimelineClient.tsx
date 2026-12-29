"use client";

import type { TimelinePost } from '../lib/content-types';
import { useState, useMemo } from 'react';
import { Link } from 'next-view-transitions';
import TimelineNode from './TimelineNode';
import { Search } from 'lucide-react';
import { parseSiteDate } from '../lib/datetime';

type ExtraProps = {
  /** 管理端传入：点击条目跳到编辑页（如 /editor?type=chatter&id=slug），并允许包含私密文章 */
  getHref?: (post: TimelinePost) => string;
  privateSlugs?: Set<string>;
};

export default function TimelineClient({
  posts: initialPosts,
  tags,
  getHref,
  privateSlugs,
}: { posts: TimelinePost[]; tags: { name: string; count: number }[] } & ExtraProps) {
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const allTags = useMemo(() => ['All', ...tags.map(t => t.name)], [tags]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialPosts.filter(post => {
      const tagOk = selectedTag === 'All' || post.tags?.includes(selectedTag);
      const qOk = !q || post.title.toLowerCase().includes(q) || (post.description || '').toLowerCase().includes(q);
      return tagOk && qOk;
    });
  }, [initialPosts, selectedTag, searchQuery]);

  const visible = filtered.slice(0, visibleCount);

  const groups = useMemo(() => {
    const map = new Map<string, TimelinePost[]>();
    for (const p of visible) {
      const year = String(p.date || '').slice(0, 4) || '未注日期';
      if (!map.has(year)) map.set(year, []);
      map.get(year)!.push(p);
    }
    return Array.from(map.entries());
  }, [visible]);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 pt-24 md:pt-28 pb-16 relative z-10">
      <header className="pb-5">
        <span className="ed-label">时间线 · Timeline</span>
        <h1 className="ed-title mt-3 text-4xl sm:text-5xl">时间线</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">按成稿年月回看一路写下的字 · 共 {initialPosts.length} 篇</p>
      </header>
      <div className="h-[2px] bg-[var(--ink)] w-full" />

      <div className="mt-5 pb-5 border-b border-[var(--rule)] flex flex-col gap-4">
        <div className="flex items-center gap-3 max-w-lg border-b border-[var(--rule)] focus-within:border-[var(--accent)] py-2">
          <Search size={14} className="text-[var(--ink-faint)]" />
          <input
            type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索标题或摘要…"
            className="w-full bg-transparent outline-none text-sm text-[var(--ink)] placeholder-[var(--ink-faint)] font-sans"
          />
          {searchQuery && <button onClick={() => setSearchQuery('')} className="text-xs text-[var(--ink-faint)] hover:text-[var(--accent)]">清空</button>}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {allTags.map(t => {
            const active = selectedTag === t;
            const label = t === 'All' ? '全部' : t;
            return (
              <button
                key={t}
                onClick={() => { setSelectedTag(t); setVisibleCount(PAGE_SIZE); }}
                className={`text-xs font-sans pb-1 transition-colors border-b-2 ${
                  active ? 'border-[var(--accent)] text-[var(--accent)] font-bold' : 'border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center border-b border-[var(--rule)] text-[var(--ink-faint)] text-sm">
          这里暂时没有匹配的记录。
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-8">
          {groups.map(([year, items]) => (
            <section key={year} aria-label={`${year} 年`}>
              <div className="flex items-baseline justify-between pb-2.5 border-b border-[var(--ink)]/40 font-mono text-xs text-[var(--ink-soft)] tracking-wider">
                <span>{year} 年</span>
                <span>{items.length} 篇</span>
              </div>
              <div className="flex flex-col">
                {items.map((post, idx) => {
                  // 防止 SSR/CSR Date 解析差异，排序稳定即可；TimelineNode 只负责渲染单条
                  const _ = parseSiteDate(post.date).getTime() + idx;
                  void _;
                  return (
                    <TimelineNode
                      key={post.slug}
                      post={post}
                      index={idx}
                      hrefOverride={getHref ? getHref(post) : undefined}
                      isPrivate={privateSlugs ? privateSlugs.has(post.slug) : false}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {visibleCount < filtered.length && (
        <div className="mt-10 flex justify-center">
          <button onClick={() => setVisibleCount(n => n + PAGE_SIZE)} className="ed-btn-quiet px-6 py-2.5 text-sm">
            加载更多 · 还剩 {filtered.length - visibleCount} 篇
          </button>
        </div>
      )}
    </div>
  );
}
