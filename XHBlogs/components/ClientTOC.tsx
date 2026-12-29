"use client";
import { useEffect, useState } from 'react';

export type TocItem = {
  level: number;
  text: string;
  id: string;
};

const cleanHeadingText = (raw: string) =>
  (raw || '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/[*_~`#]/g, '')
    .trim();

/** 监听滚动高亮当前小节；锚点 ID 由服务端 rehype-slug 生成，这里只做读取 */
function useActiveHeading(toc: TocItem[]) {
  const [activeId, setActiveId] = useState<string>(toc[0]?.id || '');

  useEffect(() => {
    if (!toc.length) return;

    const handleScroll = () => {
      const offset = 120;
      let current = '';
      for (const item of toc) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= offset) {
          current = item.id;
        } else {
          break;
        }
      }
      if (current) setActiveId(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [toc]);

  return [activeId, setActiveId] as const;
}

export default function ClientTOC({ toc }: { toc: TocItem[] }) {
  const [expanded, setExpanded] = useState(false);
  const [activeId, setActiveId] = useActiveHeading(toc);

  if (!toc || toc.length === 0) return null;

  const hasSub = toc.some((t) => t.level === 3);
  const minLevel = Math.min(...toc.map((t) => t.level));

  return (
    <nav aria-label="文章目录" className="hidden lg:block rounded-md p-5 border border-[var(--card-border)] bg-[var(--card)]">
      <div className="font-bold text-[var(--ink)] mb-4 border-l-[3px] border-[var(--accent)] pl-2.5 text-sm tracking-widest flex items-center justify-between">
        <span>目录</span>
        {hasSub && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[11px] font-normal text-[var(--ink-soft)] hover:text-[var(--accent)] transition-colors cursor-pointer"
          >
            {expanded ? '收起小节' : '展开小节'}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1.5 border-l border-[var(--rule)]">
        {toc.map((item) => {
          if (!expanded && item.level > minLevel && item.level >= 3) return null;
          const isActive = activeId === item.id;
          const indent = item.level <= minLevel ? 12 : item.level === minLevel + 1 ? 24 : 34;

          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={isActive ? 'location' : undefined}
              onClick={() => setActiveId(item.id)}
              style={{ paddingLeft: `${indent}px` }}
              className={`text-left transition-colors duration-200 leading-snug line-clamp-2 -ml-px border-l-2 py-1 text-xs ${
                isActive
                  ? 'border-[var(--accent)] text-[var(--accent)] font-bold'
                  : 'border-transparent text-[var(--ink-soft)] hover:text-[var(--accent)]'
              }`}
            >
              {cleanHeadingText(item.text)}
            </a>
          );
        })}
      </div>
    </nav>
  );
}

/** 移动端内嵌折叠目录：放在正文上方正常文档流中，不再占用右下角悬浮按钮 */
export function MobileArticleToc({ toc }: { toc: TocItem[] }) {
  if (!toc || toc.length === 0) return null;
  return (
    <details className="lg:hidden mb-8 rounded-md border border-[var(--card-border)] bg-[var(--paper-deep)] px-4 py-3">
      <summary className="cursor-pointer select-none text-sm font-bold text-[var(--ink)] flex items-center justify-between list-none">
        <span>本文目录</span>
        <span className="text-xs font-normal text-[var(--ink-faint)]">共 {toc.length} 节</span>
      </summary>
      <div className="mt-3 pt-3 border-t border-[var(--rule)] flex flex-col gap-2">
        {toc.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`text-[var(--ink-soft)] hover:text-[var(--accent)] leading-snug ${
              item.level >= 3 ? 'pl-4 text-xs' : 'text-[13px] font-medium text-[var(--ink)]'
            }`}
          >
            {cleanHeadingText(item.text)}
          </a>
        ))}
      </div>
    </details>
  );
}
