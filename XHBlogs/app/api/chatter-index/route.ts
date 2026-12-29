import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { NextResponse } from 'next/server';
import { excerpt } from '../../../lib/excerpt';
import { parseSiteDate } from '../../../lib/datetime';

export const dynamic = 'force-static';

/** 公开杂谈轻量索引：供正文内站内链接的悬停预览卡片使用（不含私密文章） */
export async function GET() {
  const dir = path.join(process.cwd(), 'chatters');
  const items: { slug: string; title: string; date: string; summary: string; readingMinutes: number; tags: string[] }[] = [];

  try {
    if (fs.existsSync(dir)) {
      for (const file of fs.readdirSync(dir)) {
        if (!file.endsWith('.md')) continue;
        const { data, content } = matter(fs.readFileSync(path.join(dir, file), 'utf8'));
        if (data.private) continue;
        const plain = content.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, ' ').replace(/\s/g, '');
        const summary = typeof data.summary === 'string' && data.summary.trim()
          ? data.summary.trim()
          : excerpt(data.description || content, 90);
        items.push({
          slug: file.replace(/\.md$/, ''),
          title: data.title || '无标题',
          date: String(data.date || '').slice(0, 10),
          summary,
          readingMinutes: Math.max(1, Math.ceil(plain.length / 300)),
          tags: Array.isArray(data.tags) ? data.tags : [],
        });
      }
    }
  } catch (e) {
    console.error('读取公开索引失败:', e);
  }

  items.sort((a, b) => parseSiteDate(b.date).getTime() - parseSiteDate(a.date).getTime());
  return NextResponse.json({ items });
}
