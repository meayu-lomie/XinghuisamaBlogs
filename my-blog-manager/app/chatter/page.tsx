import type { ChatterListItem } from '../../lib/content-types';
import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import ChatterBoard from './ChatterBoard';
import { getBlogDir } from '../../lib/blog-paths';
import { siteConfig } from '../../siteConfig';
import { excerpt } from '../../lib/excerpt';
import BlogPathWarning from '../../components/BlogPathWarning';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: '杂谈 | ' + siteConfig.authorName + ' の 控制台',
  description: siteConfig.chatterDescription,
};

export default function ChatterPage() {
  const chattersDirectory = getBlogDir('chatters');
  let chatters: Array<ChatterListItem & { tags: string[]; content: string; isPrivate: boolean }> = [];

  try {
    if (chattersDirectory && !fs.existsSync(chattersDirectory)) {
      fs.mkdirSync(chattersDirectory, { recursive: true });
    }
    const fileNames = chattersDirectory ? fs.readdirSync(chattersDirectory).filter(f => f.endsWith('.md')) : [];

    chatters = fileNames.map(fileName => {
      const slug = fileName.replace(/\.md$/, '');
      const { data, content } = matter(fs.readFileSync(path.join(chattersDirectory, fileName), 'utf8'));
      const summary = typeof data.summary === 'string' && data.summary.trim() ? data.summary : excerpt(data.description || content, 90);
      return {
        slug,
        title: data.title || '',
        date: String(data.date || '1970-01-01'),
        tags: Array.isArray(data.tags) ? data.tags : [],
        summary,
        description: summary,
        series: typeof data.series === 'string' ? data.series : '',
        mood: data.mood || '',
        cover: data.cover || '',
        isPrivate: Boolean(data.private),
        content: content,
      };
    }).sort((a, b) => new Date(String(b.date)).getTime() - new Date(String(a.date)).getTime());
  } catch (e) {
    console.error('读取杂谈文件失败:', e);
  }

  return (
    <div className="min-h-screen relative pb-16">
      <BlogPathWarning />
      <ChatterBoard chatters={chatters} />
    </div>
  );
}
