"use client";

import { useState, useMemo, useEffect } from 'react';
import { albums, Album } from '../../data/albums';
import { useEscapeClose } from '../../lib/use-escape-close';

const publicAlbums = albums.filter(album => !album.private);

export default function PhotoWallClient() {
  const [currentAlbum, setCurrentAlbum] = useState<Album | null>(null);
  const [lightbox, setLightbox] = useState<{ photos: { url: string; caption?: string }[]; index: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  useEscapeClose(!!lightbox, () => setLightbox(null));

  const stepLightbox = (delta: number) => {
    setLightbox(cur => cur ? { ...cur, index: (cur.index + delta + cur.photos.length) % cur.photos.length } : cur);
  };

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  useEffect(() => {
    const timer = setTimeout(() => setActiveQuery(searchQuery.trim().toLowerCase()), 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { matchedAlbums, matchedPhotos } = useMemo(() => {
    if (!activeQuery) return { matchedAlbums: publicAlbums, matchedPhotos: [] as ({ url: string; caption?: string } & { albumName: string })[] };
    const matchedAlbums = publicAlbums.filter(a => a.title.toLowerCase().includes(activeQuery) || a.description.toLowerCase().includes(activeQuery));
    const matchedPhotos = publicAlbums.flatMap(a => a.photos.map(p => ({ ...p, albumName: a.title }))).filter(p => p.caption?.toLowerCase().includes(activeQuery));
    return { matchedAlbums, matchedPhotos };
  }, [activeQuery]);

  const photoGridClass = 'columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4';
  const photoItemClass = 'break-inside-avoid block w-full relative group overflow-hidden rounded-[2px] border border-[var(--card-border)] bg-[var(--paper-deep)] cursor-zoom-in text-left p-0';

  return (
    <div className="min-h-screen relative pb-16">
      <div className="w-full max-w-5xl mx-auto pt-24 md:pt-28 px-4 sm:px-8 relative z-10">

        {!currentAlbum && (
          <div>
            <header className="pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="ed-label">光影集 · Photos</span>
                <h1 className="ed-title mt-3 text-4xl sm:text-5xl">照片墙</h1>
                <p className="mt-3 text-sm text-[var(--ink-soft)]">随手拍下的片段与光影 · 共 {publicAlbums.length} 辑</p>
              </div>
              <div className="flex items-center gap-2 border-b border-[var(--rule)] focus-within:border-[var(--accent)] py-1.5 w-full sm:w-64">
                <svg className="w-3.5 h-3.5 text-[var(--ink-faint)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text" placeholder="搜索相册或图注…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent outline-none text-xs text-[var(--ink)] placeholder-[var(--ink-faint)] font-sans"
                />
              </div>
            </header>
            <div className="h-[2px] bg-[var(--ink)] w-full" />

            <div className="mt-8">
              {activeQuery && matchedPhotos.length > 0 && (
                <section className="mb-12">
                  <p className="text-xs font-sans font-bold tracking-widest text-[var(--ink-soft)] mb-4">匹配的照片 ({matchedPhotos.length})</p>
                  <div className={photoGridClass}>
                    {matchedPhotos.map((photo, i) => (
                      <button key={`m-${i}`} type="button" onClick={() => setLightbox({ photos: matchedPhotos, index: i })} className={photoItemClass}>
                        <img src={photo.url} alt={photo.caption || ''} loading="lazy" className="w-full h-auto block" />
                        {photo.caption && <p className="mt-0 p-3 text-xs text-[var(--ink-soft)] text-left bg-[var(--card)]">{photo.caption}</p>}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {matchedAlbums.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {matchedAlbums.map((album) => (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => { setSearchQuery(''); setCurrentAlbum(album); }}
                      className="group text-left flex flex-col cursor-pointer"
                    >
                      <div className="w-full aspect-[4/3] overflow-hidden border border-[var(--card-border)] rounded-[2px] bg-[var(--paper-deep)]">
                        {album.cover ? (
                          <img src={album.cover} alt={album.title} loading="lazy" className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-90" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-[var(--ink-faint)]">暂无封面</div>
                        )}
                      </div>
                      <div className="mt-3 flex items-baseline justify-between gap-2 w-full">
                        <h2 className="text-lg font-black text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">{album.title}</h2>
                        <span className="font-mono text-xs text-[var(--ink-faint)] shrink-0">{album.date}</span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-soft)] line-clamp-2">{album.description}</p>
                      <span className="mt-2 text-[11px] font-sans text-[var(--accent)] font-medium">{album.photos.length} 张照片 · 展开查看 →</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-20 text-center border-b border-[var(--rule)]">
                  <p className="text-base font-bold text-[var(--ink)]">{activeQuery ? '没有找到相关照片或相册' : '还没有公开相册'}</p>
                  <p className="mt-2 text-xs text-[var(--ink-faint)]">{activeQuery ? '换个关键词再试试' : '整理好相册后会放到这里。'}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {currentAlbum && (
          <div>
            <header className="pb-5 border-b border-[var(--rule)]">
              <button onClick={() => setCurrentAlbum(null)} className="font-sans text-xs font-bold text-[var(--accent)] hover:underline underline-offset-4 mb-4">
                ← 返回照片墙
              </button>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h1 className="ed-title text-3xl sm:text-4xl">{currentAlbum.title}</h1>
                <span className="font-mono text-xs text-[var(--ink-faint)]">{currentAlbum.date} · {currentAlbum.photos.length} 张</span>
              </div>
              {currentAlbum.description && <p className="mt-3 text-sm text-[var(--ink-soft)]">{currentAlbum.description}</p>}
            </header>

            <div className={`mt-8 ${photoGridClass}`}>
              {currentAlbum.photos.map((photo, index) => (
                <figure key={`${photo.url}-${index}`} className="break-inside-avoid m-0">
                  <button type="button" onClick={() => setLightbox({ photos: currentAlbum.photos, index })} className={photoItemClass}>
                    <img src={photo.url} alt={photo.caption || ''} loading="lazy" className="w-full h-auto block" />
                  </button>
                  {photo.caption && <figcaption className="mt-2 text-xs text-[var(--ink-soft)] leading-relaxed">{photo.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        )}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-[100] bg-black/94 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setLightbox(null)}
          role="dialog" aria-modal="true" aria-label="照片预览"
        >
          <button
            onClick={(e) => { e.stopPropagation(); setLightbox(null); }} aria-label="关闭大图"
            className="absolute top-5 right-5 w-10 h-10 grid place-items-center text-white/70 hover:text-white z-10"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
          {lightbox.photos.length > 1 && (
            <>
              <button onClick={(e) => { e.stopPropagation(); stepLightbox(-1); }} aria-label="上一张" className="absolute left-3 sm:left-8 w-11 h-11 grid place-items-center rounded-full bg-white/10 text-white z-10">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              <button onClick={(e) => { e.stopPropagation(); stepLightbox(1); }} aria-label="下一张" className="absolute right-3 sm:right-8 w-11 h-11 grid place-items-center rounded-full bg-white/10 text-white z-10">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
            </>
          )}
          <img src={lightbox.photos[lightbox.index].url} alt={lightbox.photos[lightbox.index].caption || ''} className="max-w-full max-h-[80vh] object-contain" onClick={(e) => e.stopPropagation()} />
          <div className="absolute bottom-6 flex flex-col items-center gap-1 text-white/85 text-xs font-sans pointer-events-none">
            {lightbox.photos[lightbox.index].caption && <span>{lightbox.photos[lightbox.index].caption}</span>}
            <span className="font-mono opacity-70">{lightbox.index + 1} / {lightbox.photos.length}</span>
          </div>
        </div>
      )}
    </div>
  );
}
