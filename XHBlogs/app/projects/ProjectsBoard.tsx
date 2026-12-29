"use client";

import { useState, useMemo } from 'react';
import BackButton from '../../components/BackButton';
import { projectsData } from '../../data/projects';

export default function ProjectsBoard() {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projectsData;
    return projectsData.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.tags.some(tag => tag.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 pt-24 md:pt-28 pb-16 relative z-10">
      <header className="pb-5">
        <div className="flex items-center justify-between mb-3">
          <span className="ed-label">作品目录 · Projects</span>
          <BackButton />
        </div>
        <h1 className="ed-title text-4xl sm:text-5xl">项目</h1>
        <p className="mt-3 text-sm text-[var(--ink-soft)]">我写过的开源项目与小工具 · 共 {projectsData.length} 个</p>
      </header>
      <div className="h-[2px] bg-[var(--ink)] w-full" />

      <div className="mt-5 pb-5 border-b border-[var(--rule)] max-w-md">
        <div className="flex items-center gap-3 border-b border-[var(--rule)] focus-within:border-[var(--accent)] py-2">
          <svg className="w-4 h-4 text-[var(--ink-faint)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="按名称、简介或技术栈过滤…"
            className="w-full bg-transparent outline-none text-sm text-[var(--ink)] placeholder-[var(--ink-faint)] font-sans"
          />
          {searchQuery && <button onClick={() => setSearchQuery('')} className="text-xs text-[var(--ink-faint)] hover:text-[var(--accent)]">清空</button>}
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <div className="py-20 text-center border-b border-[var(--rule)] text-sm text-[var(--ink-soft)]">
          没有找到与「{searchQuery}」匹配的项目。
        </div>
      ) : (
        <div className="mt-4 flex flex-col">
          {filteredProjects.map(p => (
            <a
              key={p.id}
              href={p.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group py-6 border-b border-[var(--rule)] grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3 sm:gap-8 items-start transition-colors hover:bg-[color-mix(in_oklab,var(--paper-deep)_55%,transparent)] sm:-mx-3 sm:px-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-black text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">{p.name}</h2>
                  <svg className="w-4 h-4 text-[var(--ink-faint)] group-hover:text-[var(--accent)] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)] max-w-2xl">{p.description}</p>
                {p.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-sans text-[var(--accent)]">
                    {p.tags.map(t => <span key={t}># {t}</span>)}
                  </div>
                )}
              </div>
              <span className="hidden sm:inline font-mono text-xs text-[var(--ink-faint)] pt-2 group-hover:text-[var(--accent)]">GitHub ↗</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
