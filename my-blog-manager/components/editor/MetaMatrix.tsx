"use client";

import React, { useState, KeyboardEvent } from 'react';
import { ImageIcon, Tag, FileText, X, Clock, Smile, Save, Send, Lock, Sparkles, BookOpen, Loader2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface Props {
  type: 'chatter' | 'about';
  tags: string[]; setTags: React.Dispatch<React.SetStateAction<string[]>>;
  cover: string; setCover: (val: string) => void;
  summary: string; setSummary: (val: string) => void;
  series: string; setSeries: (val: string) => void;
  seriesSuggestions: string[];
  mood?: string; setMood?: (val: string) => void;
  isPrivate?: boolean; setIsPrivate?: (val: boolean) => void;
  historyTags: string[];
  isLoadingTags: boolean;
  allHistoryMoods: string[];
  onSave: (isPublish: boolean) => void;
  isSaving: boolean;
  lastSaved: string | null;
  onOpenImageTool: () => void;
  onAiMetaClick: () => void;
  isAiMetaLoading: boolean;
}

// 分区小标题：不依赖组件状态，定义在模块作用域
const Label = ({ icon: Icon, text }: { icon: LucideIcon; text: string; color?: string }) => (
  <div className="flex items-center gap-2 mb-3 border-l-4 border-[var(--accent)] pl-3">
    <Icon size={14} className="text-[var(--ink-soft)]" />
    <span className="font-bold text-xs uppercase tracking-[0.14em] text-[var(--ink)]">{text}</span>
  </div>
);

export default function MetaMatrix({
  type, tags, setTags, cover, setCover, summary, setSummary,
  series, setSeries, seriesSuggestions,
  mood, setMood, isPrivate = false, setIsPrivate,
  historyTags, isLoadingTags, allHistoryMoods, onSave, isSaving, lastSaved, onOpenImageTool,
  onAiMetaClick, isAiMetaLoading
}: Props) {
  const [tagInput, setTagInput] = useState('');
  const [seriesInputFocus, setSeriesInputFocus] = useState(false);

  const handleAddTag = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && tagInput.trim() !== '') {
      e.preventDefault();
      const val = tagInput.trim().replace(/^#/, '');
      if (!tags.includes(val)) setTags([...tags, val]);
      setTagInput('');
    }
  };

  const filteredSeriesSuggestions = seriesSuggestions.filter(s => !series || s.includes(series));

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="shrink-0 p-6 pb-4 flex flex-col border-b border-[var(--rule)] bg-[var(--paper-deep)]/60">
        <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-[0.2em]">
          {type === 'about' ? '关于 · About Mode' : '杂谈 · Chatter Mode'}
        </span>
        <h2 className="mt-1 text-lg font-black text-[var(--ink)]">文章信息</h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-6 flex flex-col gap-8">

        {/* 1. 封面图区 */}
        <div className="flex flex-col">
          <Label icon={ImageIcon} text="封面 · Cover Image" />
          <div
            onClick={onOpenImageTool}
            className="w-full aspect-video rounded-md bg-[var(--paper-deep)] border-2 border-dashed border-[var(--rule)] hover:border-[var(--accent)] flex flex-col items-center justify-center cursor-pointer overflow-hidden relative group transition-colors mb-2"
          >
            {cover ? (
              <img src={cover} alt="cover" className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs text-[var(--ink-faint)]">点击上传封面 / 选择图床图片</span>
            )}
          </div>
          <input
            type="text" value={cover} onChange={(e) => setCover(e.target.value)} placeholder="或手动粘贴封面 URL…"
            className="w-full bg-transparent rounded-md px-3 py-2.5 text-xs text-[var(--ink)] border border-[var(--card-border)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* 2. 标签 */}
        {type !== 'about' && (
          <div className="flex flex-col">
            <Label icon={Tag} text="标签 · Tags" />
            <div className="flex flex-wrap gap-1.5 mb-2">
              {tags.map(t => (
                <span key={t} className="inline-flex items-center gap-1 text-xs font-sans px-2 py-1 rounded-sm border border-[var(--accent-soft)] text-[var(--accent)] bg-[color-mix(in_oklab,var(--accent)_8%,transparent)]">
                  {t}
                  <button onClick={() => setTags(tags.filter(x => x !== t))} className="hover:text-[var(--danger)]" aria-label={`移除标签 ${t}`}>
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
            <input
              type="text" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={handleAddTag}
              placeholder="输入标签后回车添加…"
              className="w-full bg-transparent rounded-md px-3 py-2 text-xs text-[var(--ink)] border border-[var(--card-border)] outline-none focus:border-[var(--accent)]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2 max-h-28 overflow-y-auto custom-scrollbar">
              {isLoadingTags ? (
                <span className="text-[11px] text-[var(--ink-faint)]">读取历史标签…</span>
              ) : historyTags.length > 0 ? (
                historyTags.filter(t => !tags.includes(t)).slice(0, 30).map(t => (
                  <button
                    key={t}
                    onClick={() => setTags([...tags, t])}
                    className="px-2 py-0.5 rounded-sm text-[11px] text-[var(--ink-soft)] border border-[var(--rule)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                  >
                    + {t}
                  </button>
                ))
              ) : (
                <span className="text-[11px] text-[var(--ink-faint)]">暂无历史标签，或点下方 AI 按钮自动生成</span>
              )}
            </div>
          </div>
        )}

        {/* 3. 系列合集 */}
        {type !== 'about' && (
          <div className="flex flex-col relative">
            <Label icon={BookOpen} text="所属系列（选填）· Series" />
            <input
              type="text" value={series} onChange={(e) => setSeries(e.target.value)}
              onFocus={() => setSeriesInputFocus(true)}
              onBlur={() => setTimeout(() => setSeriesInputFocus(false), 180)}
              placeholder="如：基础设施与 RAG（同系列文章自动串联）"
              className="w-full bg-transparent rounded-md px-3 py-2.5 text-xs text-[var(--ink)] border border-[var(--card-border)] outline-none focus:border-[var(--accent)]"
            />
            {seriesInputFocus && filteredSeriesSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 z-30 rounded-md border border-[var(--rule)] bg-[var(--paper)] shadow-md max-h-36 overflow-y-auto">
                {filteredSeriesSuggestions.map(s => (
                  <button
                    key={s} type="button"
                    onMouseDown={(e) => { e.preventDefault(); setSeries(s); setSeriesInputFocus(false); }}
                    className="block w-full text-left px-3 py-2 text-xs text-[var(--ink)] hover:bg-[var(--paper-deep)] hover:text-[var(--accent)]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. 心情 */}
        {type === 'chatter' && setMood && (
          <div className="flex flex-col">
            <Label icon={Smile} text="心情（选填）· Mood" />
            <input
              type="text" value={mood || ''} onChange={(e) => setMood(e.target.value)} placeholder="如：平静（默认只在元信息里显示小字）"
              className="w-full bg-transparent rounded-md px-3 py-2.5 text-xs text-[var(--ink)] border border-[var(--card-border)] outline-none focus:border-[var(--accent)] mb-2"
            />
            <div className="flex flex-wrap gap-1.5">
              {allHistoryMoods.map(h => (
                <button
                  key={h}
                  onClick={() => setMood(h)}
                  className={`px-2.5 py-1 rounded-sm text-[11px] border transition-colors ${
                    mood === h ? 'border-[var(--accent)] text-[var(--accent)] font-bold' : 'border-[var(--rule)] text-[var(--ink-soft)] hover:text-[var(--accent)]'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 5. 摘要 summary（修复原先写到 description 的断裂问题） */}
        {type !== 'about' && (
          <div className="flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 border-l-4 border-[var(--accent)] pl-3">
                <FileText size={14} className="text-[var(--ink-soft)]" />
                <span className="font-bold text-xs tracking-[0.14em] text-[var(--ink)]">摘要 · Summary</span>
              </div>
              <button
                type="button"
                onClick={onAiMetaClick}
                disabled={isAiMetaLoading}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline disabled:opacity-50"
              >
                {isAiMetaLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                AI 生成摘要/标签
              </button>
            </div>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="留空则在发布时自动生成摘要；手填后会优先显示在详情页提要、列表与首页中（除非正文大改超 20% 或清空）。"
              className="w-full bg-transparent rounded-md px-3 py-3 text-xs text-[var(--ink)] border border-[var(--card-border)] outline-none focus:border-[var(--accent)] resize-none leading-relaxed placeholder:text-[var(--ink-faint)]"
            />
          </div>
        )}

        {/* 6. 私密 */}
        {type !== 'about' && setIsPrivate && (
          <div className="flex flex-col">
            <Label icon={Lock} text="可见性 · Visibility" />
            <label className="flex items-center justify-between p-3 rounded-md border border-[var(--rule)] cursor-pointer hover:border-[var(--accent-soft)] transition-colors">
              <span className="text-xs font-bold text-[var(--ink-soft)]">仅自己可见（私密）</span>
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </label>
            <p className="mt-2 text-[11px] text-[var(--ink-faint)] leading-relaxed">
              私密文章在博客页面不显示，且默认不会推送到 GitHub 部署仓。
            </p>
          </div>
        )}
      </div>

      <div className="shrink-0 p-5 border-t border-[var(--rule)] bg-[var(--paper-deep)]/60 flex flex-col gap-3">
        <div className="flex items-center gap-2 text-[11px] text-[var(--ink-faint)]">
          <Clock size={12} />
          <span>{isSaving ? "正在保存…" : lastSaved ? `上次保存：${lastSaved}` : "尚未保存为草稿"}</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onSave(false)} disabled={isSaving}
            className="flex-1 py-3 rounded-md border border-[var(--card-border)] bg-[var(--paper)] text-[var(--ink)] text-xs font-bold hover:border-[var(--accent)] transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            <Save size={14} /> 存为草稿
          </button>
          <button
            onClick={() => onSave(true)} disabled={isSaving}
            className="flex-1 py-3 rounded-md bg-[var(--accent)] text-white text-xs font-bold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-1.5"
          >
            <Send size={14} /> 加入待保存
          </button>
        </div>
      </div>
    </div>
  );
}
