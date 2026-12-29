"use client";
import { useState, useMemo, useEffect } from 'react';
import { Link } from 'next-view-transitions';
import { siteConfig } from '../../siteConfig';

type Chatter = {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  mood?: string;
  series?: string;
  cover?: string;
  description?: string;
  readingMinutes?: number;
  content: string;
};

export default function ChatterBoard({ chatters }: { chatters: Chatter[] }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTag, setActiveTag] = useState("全部");
  const [activeSeries, setActiveSeries] = useState("");
  const PAGE_SIZE = 20;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    chatters.forEach(c => c.tags?.forEach(t => tags.add(t)));
    return ["全部", ...Array.from(tags)];
  }, [chatters]);

  const allSeries = useMemo(() => Array.from(new Set(chatters.map(c => c.series).filter((s): s is string => Boolean(s)))), [chatters]);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [searchQuery, activeTag, activeSeries]);

  const filteredChatters = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return chatters.filter(chatter => {
      const matchSearch = !query ||
        chatter.title.toLowerCase().includes(query) ||
        (chatter.description || '').toLowerCase().includes(query) ||
        chatter.content.toLowerCase().includes(query);
      const matchTag = activeTag === "全部" || chatter.tags?.includes(activeTag);
      const matchSeries = !activeSeries || chatter.series === activeSeries;
      return matchSearch && matchTag && matchSeries;
    });
  }, [chatters, searchQuery, activeTag, activeSeries]);

  const visibleItems = filteredChatters.slice(0, visibleCount);

  const groups = useMemo(() => {
    const map = new Map<string, Chatter[]>();
    for (const item of visibleItems) {
      const year = (item.date || '').slice(0, 4) || '未注日期';
      if (!map.has(year)) map.set(year, []);
      map.get(year)!.push(item);
    }
    return Array.from(map.entries());
  }, [visibleItems]);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 pb-16 pt-24 md:pt-28 relative z-10">

      <header className="pb-5">
        <span className="ed-label">杂谈 · Records</span>
        <h1 className="ed-title mt-3 text-4xl sm:text-5xl">{siteConfig.chatterTitle || "杂谈"}</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">
          {siteConfig.chatterDescription || "日常记录"} · 共 {chatters.length} 篇
        </p>
      </header>
      <div className="hard-rule bg-[var(--ink)] h-[2px] w-full" />

      {/* 过滤栏：去卡片，细线检索框 + 文字标签筛选 */}
      <div className="mt-5 flex flex-col gap-4 border-b border-[var(--rule)] pb-5">
        <div className="flex items-center gap-3 max-w-xl border-b border-[var(--rule)] focus-within:border-[var(--accent)] transition-colors py-2">
          <svg className="w-4 h-4 text-[var(--ink-faint)] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="按标题、摘要或正文过滤…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent outline-none text-sm text-[var(--ink)] placeholder-[var(--ink-faint)] font-sans"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="text-xs text-[var(--ink-faint)] hover:text-[var(--accent)] shrink-0">清空</button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {allTags.map(tag => {
            const active = activeTag === tag;
            return (
              <button
                key={tag}
                onClick={() => setActiveTag(tag)}
                className={`text-xs font-sans pb-1 transition-colors border-b-2 cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] text-[var(--accent)] font-bold'
                    : 'border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                {tag === "全部" ? `全部（${chatters.length}）` : `# ${tag}`}
              </button>
            );
          })}
        </div>
        {allSeries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
            <span className="text-[var(--ink-faint)] mr-1">系列合集：</span>
            {allSeries.map(s => (
              <button
                key={s}
                onClick={() => setActiveSeries(activeSeries === s ? "" : s)}
                className={`px-2.5 py-1 rounded-sm border transition-colors ${
                  activeSeries === s
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                    : 'border-[var(--rule)] text-[var(--ink-soft)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {filteredChatters.length === 0 ? (
        <div className="py-20 text-center border-b border-[var(--rule)]">
          <p className="text-base font-bold text-[var(--ink)]">
            {chatters.length === 0 ? "这里还空着，第一篇手记还在酝酿。" : "没有找到匹配的文章。"}
          </p>
          <p className="mt-2 text-xs text-[var(--ink-faint)]">
            {chatters.length === 0 ? "慢慢来，好文章值得多等一会儿。" : "可以换个关键词，或切回「全部」标签试试。"}
          </p>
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
                {items.map(c => (
                  <Link
                    key={c.slug}
                    href={`/chatter/${c.slug}`}
                    className="group py-5 border-b border-[var(--rule)] grid grid-cols-1 sm:grid-cols-[76px_minmax(0,1fr)_64px] gap-2 sm:gap-5 items-start transition-colors hover:bg-[color-mix(in_oklab,var(--paper-deep)_55%,transparent)] sm:-mx-3 sm:px-3"
                  >
                    <span className="font-mono text-xs text-[var(--ink-faint)] sm:pt-1.5">
                      {c.date.split(' ')[0].slice(5).replace('-', '.')}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-black text-[var(--ink)] leading-snug group-hover:text-[var(--accent)] transition-colors">
                        {c.title}
                      </h2>
                      {c.description && (
                        <p className="mt-2 text-[13.5px] text-[var(--ink-soft)] leading-relaxed line-clamp-2">
                          {c.description}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-sans text-[var(--accent)]">
                        {c.series && <span className="text-[var(--ink-soft)] border border-[var(--rule)] rounded-sm px-1.5 py-0.5 text-[10px]">{c.series}</span>}
                      {c.tags?.map(t => <span key={t}># {t}</span>)}
                        {c.mood && <span className="text-[var(--ink-faint)]">心情 · {c.mood}</span>}
                      </div>
                    </div>
                    <span className="hidden sm:block font-mono text-xs text-[var(--ink-faint)] text-right sm:pt-1.5">
                      {c.readingMinutes ? `${c.readingMinutes} min` : '阅读 →'}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {visibleCount < filteredChatters.length && (
        <div className="mt-10 flex justify-center">
          <button
            onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
            className="ed-btn-quiet px-6 py-2.5 text-sm"
          >
            加载更多 · 还剩 {filteredChatters.length - visibleCount} 篇
          </button>
        </div>
      )}
    </div>
  );
}
