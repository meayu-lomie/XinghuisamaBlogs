"use client";

import type { TimelinePost } from '../lib/content-types';
import { Link } from 'next-view-transitions';

export type TimelineNodeProps = {
  post: TimelinePost;
  index: number;
  /** 管理端可传入：为 true 时让点击跳到指定编辑地址，并显示私密徽标 */
  isPrivate?: boolean;
  hrefOverride?: string;
};

/** 编年横线条目：左日期右标题摘要，无任何卡片外壳与阴影 */
export default function TimelineNode({ post, isPrivate, hrefOverride }: TimelineNodeProps) {
  const href = hrefOverride || `/chatter/${post.slug}`;
  return (
    <Link
      href={href}
      className="group py-4 border-b border-[var(--rule)] grid grid-cols-1 sm:grid-cols-[86px_minmax(0,1fr)] gap-1.5 sm:gap-5 items-baseline transition-colors hover:bg-[color-mix(in_oklab,var(--paper-deep)_55%,transparent)] sm:-mx-3 sm:px-3"
    >
      <div className="flex items-center gap-2 font-mono text-xs text-[var(--ink-faint)]">
        <span>{post.date.split(' ')[0].slice(5).replace('-', '.')}</span>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base sm:text-lg font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug">
            {post.title}
          </h3>
          {isPrivate && (
            <span className="font-sans text-[10px] px-1.5 py-0.5 rounded-[2px] border border-[var(--accent-soft)] text-[var(--accent)]">私密</span>
          )}
        </div>
        {post.description && (
          <p className="mt-1.5 text-[13px] text-[var(--ink-soft)] leading-relaxed line-clamp-2">{post.description}</p>
        )}
      </div>
    </Link>
  );
}
