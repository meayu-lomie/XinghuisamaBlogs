import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { Link } from 'next-view-transitions';
import { siteConfig } from '../siteConfig';
import { excerpt } from '../lib/excerpt';
import { albums } from '../data/albums';
import Avatar from '../components/Avatar';

type HomePost = {
  slug: string;
  title: string;
  dateShort: string;
  dateRaw: string;
  summary: string;
  tags: string[];
  readingMinutes: number;
  cover: string;
};

type HomeMoment = {
  id: string;
  dateShort: string;
  location: string;
  content: string;
};

function readChatters(): HomePost[] {
  const dir = path.join(process.cwd(), 'chatters');
  try {
    if (!fs.existsSync(dir)) return [];
    const items: (HomePost | null)[] = fs.readdirSync(dir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => {
        const { data, content } = matter(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (data.private) return null;
        const plain = content.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' ');
        const charCount = plain.replace(/\s/g, '').length;
        const rawDate = String(data.date || '1970-01-01');
        const summaryText = typeof data.summary === 'string' && data.summary.trim()
          ? data.summary.trim()
          : excerpt(typeof data.description === 'string' && data.description.trim() ? data.description : content, 90);
        return {
          slug: f.replace(/\.md$/, ''),
          title: data.title || '无标题',
          dateShort: rawDate.split(' ')[0].replace(/-/g, '.'),
          dateRaw: rawDate,
          summary: summaryText,
          tags: Array.isArray(data.tags) ? data.tags : [],
          readingMinutes: Math.max(1, Math.ceil(charCount / 300)),
          cover: data.cover || siteConfig.defaultPostCover || '',
        };
      });
    return items
      .filter((p): p is HomePost => Boolean(p))
      .sort((a, b) => {
        const diff = new Date(b.dateRaw).getTime() - new Date(a.dateRaw).getTime();
        return diff !== 0 ? diff : b.slug.localeCompare(a.slug);
      });
  } catch {
    return [];
  }
}

function readMoments(): HomeMoment[] {
  const dir = path.join(process.cwd(), 'moments');
  try {
    if (!fs.existsSync(dir)) return [];
    const items: (HomeMoment & { raw: string } | null)[] = fs.readdirSync(dir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => {
        const { data, content } = matter(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (data.private) return null;
        const rawDate = String(data.date || '');
        const clean = content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return {
          id: f.replace(/\.md$/, ''),
          raw: rawDate,
          dateShort: rawDate.slice(0, 16).replace(/-/g, '.'),
          location: data.location || '',
          content: clean,
        };
      });
    return items
      .filter((m): m is HomeMoment & { raw: string } => Boolean(m))
      .sort((a, b) => b.raw.localeCompare(a.raw))
      .slice(0, 3)
      .map(({ id, dateShort, location, content }) => ({ id, dateShort, location, content }));
  } catch {
    return [];
  }
}

export default function Home() {
  const chatters = readChatters();
  const moments = readMoments();

  // 卷首题图：优先选最新一篇「有封面」的杂谈（只用该文自己的封面，不拿别篇封面冒充）
  const featured = chatters.find((p) => p.cover) || chatters[0] || null;
  const rest = featured ? chatters.filter((p) => p.slug !== featured.slug) : [];
  const secondary = rest.slice(0, 3);
  const volumeYear = (chatters[0]?.dateShort.slice(0, 4)) || String(new Date().getFullYear());

  const publicAlbums = albums.filter((a) => !a.private);
  const photoThumbs = publicAlbums
    .flatMap((a) => (a.photos || []).map((p) => (typeof p === 'string' ? p : p.url || '')))
    .filter(Boolean)
    .slice(0, 3);

  const githubUrl = siteConfig.social?.github || '';
  const emailHref = siteConfig.social?.email ? `mailto:${siteConfig.social.email}` : '';

  return (
    <div className="min-h-screen relative pb-16">
      <div className="w-full max-w-[1160px] mx-auto mt-20 md:mt-24 px-4 sm:px-8 relative z-10">

        {/* 卷首刊头 */}
        <header className="text-center py-4 sm:py-6">
          <div className="flex items-center justify-center gap-4 font-sans text-[10px] font-bold tracking-[0.24em] text-[var(--ink-soft)]">
            <span className="h-px w-14 sm:w-24 bg-[var(--rule)]" aria-hidden="true" />
            <span>纸面手记 · VOL. {volumeYear}</span>
            <span className="h-px w-14 sm:w-24 bg-[var(--rule)]" aria-hidden="true" />
          </div>
          <h1 className="ed-title mt-4 text-4xl sm:text-5xl md:text-[52px] tracking-[0.04em]">{siteConfig.title}</h1>
          <p className="mt-3 text-sm tracking-[0.12em] text-[var(--ink-soft)]">{siteConfig.bio}</p>
        </header>

        {featured ? (
          <section aria-label="本期主打" className="mt-4 grid grid-cols-1 lg:grid-cols-12 border-y-2 border-[var(--ink)] py-6 sm:py-7">
            {/* 左：题图 */}
            <div className="lg:col-span-7 lg:pr-7 lg:border-r lg:border-[var(--rule)]">
              <Link href={`/chatter/${featured.slug}`} className="block group">
                {featured.cover ? (
                  <div className="w-full aspect-[16/10] overflow-hidden rounded-[2px] bg-[var(--paper-deep)] border border-[var(--card-border)]">
                    <img
                      src={featured.cover}
                      alt={featured.title}
                      className="vt-chatter-cover w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                    />
                  </div>
                ) : (
                  <div className="w-full aspect-[16/10] rounded-[2px] border border-[var(--card-border)] bg-[var(--paper-deep)] flex flex-col items-center justify-center gap-3 px-8 text-center">
                    <span className="h-[2px] w-8 bg-[var(--accent)]" />
                    <p className="text-xl font-bold text-[var(--ink)] leading-relaxed line-clamp-3">{featured.title}</p>
                  </div>
                )}
                <div className="mt-2.5 flex items-center justify-between font-sans text-[11px] text-[var(--ink-faint)]">
                  <span>卷首题图 · {featured.dateShort}</span>
                  <span>{featured.tags.length > 0 ? featured.tags.slice(0, 2).map(t => `#${t}`).join(' ') : '精选手记'}</span>
                </div>
              </Link>
            </div>

            {/* 右：主打文案（图归图、字归字） */}
            <div className="lg:col-span-5 pt-6 lg:pt-0 lg:pl-8 flex flex-col justify-center">
              <p className="font-sans text-[11px] font-bold tracking-[0.14em] text-[var(--accent)]">本期主打 · FEATURED</p>
              <h2 className="mt-3.5 text-2xl sm:text-3xl lg:text-[32px] font-black leading-[1.3] text-[var(--ink)]">
                <Link href={`/chatter/${featured.slug}`} className="hover:text-[var(--accent)] transition-colors duration-200">
                  {featured.title}
                </Link>
              </h2>
              <p className="mt-4 text-[15px] leading-[1.85] text-[var(--ink-soft)] line-clamp-4">{featured.summary}</p>
              <div className="mt-6 pt-4 border-t border-[var(--rule)] flex items-center justify-between font-sans text-xs text-[var(--ink-faint)]">
                <span>约 {featured.readingMinutes} 分钟阅读</span>
                <Link href={`/chatter/${featured.slug}`} className="font-bold text-[var(--accent)] hover:underline underline-offset-4">
                  开始阅读 →
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <section className="mt-6 py-16 border-y border-[var(--rule)] text-center">
            <p className="text-lg font-bold text-[var(--ink)]">纸面尚白，第一篇手记还在酝酿。</p>
            <p className="mt-2 text-sm text-[var(--ink-faint)]">这里会收录代码、生活与沿途的光。</p>
          </section>
        )}

        {/* 下方三栏：其余篇目目录 */}
        {secondary.length > 0 && (
          <section aria-label="其余篇目" className="mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-8 gap-x-8">
            {secondary.map((c, idx) => (
              <article
                key={c.slug}
                className={`flex flex-col ${idx > 0 ? 'lg:border-l lg:border-[var(--rule)] lg:pl-8' : ''}`}
              >
                <span className="block w-6 h-[2px] bg-[var(--accent)]" aria-hidden="true" />
                <div className="mt-3 font-mono text-[11px] text-[var(--ink-faint)]">{c.dateShort}</div>
                <h3 className="mt-2 text-lg font-black leading-snug text-[var(--ink)]">
                  <Link href={`/chatter/${c.slug}`} className="hover:text-[var(--accent)] transition-colors duration-200">
                    {c.title}
                  </Link>
                </h3>
                <p className="mt-2.5 text-[13.5px] leading-[1.8] text-[var(--ink-soft)] line-clamp-3">{c.summary}</p>
                <div className="mt-auto pt-4 font-sans text-[11px] text-[var(--ink-faint)] flex items-center justify-between">
                  <span>{c.readingMinutes} 分钟</span>
                  <Link href={`/chatter/${c.slug}`} className="text-[var(--accent)] font-bold">阅读 →</Link>
                </div>
              </article>
            ))}
          </section>
        )}

        <div className="mt-10 flex justify-center">
          <Link href="/chatter" className="inline-flex items-center gap-2 font-sans text-sm font-bold text-[var(--accent)] hover:underline underline-offset-4">
            查看全部杂谈目录（{chatters.length} 篇） →
          </Link>
        </div>

        {/* 底部两栏：短讯与光影/关于（无内容时不渲染假占位大卡） */}
        <div className="mt-12 pt-6 border-t-2 border-[var(--ink)] grid grid-cols-1 md:grid-cols-2 gap-10">
          <section aria-label="短讯">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-black tracking-[0.14em] text-[var(--ink)]">短讯 · Moments</h2>
              <Link href="/moments" className="font-sans text-xs text-[var(--ink-faint)] hover:text-[var(--accent)]">进入说说页 →</Link>
            </div>
            {moments.length > 0 ? (
              <div className="mt-4 flex flex-col divide-y divide-[var(--rule)]">
                {moments.map((m) => (
                  <div key={m.id} className="py-3.5 first:pt-0">
                    <p className="font-mono text-[11px] text-[var(--ink-faint)]">
                      {m.dateShort}{m.location ? ` · ${m.location}` : ''}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink)] line-clamp-3">{m.content}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[var(--ink-soft)] leading-relaxed">近来埋首于学习笔记，短讯暂未落笔。</p>
            )}
          </section>

          <section aria-label="光影与博主">
            {photoThumbs.length > 0 ? (
              <>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-black tracking-[0.14em] text-[var(--ink)]">光影 · Photos</h2>
                  <Link href="/photowall" className="font-sans text-xs text-[var(--ink-faint)] hover:text-[var(--accent)]">照片墙 →</Link>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {photoThumbs.map((src, i) => (
                    <Link key={i} href="/photowall" className="block aspect-square overflow-hidden border border-[var(--card-border)] bg-[var(--paper-deep)]">
                      <img src={src} alt="" loading="lazy" className="w-full h-full object-cover hover:opacity-90 transition-opacity" />
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-black tracking-[0.14em] text-[var(--ink)]">关于博主 · About</h2>
                  <Link href="/about" className="font-sans text-xs text-[var(--ink-faint)] hover:text-[var(--accent)]">关于页 →</Link>
                </div>
                <div className="mt-4 flex items-start gap-4">
                  <div className="w-14 h-14 shrink-0 rounded-full overflow-hidden border border-[var(--rule)]">
                    <Avatar src={siteConfig.avatarUrl} name={siteConfig.authorName} className="w-full h-full" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--ink)]">{siteConfig.authorName}</p>
                    <p className="mt-1 text-xs text-[var(--ink-soft)] leading-relaxed">{siteConfig.bio}</p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-sans text-xs text-[var(--accent)] font-medium">
                      {githubUrl && <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-4">GitHub ↗</a>}
                      {emailHref && <a href={emailHref} className="hover:underline underline-offset-4">邮件联系</a>}
                      <Link href="/projects" className="hover:underline underline-offset-4">项目集</Link>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

      </div>
    </div>
  );
}
