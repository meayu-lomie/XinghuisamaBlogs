"use client";

import { useEffect, useRef, useState } from 'react';

type IndexItem = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  readingMinutes: number;
  tags: string[];
};

/**
 * 正文内指向本站其他杂谈的链接：桌面鼠标悬停 280ms 弹出纸面摘要小卡（Gwern 式轻量预览）。
 * 仅绑定 #article-content 内 href 以 /chatter/ 开头且指向公开索引的链接，不影响外链与手机点击。
 */
export default function LinkPreviewCard({ containerId = 'article-content' }: { containerId?: string }) {
  const [active, setActive] = useState<{ item: IndexItem; top: number; left: number } | null>(null);
  const cacheRef = useRef<Map<string, IndexItem> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isFinePointer) return;

    const container = document.getElementById(containerId);
    if (!container) return;

    const ensureIndex = async () => {
      if (cacheRef.current) return cacheRef.current;
      const res = await fetch('/api/chatter-index');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const map = new Map<string, IndexItem>();
      for (const it of (data.items || []) as IndexItem[]) map.set(it.slug, it);
      cacheRef.current = map;
      return map;
    };

    const onOver = (e: Event) => {
      const target = (e.target as HTMLElement)?.closest?.('a');
      if (!target || !container.contains(target)) return;
      const href = target.getAttribute('href') || '';
      const m = href.match(/^\/chatter\/([^/?#]+)$/);
      if (!m) return;
      const slug = decodeURIComponent(m[1]);

      if (timerRef.current) clearTimeout(timerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);

      timerRef.current = setTimeout(async () => {
        try {
          const map = await ensureIndex();
          const item = map.get(slug);
          if (!item) return; // 不在公开索引里（如私密文章）绝不弹出预览
          const rect = target.getBoundingClientRect();
          const cardW = Math.min(340, window.innerWidth - 32);
          const left = Math.max(16, Math.min(window.innerWidth - cardW - 16, rect.left));
          const top = rect.bottom + 10;
          setActive({ item, top, left });
        } catch {
          // 索引拉取失败时静默不显示，不影响链接本身
        }
      }, 280);
    };

    const onOut = (e: Event) => {
      const related = (e as MouseEvent).relatedTarget as HTMLElement | null;
      if (related && (related.closest?.('a') || (cardRef.current && cardRef.current.contains(related)))) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      hideTimerRef.current = setTimeout(() => setActive(null), 160);
    };

    container.addEventListener('mouseover', onOver);
    container.addEventListener('mouseout', onOut);

    const onScroll = () => { setActive(null); };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      container.removeEventListener('mouseover', onOver);
      container.removeEventListener('mouseout', onOut);
      window.removeEventListener('scroll', onScroll);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [containerId]);

  if (!active) return null;

  return (
    <div
      ref={cardRef}
      role="tooltip"
      onMouseEnter={() => { if (hideTimerRef.current) clearTimeout(hideTimerRef.current); }}
      onMouseLeave={() => setActive(null)}
      style={{ top: active.top, left: active.left, maxWidth: 'min(340px, calc(100vw - 32px))' }}
      className="fixed z-[110] w-[340px] rounded-md border border-[var(--rule)] bg-[var(--paper)] shadow-lg p-4 font-sans"
    >
      <div className="flex items-center justify-between text-[10px] font-bold tracking-widest text-[var(--accent)] mb-1.5">
        <span>站内杂谈 · PREVIEW</span>
        <span className="font-mono font-normal text-[var(--ink-faint)]">{active.item.date}</span>
      </div>
      <p className="text-sm font-black text-[var(--ink)] leading-snug mb-2">{active.item.title}</p>
      <p className="text-xs text-[var(--ink-soft)] leading-relaxed line-clamp-3 font-normal">{active.item.summary}</p>
      <div className="mt-2.5 pt-2 border-t border-[var(--rule)] flex items-center justify-between text-[10px] text-[var(--ink-faint)]">
        <span>约 {active.item.readingMinutes} 分钟</span>
        <span className="text-[var(--accent)] font-medium">点击阅读全文 →</span>
      </div>
    </div>
  );
}
