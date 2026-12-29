import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen relative flex items-center justify-center px-6 pt-16">
      <div className="max-w-md w-full text-center">
        <p className="ed-label justify-center">404 · 找不到这一页</p>
        <h1 className="ed-title mt-4 text-3xl md:text-4xl">这一页不在集子里</h1>
        <p className="mt-4 text-sm text-[var(--ink-soft)] leading-relaxed">
          可能是地址写错了，也可能是这条记录已经被我收起来了。
        </p>
        <div className="mt-8 flex items-center justify-center gap-6 font-sans text-sm font-bold">
          <Link href="/" className="px-5 py-2 bg-[var(--accent)] text-white rounded-[2px] hover:opacity-90 transition-opacity">回到首页</Link>
          <Link href="/chatter" className="text-[var(--accent)] hover:underline underline-offset-4">翻翻杂谈目录 →</Link>
        </div>
      </div>
    </div>
  );
}
