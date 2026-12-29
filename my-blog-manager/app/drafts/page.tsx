"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ToastProvider, useToast } from '../../components/ToastProvider';
import { AlertTriangle, Search, Sparkles, Pencil, Trash2 } from 'lucide-react';
import { useEscapeClose } from '../../lib/use-escape-close';

function DraftsContent() {
  const { showToast } = useToast();
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; id: string | null; title: string | null }>({
    isOpen: false, id: null, title: null,
  });

  const fetchDrafts = async () => {
    setIsLoading(true);
    try {
      const configRes = await fetch(`/backend_config.json?t=${Date.now()}`);
      const configData = await configRes.json();
      const res = await fetch(`http://127.0.0.1:${configData.api_port}/api/drafts/list`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.drafts)) {
        setDrafts(data.drafts);
        setLoadError(null);
      } else {
        setDrafts([]);
        setLoadError(data.message || '后端读取草稿失败');
      }
    } catch {
      setDrafts([]);
      setLoadError('无法连接到后端服务');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchDrafts(); }, []);

  const confirmDelete = async () => {
    if (!deleteModal.id) return;
    const id = deleteModal.id;
    try {
      const configRes = await fetch(`/backend_config.json?t=${Date.now()}`);
      const configData = await configRes.json();
      const res = await fetch(`http://127.0.0.1:${configData.api_port}/api/drafts/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (data.success) {
        showToast('已删除', 'success');
        setDrafts(prev => prev.filter(d => d.id !== id));
      } else {
        showToast(`删除失败：${data.message}`, 'error');
      }
    } catch {
      showToast('连不上管理端后端', 'error');
    } finally {
      setDeleteModal({ isOpen: false, id: null, title: null });
    }
  };

  const cleanPreview = (raw?: string) => {
    if (!raw) return '还没有内容';
    return raw
      .replace(/<[^>]+>/g, ' ')
      .replace(/[#>*_`~\[\]]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || '还没有内容';
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return '';
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  const filteredDrafts = drafts.filter(d =>
    (d.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (d.contentPreview || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEscapeClose(deleteModal.isOpen, () => setDeleteModal({ isOpen: false, id: null, title: null }));

  return (
    <div className="min-h-screen relative pb-16">
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 pt-24 md:pt-28 relative z-10">
        <header className="pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="ed-label">草稿箱 · Drafts</span>
            <h1 className="ed-title mt-3 text-4xl sm:text-5xl">创作草稿箱</h1>
            <p className="mt-3 text-sm text-[var(--ink-soft)] flex items-center gap-1.5">
              <Sparkles size={13} className="text-[var(--accent)]" /> 未发布的杂谈草稿 · 共 {drafts.length} 份
            </p>
          </div>
          <Link href="/editor?id=new&type=chatter" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-sm hover:opacity-90 transition-opacity self-start sm:self-auto">
            <Sparkles size={14} /> 新建草稿
          </Link>
        </header>
        <div className="h-[2px] bg-[var(--ink)] w-full" />

        <div className="mt-5 pb-5 border-b border-[var(--rule)] max-w-md">
          <div className="flex items-center gap-3 border-b border-[var(--rule)] focus-within:border-[var(--accent)] py-2">
            <Search size={14} className="text-[var(--ink-faint)]" />
            <input
              type="text" placeholder="搜索草稿标题或预览内容…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent outline-none text-sm text-[var(--ink)] placeholder-[var(--ink-faint)] font-sans"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-sm text-[var(--ink-faint)]">正在加载草稿…</div>
        ) : loadError ? (
          <div className="py-16 text-center text-sm text-[var(--danger)]">草稿读取失败：{loadError}</div>
        ) : filteredDrafts.length === 0 ? (
          <div className="py-20 text-center border-b border-[var(--rule)] text-sm text-[var(--ink-soft)]">
            {drafts.length === 0 ? '还没有草稿。写杂谈时点「存为草稿」就会保存在这里。' : '没有找到匹配的草稿。'}
          </div>
        ) : (
          <div className="mt-4 flex flex-col">
            {filteredDrafts.map(d => (
              <div key={d.id} className="group py-4 border-b border-[var(--rule)] grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3 items-baseline hover:bg-[color-mix(in_oklab,var(--paper-deep)_55%,transparent)] transition-colors sm:-mx-3 sm:px-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-sans font-bold text-[var(--accent)] border border-[var(--accent-soft)] rounded-[2px] px-1.5 py-0.5">草稿</span>
                    <Link href={`/editor?id=${encodeURIComponent(d.id)}`} className="text-base sm:text-lg font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors truncate">
                      {d.title || '无标题草稿'}
                    </Link>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--ink-soft)] line-clamp-2 leading-relaxed">{cleanPreview(d.contentPreview)}</p>
                </div>
                <div className="flex items-center gap-3 sm:justify-end font-sans text-xs">
                  <span className="font-mono text-[11px] text-[var(--ink-faint)]">{formatDate(d.lastModified)}</span>
                  <Link href={`/editor?id=${encodeURIComponent(d.id)}`} className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline underline-offset-4 font-bold">
                    <Pencil size={12} /> 继续写
                  </Link>
                  <button
                    onClick={() => setDeleteModal({ isOpen: true, id: d.id, title: d.title || '无标题草稿' })}
                    className="inline-flex items-center px-1.5 py-1 text-[var(--ink-faint)] hover:text-[var(--danger)] transition-colors"
                    title="删除草稿" aria-label="删除草稿"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteModal({ isOpen: false, id: null, title: null })} />
          <div className="relative w-full max-w-sm paper-card-strong rounded-md border border-[var(--card-border)] p-6 shadow-xl">
            <div className="flex items-center gap-2 text-[var(--danger)] mb-3">
              <AlertTriangle size={18} />
              <h3 className="text-base font-black">删除这篇草稿？</h3>
            </div>
            <p className="text-sm text-[var(--ink-soft)] leading-relaxed mb-6">
              即将永久删除草稿 <strong className="text-[var(--ink)]">「{deleteModal.title}」</strong>，此操作不可撤销。
            </p>
            <div className="flex justify-end gap-2 font-sans text-xs font-bold">
              <button onClick={() => setDeleteModal({ isOpen: false, id: null, title: null })} className="px-4 py-2 rounded-sm border border-[var(--card-border)] text-[var(--ink-soft)]">取消</button>
              <button onClick={confirmDelete} className="px-4 py-2 rounded-sm bg-[var(--danger)] text-white">删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface DraftItem {
  id: string;
  title: string;
  lastModified: number;
  contentPreview?: string;
}

export default function DraftsPage() {
  return (
    <ToastProvider>
      <DraftsContent />
    </ToastProvider>
  );
}
