"use client";

import type { ReactNode } from 'react';

import { useMemo, useRef, useEffect } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { siteConfig } from '../siteConfig';
import Avatar from './Avatar';
import { parseSiteDate } from '../lib/datetime';

type ActivityRecord = {
  id: string;
  type: '杂谈' | '说说';
  title: string;
  date: string;
  url: string;
};

type ExtraProps = {
  /** 管理端可传入额外的头部按钮（如「编辑关于页」） */
  headerAction?: ReactNode;
  /** 管理端传入：说说条目点击后的跳转地址 */
  momentLinkOverride?: string;
};

export default function AboutClient({
  contentHtml,
  coverImage,
  activities,
  headerAction,
  momentLinkOverride,
}: {
  contentHtml: string;
  coverImage: string;
  activities: ActivityRecord[];
} & ExtraProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab') || 'intro';
  const heatmapScrollRef = useRef<HTMLDivElement>(null);

  const handleTabChange = (tab: string) => {
    router.push(`${pathname}?tab=${tab}`, { scroll: false });
  };

  useEffect(() => {
    if (activeTab !== 'activity') return;
    const timer = setTimeout(() => {
      const el = heatmapScrollRef.current;
      if (el) el.scrollLeft = el.scrollWidth;
    }, 120);
    return () => clearTimeout(timer);
  }, [activeTab]);

  const formatDateTime = (dateStr: string) => {
    const d = parseSiteDate(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  const getLocalDateKey = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };

  const { weeks, activityMap } = useMemo(() => {
    const today = new Date();
    const endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - 364);
    startDate.setDate(startDate.getDate() - startDate.getDay());

    const curr = new Date(startDate);
    const weeksArr: Date[][] = [];
    let currentWeek: Date[] = [];
    while (curr <= endDate) {
      currentWeek.push(new Date(curr));
      if (currentWeek.length === 7) { weeksArr.push(currentWeek); currentWeek = []; }
      curr.setDate(curr.getDate() + 1);
    }
    if (currentWeek.length) weeksArr.push(currentWeek);

    const map: Record<string, number> = {};
    activities.forEach(a => {
      const d = parseSiteDate(a.date);
      if (!isNaN(d.getTime())) {
        const k = getLocalDateKey(d);
        map[k] = (map[k] || 0) + 1;
      }
    });
    return { weeks: weeksArr, activityMap: map };
  }, [activities]);

  const getColorClass = (count: number) => {
    if (count === 0) return 'bg-[var(--paper-deep)] border border-[var(--rule)]';
    if (count === 1) return 'bg-[color-mix(in_oklab,var(--accent)_28%,var(--paper))]';
    if (count === 2) return 'bg-[color-mix(in_oklab,var(--accent)_52%,var(--paper))]';
    if (count === 3) return 'bg-[color-mix(in_oklab,var(--accent)_76%,var(--paper))]';
    return 'bg-[var(--accent)]';
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 relative">
      <header className="pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border border-[var(--rule)] shrink-0 bg-[var(--card)]">
              <Avatar src={siteConfig.avatarUrl} name={siteConfig.authorName} className="w-full h-full" />
            </div>
            <div>
              <span className="ed-label">关于 · About</span>
              <h1 className="ed-title mt-2 text-3xl sm:text-4xl">关于我</h1>
              <p className="mt-1 text-xs sm:text-sm text-[var(--ink-soft)]">{siteConfig.authorName} · {siteConfig.bio}</p>
            </div>
          </div>
          {headerAction}
        </div>

        {coverImage && (
          <div className="mt-6 w-full max-h-56 overflow-hidden rounded-[2px] border border-[var(--card-border)]">
            <img src={coverImage} alt="" className="w-full h-full max-h-56 object-cover" />
          </div>
        )}

        <div className="mt-6 flex items-center gap-6 border-b border-[var(--rule)]">
          <button
            onClick={() => handleTabChange('intro')}
            className={`pb-2.5 text-sm font-sans font-bold border-b-2 transition-colors ${activeTab === 'intro' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}
          >
            自我介绍
          </button>
          <button
            onClick={() => handleTabChange('activity')}
            className={`pb-2.5 text-sm font-sans font-bold border-b-2 transition-colors ${activeTab === 'activity' ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}
          >
            近期更新（{activities.length}）
          </button>
        </div>
      </header>

      {activeTab === 'intro' ? (
        <div className="prose prose-slate dark:prose-invert prose-base md:prose-lg max-w-none text-[var(--ink)] leading-[1.95]" dangerouslySetInnerHTML={{ __html: contentHtml }} />
      ) : (
        <div className="mt-4">
          <section className="pb-8 border-b border-[var(--rule)]">
            <p className="text-xs font-sans font-bold text-[var(--ink-soft)] mb-4">过去一年写作与更新热力 · 共 {activities.length} 条公开记录</p>
            <div className="flex gap-2">
              <div className="flex flex-col shrink-0">
                <div className="h-4 mb-1" />
                <div className="flex flex-col gap-[3px] text-[9px] font-mono text-[var(--ink-faint)]">
                  <div className="h-[11px] md:h-[12px]" />
                  <div className="h-[11px] md:h-[12px] flex items-center">一</div>
                  <div className="h-[11px] md:h-[12px]" />
                  <div className="h-[11px] md:h-[12px] flex items-center">三</div>
                  <div className="h-[11px] md:h-[12px]" />
                  <div className="h-[11px] md:h-[12px] flex items-center">五</div>
                  <div className="h-[11px] md:h-[12px]" />
                </div>
              </div>
              <div ref={heatmapScrollRef} className="flex-1 overflow-x-auto pb-3 custom-scrollbar">
                <div className="min-w-[640px]">
                  <div className="flex gap-[3px] text-[9px] font-mono text-[var(--ink-faint)] mb-1 h-4">
                    {weeks.map((week, idx) => {
                      const firstDay = week[0];
                      return (
                        <div key={idx} className="w-[11px] md:w-[12px] shrink-0 relative">
                          {firstDay.getDate() <= 7 && (
                            <span className="absolute left-0 whitespace-nowrap">{firstDay.getMonth() + 1}月</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-[3px]">
                    {weeks.map((week, i) => (
                      <div key={i} className="flex flex-col gap-[3px]">
                        {week.map((day, j) => {
                          const count = activityMap[getLocalDateKey(day)] || 0;
                          return (
                            <div
                              key={j}
                              title={`${getLocalDateKey(day)}: ${count} 条更新`}
                              className={`w-[11px] h-[11px] md:w-[12px] md:h-[12px] rounded-[2px] ${getColorClass(count)}`}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="mt-6">
            {activities.length === 0 ? (
              <p className="py-12 text-center text-sm text-[var(--ink-faint)]">暂无公开更新记录。</p>
            ) : (
              <div className="flex flex-col">
                {activities.slice(0, 50).map((act, idx) => (
                  <Link
                    key={`${act.id}-${idx}`}
                    href={act.type === '说说' ? (momentLinkOverride || '/moments') : act.url}
                    className="group py-3.5 border-b border-[var(--rule)] flex items-baseline justify-between gap-4 hover:text-[var(--accent)] transition-colors"
                  >
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="text-[11px] font-sans text-[var(--ink-faint)] shrink-0">{act.type}</span>
                      <span className="text-sm font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors truncate">{act.title}</span>
                    </div>
                    <span className="font-mono text-xs text-[var(--ink-faint)] shrink-0 hidden sm:inline">{formatDateTime(act.date)}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
