"use client";

import type { MomentListItem } from '../../lib/content-types';
import { useState, useMemo, useEffect } from 'react';
import { MapPin, ChevronLeft, ChevronRight, X, Search } from 'lucide-react';
import { useEscapeClose } from '../../lib/use-escape-close';
import { parseSiteDate } from '../../lib/datetime';

function formatMomentTime(dateStr: string) {
  const d = parseSiteDate(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function MomentList({ moments, authorName }: { moments: MomentListItem[]; authorName: string; avatarUrl: string }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
  const [selectedYear, setSelectedYear] = useState<string>('全部');
  const [selectedLocation, setSelectedLocation] = useState<string>('');

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    (moments || []).forEach((m) => {
      const y = String(m.date || '').slice(0, 4);
      if (/^\d{4}$/.test(y)) set.add(y);
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [moments]);

  const availableLocations = useMemo(() => {
    const counts: Record<string, number> = {};
    (moments || []).forEach((m) => {
      const loc = (m.location || '').trim();
      if (loc) counts[loc] = (counts[loc] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([location, count]) => ({ location, count }));
  }, [moments]);

  const processedMoments = useMemo(() => {
    let result = moments ? [...moments] : [];
    if (selectedYear !== '全部') result = result.filter(m => (m.date || '').startsWith(selectedYear));
    if (selectedLocation) result = result.filter(m => (m.location || '').trim() === selectedLocation);
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(m => (m.content || '').toLowerCase().includes(q) || (m.location || '').toLowerCase().includes(q));
    }
    result.sort((a, b) => {
      const diff = parseSiteDate(b.date).getTime() - parseSiteDate(a.date).getTime();
      return sortOrder === 'desc' ? diff : -diff;
    });
    return result;
  }, [moments, searchQuery, sortOrder, selectedYear, selectedLocation]);

  useEscapeClose(!!lightbox, () => setLightbox(null));

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); setLightbox(cur => cur ? { ...cur, index: (cur.index - 1 + cur.images.length) % cur.images.length } : cur); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setLightbox(cur => cur ? { ...cur, index: (cur.index + 1) % cur.images.length } : cur); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const renderImages = (images: string[]) => {
    if (!images || images.length === 0) return null;
    const count = images.length;
    if (count === 1) {
      return (
        <div className="mt-4 flex justify-start">
          <button
            type="button"
            onClick={() => setLightbox({ images, index: 0 })}
            className="max-w-full sm:max-w-[360px] overflow-hidden rounded-[2px] border border-[var(--card-border)] cursor-zoom-in"
          >
            <img loading="lazy" decoding="async" src={images[0]} alt="" className="w-full h-auto max-h-[380px] object-cover" />
          </button>
        </div>
      );
    }
    const cols = count === 4 || count === 2 ? 2 : 3;
    return (
      <div className="mt-4 grid gap-2 max-w-[420px]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {images.slice(0, 9).map((src, idx) => {
          const isLast = idx === 8 && count > 9;
          return (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => setLightbox({ images, index: idx })}
              className="relative aspect-square overflow-hidden rounded-[2px] border border-[var(--card-border)] bg-[var(--paper-deep)] cursor-zoom-in"
            >
              <img loading="lazy" decoding="async" src={src} alt="" className="w-full h-full object-cover" />
              {isLast && <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-white font-bold text-lg">+{count - 9}</span>}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-24 md:pt-28 pb-16 relative z-10">
      <header className="pb-5">
        <span className="ed-label">说说 · Moments</span>
        <h1 className="ed-title mt-3 text-4xl sm:text-5xl">说说</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">随手记下的日常与片段 · 共 {moments.length} 条</p>
      </header>
      <div className="h-[2px] bg-[var(--ink)] w-full" />

      {/* 过滤区：细线输入框 + 文字按钮，去卡片 */}
      <div className="mt-5 pb-5 border-b border-[var(--rule)] flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 border-b border-[var(--rule)] focus-within:border-[var(--accent)] py-1.5 w-full sm:max-w-sm">
            <Search size={14} className="text-[var(--ink-faint)]" />
            <input
              type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索说说或地点…"
              className="w-full bg-transparent outline-none text-sm text-[var(--ink)] placeholder-[var(--ink-faint)] font-sans"
            />
            {searchQuery && <button onClick={() => setSearchQuery('')} className="text-xs text-[var(--ink-faint)] hover:text-[var(--accent)]">清空</button>}
          </div>
          <div className="flex items-center gap-4 font-sans text-xs">
            <button onClick={() => setSortOrder('desc')} className={`pb-0.5 border-b-2 ${sortOrder === 'desc' ? 'border-[var(--accent)] text-[var(--accent)] font-bold' : 'border-transparent text-[var(--ink-soft)]'}`}>最新在前</button>
            <button onClick={() => setSortOrder('asc')} className={`pb-0.5 border-b-2 ${sortOrder === 'asc' ? 'border-[var(--accent)] text-[var(--accent)] font-bold' : 'border-transparent text-[var(--ink-soft)]'}`}>最早在前</button>
          </div>
        </div>

        {availableYears.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-sans">
            <span className="text-[var(--ink-faint)]">年份</span>
            <button onClick={() => setSelectedYear('全部')} className={`${selectedYear === '全部' ? 'text-[var(--accent)] font-bold underline underline-offset-4' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}>全部</button>
            {availableYears.map(yr => (
              <button key={yr} onClick={() => setSelectedYear(yr)} className={`${selectedYear === yr ? 'text-[var(--accent)] font-bold underline underline-offset-4' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}>{yr}</button>
            ))}
          </div>
        )}

        {availableLocations.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-sans">
            <span className="text-[var(--ink-faint)] mr-1 flex items-center gap-1"><MapPin size={11} /> 足迹</span>
            {availableLocations.slice(0, 10).map(loc => (
              <button
                key={loc.location}
                onClick={() => setSelectedLocation(selectedLocation === loc.location ? '' : loc.location)}
                className={`px-2 py-0.5 rounded-[2px] border transition-colors ${selectedLocation === loc.location ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[var(--rule)] text-[var(--ink-soft)] hover:border-[var(--accent)]'}`}
              >
                {loc.location} ({loc.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 短讯流：左侧细竖线 + 时间戳 + 正文 */}
      {processedMoments.length > 0 ? (
        <div className="mt-8 flex flex-col border-l border-[var(--rule)] pl-5 sm:pl-8">
          {processedMoments.map(m => (
            <article key={m.id} id={m.id} className="relative pb-9 last:pb-0">
              <span className="absolute -left-[24px] sm:-left-[36px] top-1.5 w-2 h-2 bg-[var(--paper)] border-[1.5px] border-[var(--accent)] rounded-full" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[var(--ink-faint)] mb-2.5">
                <time>{formatMomentTime(m.date)}</time>
                <span className="text-[var(--ink-soft)] font-sans text-[11px]">by {authorName}</span>
              </div>
              <p className="text-[15.5px] leading-[1.85] text-[var(--ink)] whitespace-pre-wrap break-words font-normal">{m.content}</p>
              {renderImages(m.images || [])}
              {m.location && (
                <button
                  type="button"
                  onClick={() => setSelectedLocation(selectedLocation === m.location ? '' : (m.location || ''))}
                  className={`mt-3 inline-flex items-center gap-1 text-xs font-sans hover:text-[var(--accent)] ${selectedLocation === m.location ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-faint)]'}`}
                >
                  <MapPin size={11} /> {m.location}
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="py-20 text-center border-b border-[var(--rule)]">
          <p className="text-base font-bold text-[var(--ink)]">{searchQuery ? '没有找到匹配的说说' : '这里还很安静，日常片段正在慢慢写。'}</p>
        </div>
      )}

      {/* 灯箱保留 */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[9999] bg-black/92 flex items-center justify-center cursor-pointer"
          onClick={() => setLightbox(null)}
          role="dialog" aria-modal="true" aria-label="图片预览"
        >
          <button aria-label="关闭" onClick={() => setLightbox(null)} className="absolute top-5 right-5 w-10 h-10 grid place-items-center text-white/70 hover:text-white z-10">
            <X size={22} />
          </button>
          {lightbox.images.length > 1 && (
            <>
              <button
                aria-label="上一张"
                onClick={(e) => { e.stopPropagation(); setLightbox(cur => cur ? { ...cur, index: (cur.index - 1 + cur.images.length) % cur.images.length } : cur); }}
                className="absolute left-3 sm:left-8 w-11 h-11 grid place-items-center bg-white/10 text-white rounded-full z-10"
              ><ChevronLeft size={22} /></button>
              <button
                aria-label="下一张"
                onClick={(e) => { e.stopPropagation(); setLightbox(cur => cur ? { ...cur, index: (cur.index + 1) % cur.images.length } : cur); }}
                className="absolute right-3 sm:right-8 w-11 h-11 grid place-items-center bg-white/10 text-white rounded-full z-10"
              ><ChevronRight size={22} /></button>
            </>
          )}
          <img src={lightbox.images[lightbox.index]} alt="" className="max-w-[90vw] max-h-[84vh] object-contain pointer-events-auto" onClick={(e) => e.stopPropagation()} />
          <span className="absolute bottom-6 text-white/80 font-mono text-xs">{lightbox.index + 1} / {lightbox.images.length}</span>
        </div>
      )}
    </div>
  );
}
