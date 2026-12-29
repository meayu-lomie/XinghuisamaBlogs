"use client";

import { Link } from 'next-view-transitions';
import { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, PanInfo } from 'framer-motion';
import { siteConfig } from '../siteConfig';
import NavThemeSwitch from './NavThemeSwitch';

export default function Navbar() {
  const [showNav, setShowNav] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsMobileMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMobileMenuOpen]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 平台信息只在客户端可读，挂载后同步避免 hydration 不一致
    setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent || navigator.platform || ''));
  }, []);
  const pathname = usePathname();
  const router = useRouter();

  // --- 物理引擎：菜单转动逻辑 ---
  const wheelRef = useRef<HTMLDivElement>(null);
  const rawRotation = useMotionValue(0);
  const smoothRotation = useSpring(rawRotation, { stiffness: 200, damping: 25 });
  const inverseRotation = useTransform(smoothRotation, (r) => -r);

  const handlePan = (event: PointerEvent, info: PanInfo) => {
    if (!wheelRef.current) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const currX = info.point.x;
    const currY = info.point.y;
    const prevX = currX - info.delta.x;
    const prevY = currY - info.delta.y;
    const prevAngle = Math.atan2(prevY - centerY, prevX - centerX);
    const currAngle = Math.atan2(currY - centerY, currX - centerX);
    let deltaAngle = (currAngle - prevAngle) * (180 / Math.PI);
    if (deltaAngle > 180) deltaAngle -= 360;
    if (deltaAngle < -180) deltaAngle += 360;
    rawRotation.set(rawRotation.get() + deltaAngle);
  };

  useEffect(() => {
    if (isMobileMenuOpen) rawRotation.set(0);
  }, [isMobileMenuOpen, rawRotation]);

  // 控制 PC 端导航栏
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY && currentScrollY > 80) {
        setShowNav(false);
      } else {
        setShowNav(true);
      }
      setLastScrollY(currentScrollY);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  const navLinks = [
    { name: '首页', href: '/' },
    { name: '杂谈', href: '/chatter' },
    { name: '说说', href: '/moments' },
    { name: '时间线', href: '/timeline' },
    { name: '照片墙', href: '/photowall' },
    { name: '项目', href: '/projects' },
    { name: '关于', href: '/about' },
  ];

  const mobileNavLinks = navLinks;
  const currentLabel = navLinks.find(l => l.href !== '/' && (pathname === l.href || pathname.startsWith(l.href + '/')))?.name || siteConfig.title;

  return (
    <>
      {/* PC端导航栏 */}
      <header className={`hidden md:block w-full fixed top-0 left-0 right-0 z-50 transition-all duration-500 border-b ${showNav ? 'translate-y-0' : '-translate-y-full'} bg-[color-mix(in_oklab,var(--paper)_94%,transparent)] border-[var(--rule)]`}>
        <div className="w-[90%] max-w-6xl mx-auto h-16 flex items-center justify-between px-4 sm:px-[30px] box-border">
          <Link href="/" className="text-xl font-black text-[var(--ink)] tracking-tighter hover:text-[var(--accent)] transition-all duration-300">
            {siteConfig.navTitle || siteConfig.authorName}
            <span className="text-[var(--accent)] mx-1">{siteConfig.navSuffix || 'の'}</span>
            {siteConfig.navAfter || '拾光集'}
          </Link>
          <nav className="flex items-center gap-5 text-sm font-bold">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || pathname === `${link.href}/`;
              return (
                <Link key={link.href} href={link.href} className={`relative py-1 transition-colors ${isActive ? 'text-[var(--accent)]' : 'text-[var(--ink-soft)] hover:text-[var(--accent)]'}`}>
                  {link.name}
                  {isActive && <span className="absolute -bottom-1 left-0 right-0 mx-auto h-[2px] bg-[var(--accent)]"></span>}
                </Link>
              );
            })}
            {/* 全局搜索快捷入口 */}
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('open-global-search'))}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--accent)] hover:border-[var(--accent)] border border-[var(--rule)] transition-all ml-1 cursor-pointer"
              title={isMac ? "快捷搜索 (⌘K 或 /)" : "快捷搜索 (Ctrl K 或 /)"} aria-label="全局搜索"
            >
              <svg className="w-3.5 h-3.5 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span className="text-[11px] opacity-80">搜索</span>
              <kbd className="hidden lg:inline-block text-[9px] font-mono px-1 py-0.5 bg-[var(--paper-deep)] border border-[var(--card-border)] rounded text-[var(--ink-faint)]">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
            </button>

            <span className="ml-1 pl-3 border-l" style={{ borderColor: 'var(--rule)' }}>
              <NavThemeSwitch />
            </span>
          </nav>
        </div>
      </header>

      {/* 手机端顶部细条：替代右下角返回球 + 目录球，提供明确的返回、栏目标题与明暗切换 */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 h-12 px-3 bg-[var(--paper)] border-b border-[var(--rule)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {pathname !== '/' ? (
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) router.back();
                else router.push('/');
              }}
              className="inline-flex items-center justify-center min-w-[40px] min-h-[36px] -ml-1 text-[var(--ink)] hover:text-[var(--accent)] text-sm font-bold"
              aria-label="返回上一页"
            >
              ←
            </button>
          ) : (
            <span className="w-[3px] h-3.5 bg-[var(--accent)] shrink-0" aria-hidden="true" />
          )}
          <span className="text-sm font-bold text-[var(--ink)] truncate">{pathname === '/' ? siteConfig.title : currentLabel}</span>
        </div>
        <div className="shrink-0 flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('open-global-search'))}
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[var(--ink-soft)] hover:text-[var(--accent)]"
            title="搜索"
            aria-label="全站搜索"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
          <NavThemeSwitch />
        </div>
      </div>

      {/* 手机端底部快捷 Dock（去胶囊大圆角） */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 md:hidden w-[92%] max-w-sm">
        <div className="paper-card-strong border border-[var(--rule)] rounded-xl px-2 py-1 flex items-center justify-between gap-1 shadow-md">
          <Link
            href="/"
            className={`px-2.5 min-h-[44px] flex items-center rounded-md text-xs font-bold transition-all ${
              pathname === '/' ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-soft)] hover:text-[var(--accent)]'
            }`}
          >
            首页
          </Link>
          <Link
            href="/chatter"
            className={`px-2.5 min-h-[44px] flex items-center rounded-md text-xs font-bold transition-all ${
              pathname.startsWith('/chatter') ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-soft)] hover:text-[var(--accent)]'
            }`}
          >
            杂谈
          </Link>
          <Link
            href="/moments"
            className={`px-2.5 min-h-[44px] flex items-center rounded-md text-xs font-bold transition-all ${
              pathname.startsWith('/moments') ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-soft)] hover:text-[var(--accent)]'
            }`}
          >
            说说
          </Link>

          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className={`min-h-[44px] min-w-[44px] px-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
              isMobileMenuOpen ? 'bg-[var(--accent)] text-white' : 'text-[var(--ink-soft)] hover:text-[var(--accent)]'
            }`}
            title="全部栏目"
            aria-label="展开全部栏目"
          >
            更多
          </button>
        </div>
      </div>

      {/* 手机端：居中展开的日晷复古罗盘转轴（由底部「更多」按钮打开，去掉重复的右侧拖拽悬浮球） */}
      <div className="md:hidden">
        <AnimatePresence>
          {isMobileMenuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[65]"
              />

              <motion.div
                initial={{ scale: 0.5, opacity: 0, rotate: -90 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.5, opacity: 0, rotate: 90 }}
                transition={{ type: 'spring', damping: 20, stiffness: 150 }}
                className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(320px,92vw)] h-[min(320px,92vw)] z-[70] pointer-events-none"
              >
                <motion.div
                  ref={wheelRef}
                  style={{ rotate: smoothRotation }}
                  onPan={handlePan}
                  className="w-full h-full rounded-full border-2 border-[var(--rule)] paper-card-strong shadow-2xl pointer-events-auto relative cursor-grab active:cursor-grabbing"
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-[var(--paper-deep)] border-2 border-[var(--rule)] flex items-center justify-center shadow-inner z-10">
                    <button onClick={() => setIsMobileMenuOpen(false)} className="w-12 h-12 rounded-full bg-[var(--accent)] flex items-center justify-center text-white font-black shadow-lg hover:rotate-90 transition-all duration-300 active:scale-95 cursor-pointer" aria-label="关闭罗盘">
                      ✕
                    </button>
                  </div>

                  {mobileNavLinks.map((link, index) => {
                    const isActive = pathname === link.href || pathname === `${link.href}/`;
                    const angle = index * (360 / mobileNavLinks.length);

                    return (
                      <div
                        key={link.href}
                        className="absolute top-1/2 left-1/2 w-14 h-14 -ml-7 -mt-7 flex items-center justify-center"
                        style={{
                          transform: `rotate(${angle}deg) translateY(-115px) rotate(${-angle}deg)`
                        }}
                      >
                        <motion.div style={{ rotate: inverseRotation }} className="w-full h-full">
                          <Link
                            href={link.href}
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={`flex items-center justify-center w-full h-full rounded-full transition-all duration-300 ${
                              isActive
                                ? 'bg-[var(--accent)] text-white shadow-md scale-110'
                                : 'paper-card-strong text-[var(--ink)] shadow-md hover:scale-110 border border-[var(--card-border)]'
                            }`}
                          >
                            <span className="text-[11px] font-black">{link.name}</span>
                          </Link>
                        </motion.div>
                      </div>
                    );
                  })}
                </motion.div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
