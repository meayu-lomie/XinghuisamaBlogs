/**
 * 把站点 frontmatter 日期安全解析为 Date。
 *
 * 站点存储格式是本地墙钟时间 'YYYY-MM-DD HH:mm:ss'（无时区后缀）。
 * 若直接 new Date('2026-11-24 11:11:42')，在浏览器里按本地时区、在 UTC Linux 构建机上
 * 会按 UTC 解析，导致线上与本地相差 8 小时。这里统一显式按东八区（UTC+8）处理。
 */
export function parseSiteDate(input: string | Date | undefined | null): Date {
  if (!input) return new Date('1970-01-01T00:00:00+08:00');
  if (input instanceof Date) return input;
  const s = String(input).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (m) {
    const y = m[1];
    const mo = m[2].padStart(2, '0');
    const d = m[3].padStart(2, '0');
    const hh = (m[4] || '00').padStart(2, '0');
    const mm = (m[5] || '00').padStart(2, '0');
    const ss = (m[6] || '00').padStart(2, '0');
    return new Date(`${y}-${mo}-${d}T${hh}:${mm}:${ss}+08:00`);
  }
  const fallback = new Date(s);
  return isNaN(fallback.getTime()) ? new Date('1970-01-01T00:00:00+08:00') : fallback;
}

export function formatSiteDateShort(input: string | Date | undefined | null): string {
  const d = parseSiteDate(input);
  if (d.getFullYear() <= 1971) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
