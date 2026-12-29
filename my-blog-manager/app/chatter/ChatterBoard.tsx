"use client";

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { siteConfig } from '../../siteConfig';
import { Plus, Pencil, Trash2, Search, Lock, ExternalLink, AlertTriangle } from 'lucide-react';
import { useToast } from '../../components/ToastProvider';
import { useEscapeClose } from '../../lib/use-escape-close';

type Chatter = {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  series?: string;
  summary?: string;
  mood?: string;
  cover?: string;
  isPrivate?: boolean;
  content: string;
};

export default function ChatterBoard({ chatters: initialChatters }: { chatters: Chatter[] }) {
  const [chatters, setChatters] = useState(initialChatters);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState('全部');
  const [showPrivateOnly, setShowPrivateOnly] = useState(false);
  const { showToast } = useToast();

  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; slug: string | null; title: string | null }>({
    isOpen: false, slug: null, title: null,
  });

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    chatters.forEach(c => c.tags?.forEach(t => tags.add(t)));
    return ['全部', ...Array.from(tags)];
  }, [chatters]);

  const filteredChatters = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return chatters.filter(chatter => {
      const matchSearch = !query || (chatter.title || '').toLowerCase().includes(query) || (chatter.content || '').toLowerCase().includes(query);
      const matchTag = activeTag === '全部' || chatter.tags?.includes(activeTag);
      const matchPriv = !showPrivateOnly || chatter.isPrivate;
      return matchSearch && matchTag && matchPriv;
    });
  }, [chatters, searchQuery, activeTag, showPrivateOnly]);

  const confirmDelete = async () => {
    if (!deleteModal.slug) return;
    const slug = deleteModal.slug;
    try {
      const configRes = await fetch(`/backend_config.json?t=${Date.now()}`);
      const config = await configRes.json();
      const res = await fetch(`http://127.0.0.1:${config.api_port}/api/drafts/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: slug }),
      });
      const data = await res.json();
      if (data.success) {
        showToast('已删除', 'success');
        setChatters(prev => prev.filter(c => c.slug !== slug));
      } else {
        showToast('删除失败：' + data.message, 'error');
      }
    } catch {
      showToast('连不上管理端后端，请确认它还在运行', 'error');
    } finally {
      setDeleteModal({ isOpen: false, slug: null, title: null });
    }
  };

  useEscapeClose(deleteModal.isOpen, () => setDeleteModal({ isOpen: false, slug: null, title: null }));

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 pt-24 md:pt-28 pb-16 relative z-10">
      <header className="pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="ed-label">内容管理 · Chatter</span>
          <h1 className="ed-title mt-3 text-4xl sm:text-5xl">{siteConfig.chatterTitle || '杂谈'}</h1>
          <p className="mt-3 text-sm text-[var(--ink-soft)]">共 {chatters.length} 篇（含 {chatters.filter(c => c.isPrivate).length} 篇私密）· 点击标题预览，右侧可直接编辑</p>
        </div>
        <Link href="/editor?type=chatter" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-sm hover:opacity-90 transition-opacity self-start sm:self-auto">
          <Plus size={14} /> 写杂谈
        </Link>
      </header>
      <div className="h-[2px] bg-[var(--ink)] w-full" />

      {/* 过滤栏：与博客列表同一骨架 */}
      <div className="mt-5 flex flex-col gap-4 border-b border-[var(--rule)] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 max-w-md flex-1 border-b border-[var(--rule)] focus-within:border-[var(--accent)] py-2">
            <Search size={14} className="text-[var(--ink-faint)] shrink-0" />
            <input
              type="text" placeholder="按标题或正文过滤…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent outline-none text-sm text-[var(--ink)] placeholder-[var(--ink-faint)] font-sans"
            />
            {searchQuery && <button onClick={() => setSearchQuery('')} className="text-xs text-[var(--ink-faint)] hover:text-[var(--accent)]">清空</button>}
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-sans text-[var(--ink-soft)] cursor-pointer">
            <input type="checkbox" checked={showPrivateOnly} onChange={(e) => setShowPrivateOnly(e.target.checked)} className="accent-[var(--accent)]" />
            只看私密文章
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {allTags.map(tag => {
            const active = activeTag === tag;
            return (
              <button
                key={tag} onClick={() => setActiveTag(tag)}
                className={`text-xs font-sans pb-1 transition-colors border-b-2 ${active ? 'border-[var(--accent)] text-[var(--accent)] font-bold' : 'border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}
              >
                {tag === '全部' ? `全部（${chatters.length}）` : `# ${tag}`}
              </button>
            );
          })}
        </div>
      </div>

      {filteredChatters.length === 0 ? (
        <div className="py-20 text-center border-b border-[var(--rule)] text-sm text-[var(--ink-faint)]">没有匹配的杂谈记录。</div>
      ) : (
        <div className="mt-4 flex flex-col">
          {filteredChatters.map(c => (
            <div
              key={c.slug}
              className="group py-4 border-b border-[var(--rule)] grid grid-cols-1 sm:grid-cols-[76px_minmax(0,1fr)_auto] gap-2 sm:gap-5 items-baseline hover:bg-[color-mix(in_oklab,var(--paper-deep)_55%,transparent)] transition-colors sm:-mx-3 sm:px-3"
            >
              <span className="font-mono text-xs text-[var(--ink-faint)]">{c.date.split(' ')[0].slice(5).replace('-', '.')}</span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/chatter/${c.slug}`} className="text-base sm:text-lg font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug">
                    {c.title || '无标题'}
                  </Link>
                  {c.isPrivate && (
                    <span className="inline-flex items-center gap-1 font-sans text-[10px] px-1.5 py-0.5 rounded-[2px] border border-[var(--accent-soft)] text-[var(--accent)]">
                      <Lock size={10} /> 私密
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[13px] text-[var(--ink-soft)] leading-relaxed line-clamp-2">{c.summary || c.content}</p>
                <div className="mt-2 flex flex-wrap gap-x-3 text-[11px] font-sans text-[var(--accent)]">
                  {c.series && <span className="text-[var(--ink-faint)]">[{c.series}]</span>}
                  {c.tags?.map(t => <span key={t}># {t}</span>)}
                </div>
              </div>

              <div className="flex items-center gap-1 sm:justify-self-end">
                <Link
                  href={`/editor?id=${c.slug}&type=chatter`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm text-xs font-sans text-[var(--accent)] hover:bg-[color-mix(in_oklab,var(--accent)_10%,transparent)] transition-colors"
                  title="在编辑器中修改"
                >
                  <Pencil size={12} /> 编辑
                </Link>
                <Link
                  href={`/chatter/${c.slug}`}
                  className="inline-flex items-center px-2 py-1.5 rounded-sm text-xs text-[var(--ink-faint)] hover:text-[var(--accent)] transition-colors"
                  title="查看预览"
                  aria-label="查看预览"
                >
                  <ExternalLink size={13} />
                </Link>
                <button
                  onClick={() => setDeleteModal({ isOpen: true, slug: c.slug, title: c.title || '无标题' })}
                  className="inline-flex items-center px-2 py-1.5 rounded-sm text-xs text-[var(--ink-faint)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                  title="删除文章"
                  aria-label="删除文章"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 删除确认弹窗（保留原有逻辑，去大圆角） */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDeleteModal({ isOpen: false, slug: null, title: null })} />
          <div className="relative w-full max-w-sm paper-card-strong rounded-md border border-[var(--card-border)] p-6 shadow-xl">
            <div className="flex items-center gap-2 text-[var(--danger)] mb-3">
              <AlertTriangle size={18} />
              <h3 className="text-base font-black">确认删除这篇杂谈？</h3>
            </div>
            <p className="text-sm text-[var(--ink-soft)] leading-relaxed mb-6">
              即将永久删除 <strong className="text-[var(--ink)]">《{deleteModal.title}》</strong> 的本地 Markdown 文件，此操作不可恢复。
            </p>
            <div className="flex justify-end gap-2 font-sans text-xs font-bold">
              <button onClick={() => setDeleteModal({ isOpen: false, slug: null, title: null })} className="px-4 py-2 rounded-sm border border-[var(--card-border)] text-[var(--ink-soft)]">取消</button>
              <button onClick={confirmDelete} className="px-4 py-2 rounded-sm bg-[var(--danger)] text-white">确认删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
