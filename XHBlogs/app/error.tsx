'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen relative flex items-center justify-center px-6 pt-16">
      <div className="max-w-md w-full text-center">
        <p className="ed-label justify-center">页面加载异常</p>
        <h1 className="ed-title mt-4 text-3xl md:text-4xl">这一页没能打开</h1>
        <p className="mt-4 text-sm text-[var(--ink-soft)] leading-relaxed">页面在渲染时遇到了问题，可以重试一次。</p>
        {error?.message && (
          <p className="mt-5 text-xs font-mono break-all p-3 rounded-[2px] bg-[var(--code-bg)] text-[var(--code-fg)] text-left">{error.message}</p>
        )}
        <div className="mt-8 flex items-center justify-center gap-6 font-sans text-sm font-bold">
          <button onClick={reset} className="px-5 py-2 bg-[var(--accent)] text-white rounded-[2px] cursor-pointer">重试一次</button>
          <a href="/" className="text-[var(--accent)] hover:underline underline-offset-4">返回首页</a>
        </div>
      </div>
    </div>
  );
}
