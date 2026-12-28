'use client';

import * as React from 'react';
import {
  Globe,
  Instagram,
  Linkedin,
  MessageCircle,
  MessagesSquare,
  Share2,
  Youtube,
} from 'lucide-react';

const COMMUNITY_LINKS = [
  { name: 'Discord', href: 'https://discord.gg/aSmHWevsG', icon: MessagesSquare },
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/company/ichnois/posts/?viewAsMember=true',
    icon: Linkedin,
  },
  { name: 'Instagram', href: 'https://www.instagram.com/ichnois/', icon: Instagram },
  { name: 'X', href: 'https://x.com/ichnois', icon: Share2 },
  { name: 'Facebook', href: 'https://www.facebook.com/ichnois', icon: Globe },
  { name: 'Reddit', href: 'https://www.reddit.com/', icon: MessageCircle },
  { name: 'YouTube', href: 'https://www.youtube.com/@Ichnois', icon: Youtube },
];

export function WaitlistFooter() {
  const footerRef = React.useRef<HTMLElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = footerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = rect.width > 0 ? (x / rect.width - 0.5) * 2 : 0;
    el.style.setProperty('--fx', `${x}px`);
    el.style.setProperty('--fy', `${y}px`);
    el.style.setProperty('--px', px.toFixed(3));
    el.style.setProperty('--spot-opacity', '1');
  };

  const handlePointerLeave = () => {
    const el = footerRef.current;
    if (!el) return;
    el.style.setProperty('--px', '0');
    el.style.setProperty('--spot-opacity', '0');
  };

  const handleBackToTop = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <footer
      ref={footerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full overflow-hidden bg-[#D4E6FF] text-[#182230]"
      style={{
        backgroundImage:
          'linear-gradient(180deg, #E8F2FF 0%, #D4E6FF 55%, #BDD7FB 100%)',
      }}
    >
      {/* Layer 1 — Light-Blue Atmospheric Base */}
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        <div
          className="h-[3px] w-full"
          style={{
            background:
              'linear-gradient(90deg, #2563EB 0%, #2563EB 34%, #F5C451 64%, transparent 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(58% 68% at 86% 14%, rgba(37,99,235,0.12), transparent 70%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(48% 58% at 12% 88%, rgba(250,246,238,0.60), rgba(245,196,81,0.12) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(rgba(24,34,48,0.06) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.85), rgba(0,0,0,0.2))',
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.85), rgba(0,0,0,0.2))',
          }}
        />
        <div
          className="absolute inset-0 transition-opacity duration-300 ease-out"
          style={{
            opacity: 'var(--spot-opacity, 0)',
            background:
              'radial-gradient(460px circle at var(--fx, 50%) var(--fy, 35%), rgba(255,255,255,0.48), rgba(147,197,253,0.18) 45%, transparent 72%)',
          }}
        />
      </div>

      {/* Layer 3 — Minimal Brand + Community (NO nav menus) */}
      <div className="relative z-20 max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pt-12 sm:pt-14 pb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/ichnois-logo.png"
              alt="ichnois"
              width={795}
              height={202}
              loading="lazy"
              decoding="async"
              className="h-7 w-auto object-contain"
            />
            <p className="font-sans text-[14px] leading-relaxed text-[#182230]/85 max-w-[360px]">
              Autonomous Incident Intelligence Platform. Code finds the facts. Bounded AI explains. A human approves.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {COMMUNITY_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/70 hover:bg-[#2563EB] border border-[#182230]/15 hover:border-[#2563EB] text-[12.5px] font-medium text-[#182230] hover:text-white shadow-[0_1px_2px_rgba(24,34,48,0.06)] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2563EB] focus-visible:outline-offset-2"
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.name}</span>
                </a>
              );
            })}
          </div>
        </div>

        {/* Legal / Copyright Bar */}
        <div className="mt-8 pt-5 border-t border-[#182230]/[0.12] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px] text-[#334155] sm:pr-44 lg:pr-56 xl:pr-64">
          <span>© 2026 Ichnois · MIT Licensed Core · ichnois.com</span>
          <span className="font-mono text-[11px] text-[#334155]">
            Deterministic Evidence · Bounded AI · Human Sign-Off
          </span>
        </div>
      </div>

      {/* Layer 2 — Giant Readable "ichnois" Wordmark + Bottom Shadow Fade */}
      <div
        className="relative z-10 h-[150px] sm:h-[195px] lg:h-[235px] w-full overflow-hidden pointer-events-none select-none"
        aria-hidden="true"
      >
        <div className="absolute inset-x-0 bottom-0 flex justify-center items-end overflow-hidden">
          <div className="translate-y-[16%] sm:translate-y-[18%] lg:translate-y-[20%]">
            <span
              className="block font-display font-extrabold tracking-[-0.055em] leading-[0.80] whitespace-nowrap text-[clamp(5.2rem,20vw,18rem)] pt-[0.04em] pb-[0.06em] bg-gradient-to-b from-[#1E40AF]/45 via-[#2563EB]/[0.28] to-[#93C5FD]/[0.05] bg-clip-text text-transparent transition-transform duration-300 ease-out"
              style={{
                transform: 'translate3d(calc(var(--px, 0) * -8px), 0, 0)',
              }}
            >
              ichnois
            </span>
          </div>
        </div>

        <div
          className="absolute inset-x-0 bottom-0 h-[55%] z-[12]"
          style={{
            background:
              'linear-gradient(to top, rgba(30,58,138,0.22) 0%, rgba(189,215,251,0.55) 36%, rgba(189,215,251,0) 100%)',
          }}
        />
      </div>

      {/* Fixed Cap-Wearing Yeti Anchor (z-30 direct child, clean silhouette shadow) */}
      <div className="absolute right-2 sm:right-6 lg:right-12 xl:right-16 bottom-0 z-30">
        <button
          type="button"
          onClick={handleBackToTop}
          aria-label="Back to top"
          title="Back to top"
          className="group relative block rounded-t-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2563EB] focus-visible:outline-offset-2 cursor-pointer"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/yeti-cap-footer.png"
            alt="Ichnois cap-wearing Yeti — back to top"
            width={500}
            height={582}
            loading="lazy"
            decoding="async"
            className="w-[112px] sm:w-[154px] lg:w-[206px] xl:w-[228px] h-auto block drop-shadow-[0_12px_20px_rgba(24,34,48,0.22)] translate-y-[4px] -rotate-[1.5deg] motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:rotate-[1.5deg] motion-safe:group-hover:scale-[1.03] motion-safe:group-focus-visible:-translate-y-1 motion-safe:group-focus-visible:rotate-[1.5deg] motion-safe:group-focus-visible:scale-[1.03] transition-transform duration-300 ease-out"
          />
        </button>
      </div>
    </footer>
  );
}
