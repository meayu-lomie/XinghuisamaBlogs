import type { TimelinePost } from '../../lib/content-types';
import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { siteConfig } from '../../siteConfig';
import TimelineClient from '../../components/TimelineClient';
import BlogPathWarning from '../../components/BlogPathWarning';
import { getBlogRoot } from '../../lib/blog-paths';
import { excerpt } from '../../lib/excerpt';
import { parseSiteDate } from '../../lib/datetime';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: '时间线 | ' + siteConfig.authorName + ' の 控制台',
};

export default function TimelinePage() {
  const blogRoot = getBlogRoot();
  const posts: TimelinePost[] = [];
  const tagCounts: Record<string, number> = {};
  const privateSlugs: string[] = [];

  const collect = (dir: string) => {
    try {
      if (!blogRoot || !fs.existsSync(dir)) return;
      for (const fileName of fs.readdirSync(dir).filter(f => f.endsWith('.md'))) {
        const slug = fileName.replace(/\.md$/, '');
        const { data, content } = matter(fs.readFileSync(path.join(dir, fileName), 'utf8'));
        const itemTags = Array.isArray(data.tags) && data.tags.length > 0 ? data.tags : [];
        itemTags.forEach((tag: string) => { tagCounts[tag] = (tagCounts[tag] || 0) + 1; });
        if (data.private) privateSlugs.push(slug);
        posts.push({
          slug,
          type: 'chatter',
          title: data.title || '无标题',
          date: String(data.date || '1970-01-01'),
          description: (typeof data.summary === 'string' && data.summary) ? data.summary : excerpt(data.description || content, 80),
          tags: itemTags,
          cover: data.cover || '',
        });
      }
    } catch (e) {
      console.error('读取时间线列表失败', e);
    }
  };

  if (blogRoot) collect(path.join(blogRoot, 'chatters'));

  posts.sort((a, b) => parseSiteDate(b.date).getTime() - parseSiteDate(a.date).getTime());
  const tagsArray = Object.entries(tagCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);

  return (
    <div className="min-h-screen relative pb-16">
      <BlogPathWarning />
      <TimelineClient
        posts={posts}
        tags={tagsArray}
        getHref={(p) => `/editor?id=${encodeURIComponent(p.slug)}&type=chatter`}
        privateSlugs={new Set(privateSlugs)}
      />
    </div>
  );
}
