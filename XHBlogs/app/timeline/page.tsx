import type { TimelinePost } from '../../lib/content-types';
import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { siteConfig } from '../../siteConfig';
import TimelineClient from '../../components/TimelineClient';
import { excerpt } from '../../lib/excerpt';
import { parseSiteDate } from '../../lib/datetime';

export const metadata = {
  title: '时间线 | ' + siteConfig.title,
};

export default function Timeline() {
  const chattersDirectory = path.join(process.cwd(), 'chatters');
  const posts: TimelinePost[] = [];
  const tagCounts: Record<string, number> = {};

  try {
    if (fs.existsSync(chattersDirectory)) {
      for (const fileName of fs.readdirSync(chattersDirectory).filter((f) => f.endsWith('.md'))) {
        const { data, content } = matter(fs.readFileSync(path.join(chattersDirectory, fileName), 'utf8'));
        if (data.private) continue;
        const itemTags = Array.isArray(data.tags) && data.tags.length > 0 ? data.tags : [];
        itemTags.forEach((tag: string) => { tagCounts[tag] = (tagCounts[tag] || 0) + 1; });
        posts.push({
          slug: fileName.replace(/\.md$/, ''),
          type: 'chatter',
          title: data.title || '无标题',
          date: String(data.date || '1970-01-01'),
          description: (typeof data.summary === 'string' && data.summary) ? data.summary : excerpt(data.description || content, 80),
          tags: itemTags,
          cover: data.cover || '',
        });
      }
    }
  } catch (e) {
    console.error('读取时间线杂谈失败', e);
  }

  posts.sort((a, b) => {
    const diff = parseSiteDate(b.date).getTime() - parseSiteDate(a.date).getTime();
    return diff !== 0 ? diff : b.slug.localeCompare(a.slug);
  });

  const tagsArray = Object.entries(tagCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="min-h-screen relative pb-16">
      <TimelineClient posts={posts} tags={tagsArray} />
    </div>
  );
}
