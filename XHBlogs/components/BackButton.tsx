"use client";
import { useTransitionRouter as useRouter } from 'next-view-transitions';

export default function BackButton() {
  const router = useRouter();

  return (
    <button
      onClick={() => router.back()}
      className="hidden md:inline-flex items-center gap-1.5 text-xs font-sans font-bold text-[var(--ink-soft)] hover:text-[var(--accent)] transition-colors group mb-6 cursor-pointer outline-none py-1 w-max"
    >
      <svg className="w-3.5 h-3.5 transform transition-transform group-hover:-translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
      </svg>
      返回上一级
    </button>
  );
}
