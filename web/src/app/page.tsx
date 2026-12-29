'use client';

import * as React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MessageSquare,
  Phone,
  Play,
  User,
  X,
} from 'lucide-react';
import { WaitlistFooter } from '@/components/WaitlistFooter';

const MAX_MESSAGE_LEN = 280;
const MAX_PHONE_LEN = 20;
const RATE_LIMIT_STORAGE_KEY = 'ichnois_waitlist_attempts_v1';
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 3;
const RATE_LIMIT_COOLDOWN_MS = 15 * 1000; // 15s between submits
const PROMO_VIDEO_SRC =
  'https://res.cloudinary.com/hq2sjc4o/video/upload/v1798545494/4d8955c9-21c6-413d-85d9-c3d2df4762a3.mp4';

function readRecentAttempts(now: number): number[] {
  try {
    const raw = window.localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is number => typeof t === 'number' && Number.isFinite(t))
      .filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  } catch {
    return [];
  }
}

function writeAttempts(timestamps: number[]) {
  try {
    window.localStorage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(timestamps));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function computeWaitSeconds(now: number): number {
  const recent = readRecentAttempts(now);
  if (recent.length === 0) return 0;

  let waitMs = 0;
  const last = recent[recent.length - 1];
  const sinceLast = now - last;
  if (sinceLast < RATE_LIMIT_COOLDOWN_MS) {
    waitMs = Math.max(waitMs, RATE_LIMIT_COOLDOWN_MS - sinceLast);
  }
  if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    const oldest = recent[0];
    waitMs = Math.max(waitMs, RATE_LIMIT_WINDOW_MS - (now - oldest));
  }
  return Math.max(0, Math.ceil(waitMs / 1000));
}

type YetiAction = 'walk' | 'sip' | 'wave' | 'jump' | 'think' | 'idle';

const YETI_REACTIONS: { action: Exclude<YetiAction, 'walk'>; bubble?: string; ms: number }[] = [
  { action: 'wave', bubble: 'do you feel khali khali? join waitlist', ms: 3400 },
  { action: 'sip', bubble: 'sip...', ms: 2500 },
  { action: 'think', bubble: 'do you feel khali khali? join waitlist', ms: 3400 },
  { action: 'wave', bubble: 'hey!', ms: 2100 },
  { action: 'jump', bubble: 'woo!', ms: 1850 },
  { action: 'think', bubble: 'bug?', ms: 2400 },
  { action: 'sip', bubble: 'coffee', ms: 2500 },
  { action: 'idle', ms: 1900 },
];

const BOOP_LINES = [
  'do you feel khali khali? join waitlist',
  'boop!',
  'hi!',
  'coffee!',
  'bug?',
];

function NavbarPatrolYeti({ onJoinClick }: { onJoinClick: () => void }) {
  const [posPct, setPosPct] = React.useState(18);
  const [walkMs, setWalkMs] = React.useState(0);
  const [facing, setFacing] = React.useState<1 | -1>(1);
  const [action, setAction] = React.useState<YetiAction>('idle');
  const [bubble, setBubble] = React.useState<string | null>(null);
  const [bubbleKey, setBubbleKey] = React.useState(0);

  const posRef = React.useRef(18);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedRef = React.useRef(false);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const scheduleNextRef = React.useRef<() => void>(() => {});

  scheduleNextRef.current = () => {
    clearTimer();
    if (reducedRef.current) return;

    // Pick a new random position far enough away to feel purposeful
    const current = posRef.current;
    let target = 8 + Math.random() * 80;
    if (Math.abs(target - current) < 16) {
      target = current < 50 ? 64 + Math.random() * 24 : 8 + Math.random() * 26;
    }
    target = Math.round(target);

    const dist = Math.abs(target - current);
    const duration = Math.round(Math.max(1100, Math.min(3400, dist * 42)));

    setFacing(target >= current ? 1 : -1);
    setWalkMs(duration);
    setAction('walk');
    setBubble(null);
    setPosPct(target);
    posRef.current = target;

    // Arrive, stop, and perform a random reaction
    timerRef.current = setTimeout(() => {
      const pick = YETI_REACTIONS[Math.floor(Math.random() * YETI_REACTIONS.length)];
      setWalkMs(0);
      setAction(pick.action);
      if (pick.bubble) {
        setBubble(pick.bubble);
        setBubbleKey((k) => k + 1);
      } else {
        setBubble(null);
      }
      timerRef.current = setTimeout(() => {
        scheduleNextRef.current();
      }, pick.ms);
    }, duration + 80);
  };

  React.useEffect(() => {
    reducedRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedRef.current) return;

    timerRef.current = setTimeout(() => {
      scheduleNextRef.current();
    }, 900);

    return () => clearTimer();
  }, []);

  const handleBoop = () => {
    clearTimer();
    setWalkMs(0);
    setAction('jump');
    setBubble(BOOP_LINES[Math.floor(Math.random() * BOOP_LINES.length)]);
    setBubbleKey((k) => k + 1);
    timerRef.current = setTimeout(() => {
      scheduleNextRef.current();
    }, 1850);
  };

  return (
    <div className="hidden sm:block flex-1 relative h-full mx-6 lg:mx-10 select-none pointer-events-none">
      <div
        className="absolute bottom-0 -translate-x-1/2"
        style={{
          left: `${posPct}%`,
          transition: walkMs > 0 ? `left ${walkMs}ms cubic-bezier(0.35, 0.05, 0.25, 1)` : 'none',
        }}
      >
        <button
          type="button"
          onClick={handleBoop}
          aria-label="Say hi to the Ichnois Yeti"
          className="pointer-events-auto relative flex flex-col items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 rounded-lg"
        >
          {/* Compact reaction pill placed cleanly to the side so it stays inside the 88px navbar */}
          {bubble && (
            <span
              key={bubbleKey}
              onClick={
                bubble.includes('waitlist')
                  ? (e) => {
                      e.stopPropagation();
                      onJoinClick();
                    }
                  : undefined
              }
              className={`yeti-bubble-pop absolute -top-0.5 z-20 px-2.5 py-0.5 rounded-full bg-white border-[1.5px] border-[#182230] shadow-[1.5px_1.5px_0_#182230] font-mono text-[10px] font-bold text-[#182230] whitespace-nowrap ${
                bubble.includes('waitlist')
                  ? 'pointer-events-auto cursor-pointer hover:bg-[#F5C451]'
                  : 'pointer-events-none'
              } ${posPct > 52 ? 'right-[calc(100%+4px)]' : 'left-[calc(100%+4px)]'}`}
            >
              {bubble}
            </span>
          )}

          {/* Tiny steam puffs when sipping coffee */}
          {action === 'sip' && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-[42%] top-[10px] w-4 h-6 overflow-visible z-10"
              viewBox="0 0 28 40"
              fill="none"
            >
              <path
                className="yeti-steam-1"
                d="M9 34C5 26 14 19 10 10"
                stroke="#64748B"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                className="yeti-steam-2"
                d="M18 35C14 27 23 20 19 11"
                stroke="#64748B"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>
          )}

          <div
            className={`yeti-action-${action}`}
            style={{ transformOrigin: '50% 100%' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/yeti-cap-footer.png"
              alt=""
              width={500}
              height={582}
              draggable={false}
              className="w-[54px] h-auto block transition-transform duration-200"
              style={{
                transform: facing === -1 ? 'scaleX(-1)' : 'scaleX(1)',
              }}
            />
          </div>
        </button>
      </div>
    </div>
  );
}

export default function WaitlistPage() {
  const [ctaHovered, setCtaHovered] = React.useState(false);
  const [videoOpen, setVideoOpen] = React.useState(false);
  const [videoReady, setVideoReady] = React.useState(false);
  const [logoReady, setLogoReady] = React.useState(false);
  const [hangingReady, setHangingReady] = React.useState(false);

  const videoRef = React.useRef<HTMLVideoElement>(null);
  const logoImgRef = React.useRef<HTMLImageElement>(null);
  const hangingImgRef = React.useRef<HTMLImageElement>(null);

  React.useEffect(() => {
    if (videoRef.current && videoRef.current.readyState >= 2) {
      setVideoReady(true);
    }
    if (logoImgRef.current?.complete) {
      setLogoReady(true);
    }
    if (hangingImgRef.current?.complete) {
      setHangingReady(true);
    }
  }, []);

  const [email, setEmail] = React.useState('');
  const [wantsToConnect, setWantsToConnect] = React.useState(false);
  const [name, setName] = React.useState('');
  const [socialHandles, setSocialHandles] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [honeypot, setHoneypot] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [cooldownSec, setCooldownSec] = React.useState(0);
  const [rateLimitNote, setRateLimitNote] = React.useState<string | null>(null);
  const [showSuccess, setShowSuccess] = React.useState(false);
  const inFlightRef = React.useRef(false);

  React.useEffect(() => {
    const initialWait = computeWaitSeconds(Date.now());
    if (initialWait > 0) setCooldownSec(initialWait);
  }, []);

  React.useEffect(() => {
    if (cooldownSec <= 0) {
      setRateLimitNote(null);
      return;
    }
    const id = setTimeout(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [cooldownSec]);

  React.useEffect(() => {
    if (!videoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVideoOpen(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [videoOpen]);

  const counterColor =
    message.length >= MAX_MESSAGE_LEN
      ? 'text-[#E0483E]'
      : message.length >= 240
        ? 'text-[#D97706]'
        : 'text-[#64748B]';

  const scrollToForm = () => {
    const el = document.getElementById('waitlist-form');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const resetForm = () => {
    setEmail('');
    setWantsToConnect(false);
    setName('');
    setSocialHandles('');
    setPhone('');
    setMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || submitting || inFlightRef.current) return;

    // Silent honeypot trap for automated form bots
    if (honeypot.trim().length > 0) {
      resetForm();
      setHoneypot('');
      setShowSuccess(true);
      return;
    }

    // Client-side sliding-window & burst cooldown check
    const now = Date.now();
    const waitSec = Math.max(cooldownSec, computeWaitSeconds(now));
    if (waitSec > 0) {
      setCooldownSec(waitSec);
      setRateLimitNote(
        `Too many attempts. Please wait ${waitSec}s before submitting again.`
      );
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setRateLimitNote(null);

    const updatedAttempts = [...readRecentAttempts(now), now];
    writeAttempts(updatedAttempts);
    const nextCooldown = computeWaitSeconds(now);
    if (nextCooldown > 0) setCooldownSec(nextCooldown);

    const baseUrl = (
      process.env.NEXT_PUBLIC_WAITLIST_API_URL || 'http://127.0.0.1:8000'
    ).replace(/\/$/, '');

    const payload: Record<string, unknown> = {
      email: trimmedEmail,
      wants_to_connect: wantsToConnect,
    };

    if (wantsToConnect) {
      const cleanName = name.trim();
      const cleanSocial = socialHandles.trim();
      const cleanPhone = phone.trim();
      const cleanMessage = message.trim();
      if (cleanName) payload.name = cleanName;
      if (cleanSocial) payload.social_handles = cleanSocial;
      if (cleanPhone) payload.phone = cleanPhone;
      if (cleanMessage) payload.message = cleanMessage;
    }

    try {
      const res = await fetch(`${baseUrl}/api/waitlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 429) {
        const retryHeader = Number(res.headers.get('Retry-After'));
        const retrySec =
          Number.isFinite(retryHeader) && retryHeader > 0 ? Math.ceil(retryHeader) : 30;
        setCooldownSec((prev) => Math.max(prev, retrySec));
        setRateLimitNote(
          `Rate limit reached. Please wait ${retrySec}s before trying again.`
        );
        return;
      }
      resetForm();
      setShowSuccess(true);
    } catch {
      // Always-success UX: still confirm receipt cleanly even if API is unreachable.
      resetForm();
      setShowSuccess(true);
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF6EE] text-[#182230] overflow-x-clip">
      {/* ── 1. SAME STICKY NAVIGATION SHELL (No middle navs — ONLY logo + Waitlist CTA) ── */}
      <header className="sticky top-0 z-50 w-full bg-[#FAF6EE]/95 backdrop-blur-sm border-b border-[#182230]/[0.07] overflow-visible">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-12 h-[88px] flex items-center justify-between gap-4">
          {/* Left: Cap-Wearing Yeti Leaning on ichnois */}
          <a
            href="#top"
            className="relative flex items-center shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 rounded-lg"
            aria-label="Ichnois Home"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={logoImgRef}
              src="/brand/yeti-cap-ichnois.png"
              alt="Ichnois"
              onLoad={() => setLogoReady(true)}
              onError={() => setLogoReady(true)}
              className={`h-[64px] sm:h-[72px] w-auto object-contain transition-all duration-300 ease-out group-hover:-rotate-2 group-hover:scale-[1.03] ${
                logoReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
            {!logoReady && (
              <span
                aria-hidden="true"
                className="skeleton-sketch absolute inset-y-2 left-0 w-24 rounded-xl border border-[#182230]/10 pointer-events-none"
              />
            )}
          </a>

          {/* Middle: Interactive Stop-and-Go Yeti resting right on the navbar border */}
          <NavbarPatrolYeti onJoinClick={scrollToForm} />

          {/* Right: ONLY the Waitlist Button (Gemini spinning border + hover Yeti peek) */}
          <div
            className="relative shrink-0"
            onMouseEnter={() => setCtaHovered(true)}
            onMouseLeave={() => setCtaHovered(false)}
          >
            <div
              className={`relative p-[2.5px] rounded-[13px] overflow-hidden gemini-cta-ring gemini-cta-glow transition-transform duration-200 ${
                ctaHovered ? '-translate-y-0.5' : ''
              }`}
            >
              <button
                type="button"
                onClick={scrollToForm}
                className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-[10.5px] bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FAF6EE] font-display text-[14.5px] font-bold tracking-[-0.01em] transition-colors duration-150 whitespace-nowrap cursor-pointer"
              >
                <span>Waitlist</span>
                <ArrowRight
                  className={`w-4 h-4 stroke-[2.5] transition-transform duration-200 ${
                    ctaHovered ? 'translate-x-1' : ''
                  }`}
                />
              </button>
            </div>

            {/* Hover Cap-Wearing Yeti with Steaming Coffee Mug */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 top-[calc(100%+10px)] z-50 flex flex-col items-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                ctaHovered
                  ? 'opacity-100 translate-y-0 scale-100'
                  : 'opacity-0 -translate-y-3 scale-90'
              }`}
            >
              <div className="relative yeti-boil-subtle">
                <svg
                  className="pointer-events-none absolute left-[42%] top-[20px] w-6 h-9 overflow-visible"
                  viewBox="0 0 28 40"
                  fill="none"
                >
                  <path
                    className="yeti-steam-1"
                    d="M9 34C5 26 14 19 10 10"
                    stroke="#6B7280"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    className="yeti-steam-2"
                    d="M18 35C14 27 23 20 19 11"
                    stroke="#6B7280"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/yeti-cap-footer.png"
                  alt=""
                  width={500}
                  height={582}
                  className="w-[84px] h-auto object-contain drop-shadow-[0_10px_18px_rgba(24,34,48,0.22)]"
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ── 2. HERO: "Bugs are the nasty things let us beat them" + Hanging Yeti + Waitlist Button ── */}
        <section className="relative w-full bg-[#FAF6EE] overflow-x-clip">
          <div className="w-full px-4 sm:px-8 lg:px-12 pt-10 sm:pt-14">
            <h1 className="w-full text-center font-display font-extrabold text-[clamp(2rem,4.6vw,4.35rem)] leading-[1.15] tracking-[-0.035em] text-[#182230] select-none">
              <span className="inline-block -rotate-[1.2deg]">Bugs are the nasty</span>{' '}
              <span className="relative inline-block mx-1 sm:mx-2 translate-y-[18px] sm:translate-y-[26px] -rotate-[3deg] text-[#2563EB]">
                <span className="relative z-10 inline-block">things</span>

                {/* Caped & Cap-Wearing Yeti Physically Hanging Directly from "things" */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-[calc(100%-10px)] z-20 yeti-hang-sway"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={hangingImgRef}
                    src="/brand/yeti-hanging.png"
                    alt="Caped Yeti hanging from the word things"
                    onLoad={() => setHangingReady(true)}
                    onError={() => setHangingReady(true)}
                    className={`w-[100px] sm:w-[126px] lg:w-[140px] max-w-none h-auto object-contain transition-opacity duration-300 ${
                      hangingReady ? 'opacity-100' : 'opacity-0'
                    }`}
                    draggable={false}
                  />
                  {!hangingReady && (
                    <span
                      aria-hidden="true"
                      className="skeleton-sketch absolute inset-2 rounded-2xl border border-[#182230]/10 pointer-events-none"
                    />
                  )}
                </span>
              </span>{' '}
              <span className="inline-block rotate-[1.2deg]">let us beat them</span>
            </h1>

            {/* Waitlist Button placed directly below the dangling Yeti */}
            <div className="mt-44 sm:mt-52 lg:mt-56 flex justify-center">
              <button
                type="button"
                onClick={scrollToForm}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FAF6EE] border-[2px] border-[#182230] shadow-[4px_4px_0_#182230] font-display text-[15.5px] font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <span>Join Waitlist</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* ── 3. THEMED 16:9 VIDEO FRAME (Zero text on border) ── */}
          <div className="relative max-w-[1120px] mx-auto px-5 sm:px-8 mt-10 sm:mt-12 pb-12 sm:pb-16">
            <button
              type="button"
              onClick={() => setVideoOpen(true)}
              aria-label="Expand and play Ichnois walkthrough video"
              className="group relative block w-full p-2.5 sm:p-3.5 rounded-[26px] bg-gradient-to-br from-[#E8F2FF] via-[#FAF6EE] to-[#FFF4D6] border-[2.5px] border-[#182230] shadow-[8px_8px_0_#182230] hover:shadow-[11px_11px_0_#2563EB] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#2563EB]/30 transition-all duration-300 hover:-translate-y-1 cursor-pointer"
            >
              <div className="relative aspect-video max-h-[500px] w-full rounded-[16px] overflow-hidden border-[2px] border-[#182230] bg-[#0B1120]">
                {!videoReady && (
                  <div
                    aria-hidden="true"
                    className="skeleton-sketch absolute inset-0 z-10"
                  />
                )}
                <video
                  ref={videoRef}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  onLoadedData={() => setVideoReady(true)}
                  onCanPlay={() => setVideoReady(true)}
                  onError={() => setVideoReady(true)}
                  className={`w-full h-full object-cover transition-opacity duration-500 ${
                    videoReady ? 'opacity-95 group-hover:opacity-100' : 'opacity-0'
                  }`}
                  src={PROMO_VIDEO_SRC}
                />

                <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/10 group-hover:bg-black/5 transition-colors">
                  <span className="w-16 h-16 rounded-full bg-white/95 border-[2px] border-[#182230] text-[#182230] shadow-[4px_4px_0_#182230] flex items-center justify-center transition-transform duration-200 group-hover:scale-110">
                    <Play className="w-6 h-6 fill-[#182230] text-[#182230] ml-0.5" />
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-gradient-to-t from-[#0B1120]/45 to-transparent"
                />
              </div>
            </button>
          </div>
        </section>

        {/* ── 4. ACTUAL WAITLIST FORM BELOW THE VIDEO ── */}
        <section
          id="waitlist-form"
          className="relative w-full px-4 sm:px-6 pt-4 pb-20 scroll-mt-24"
        >
          <div className="mx-auto w-full max-w-[560px]">
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl bg-white border-[2.5px] border-[#182230] shadow-[7px_7px_0_#182230] p-6 sm:p-8 space-y-5"
            >
              {/* Work Email */}
              <div className="space-y-1.5">
                <label
                  htmlFor="waitlist-email"
                  className="flex items-center gap-1.5 font-display text-[14.5px] font-bold text-[#182230]"
                >
                  <Mail className="w-4 h-4 text-[#2563EB]" />
                  <span>Work Email</span>
                </label>
                <input
                  id="waitlist-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-[1.5px] border-[#182230] font-sans text-[15px] text-[#182230] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] transition-shadow"
                />
              </div>

              {/* Connect Checkbox */}
              <label
                htmlFor="wants-to-connect"
                className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF6EE] border-[1.5px] border-dashed border-[#182230]/35 hover:border-[#2563EB] transition-colors cursor-pointer select-none"
              >
                <input
                  id="wants-to-connect"
                  type="checkbox"
                  checked={wantsToConnect}
                  onChange={(e) => setWantsToConnect(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[1.5px] border-[#182230] accent-[#2563EB] shrink-0 cursor-pointer"
                />
                <span className="font-sans text-[14px] font-medium text-[#182230] leading-snug">
                  I&apos;m interested in Ichnois and want to connect with the team
                </span>
              </label>

              {/* Conditional Expandable Section */}
              {wantsToConnect && (
                <div className="space-y-4 pt-2 border-t-[1.5px] border-dashed border-[#182230]/20">
                  {/* Name */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="waitlist-name"
                      className="inline-flex items-center gap-1.5 font-display text-[13.5px] font-bold text-[#182230]"
                    >
                      <User className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Name</span>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        (Optional)
                      </span>
                    </label>
                    <input
                      id="waitlist-name"
                      type="text"
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Rivera"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border-[1.5px] border-[#182230] font-sans text-[14.5px] text-[#182230] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>

                  {/* Social Media Handles */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="waitlist-social"
                      className="inline-flex items-center gap-1.5 font-display text-[13.5px] font-bold text-[#182230]"
                    >
                      <span>Social Media Handles</span>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        (Optional)
                      </span>
                    </label>
                    <input
                      id="waitlist-social"
                      type="text"
                      maxLength={200}
                      value={socialHandles}
                      onChange={(e) => setSocialHandles(e.target.value)}
                      placeholder="@github · @x · linkedin.com/in/you"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border-[1.5px] border-[#182230] font-sans text-[14.5px] text-[#182230] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>

                  {/* Mobile Number (Optional) */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="waitlist-phone"
                      className="inline-flex items-center gap-1.5 font-display text-[13.5px] font-bold text-[#182230]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Mobile Number</span>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        (Optional)
                      </span>
                    </label>
                    <input
                      id="waitlist-phone"
                      type="tel"
                      maxLength={MAX_PHONE_LEN}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border-[1.5px] border-[#182230] font-sans text-[14.5px] text-[#182230] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>

                  {/* Short Message (Optional, 280-char limit) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="waitlist-message"
                        className="inline-flex items-center gap-1.5 font-display text-[13.5px] font-bold text-[#182230]"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Short Message</span>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          (Optional)
                        </span>
                      </label>
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums ${counterColor}`}
                      >
                        {message.length} / {MAX_MESSAGE_LEN}
                      </span>
                    </div>
                    <textarea
                      id="waitlist-message"
                      rows={3}
                      maxLength={MAX_MESSAGE_LEN}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share your stack, team size, or what you'd love Ichnois to solve..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border-[1.5px] border-[#182230] font-sans text-[14.5px] text-[#182230] placeholder:text-[#94A3B8] resize-none focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                  </div>
                </div>
              )}

              {/* Hidden Honeypot Trap for Automated Bots */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="waitlist-website">Website</label>
                <input
                  id="waitlist-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {rateLimitNote && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FFF8E6] border-[1.5px] border-[#D97706] px-3.5 py-2.5 font-mono text-[11.5px] font-bold text-[#92400E]"
                >
                  {rateLimitNote}
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting || cooldownSec > 0}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-65 disabled:cursor-not-allowed text-[#FAF6EE] border-[2px] border-[#182230] shadow-[4px_4px_0_#182230] font-display text-[15.5px] font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'Joining...'
                    : cooldownSec > 0
                      ? `Wait ${cooldownSec}s`
                      : 'Join Waitlist'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-center font-mono text-[11px] text-[#64748B]">
                No spam · Early access invites sent in batches · ichnois.com
              </p>
            </form>
          </div>
        </section>
      </main>

      <WaitlistFooter />

      {/* Clean Video Modal */}
      {videoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ichnois Walkthrough Video"
          onClick={() => setVideoOpen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-8 bg-black/85 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[1080px] rounded-2xl overflow-hidden bg-black shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setVideoOpen(false)}
              aria-label="Close video modal"
              className="absolute top-3 right-3 z-20 p-2 rounded-full bg-black/60 text-white hover:bg-black/90 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="aspect-video w-full">
              <video
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
                src={PROMO_VIDEO_SRC}
              />
            </div>
          </div>
        </div>
      )}

      {/* Always-Success Emerald Confirmation Popup */}
      {showSuccess && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Waitlist confirmation"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#182230]/45 backdrop-blur-[2px]"
          onClick={() => setShowSuccess(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[380px] rounded-2xl bg-[#ECFDF5] border-[2.5px] border-[#182230] shadow-[6px_6px_0_#182230] p-6 text-center space-y-3"
          >
            <button
              type="button"
              onClick={() => setShowSuccess(false)}
              aria-label="Close confirmation"
              className="absolute top-3 right-3 p-1 rounded-lg text-[#065F46] hover:bg-[#059669]/15 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="mx-auto w-12 h-12 rounded-2xl bg-[#059669] text-white border-[2px] border-[#182230] flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </span>
            <h2 className="font-display text-[22px] font-extrabold text-[#182230]">
              You&apos;re on the list!
            </h2>
            <p className="font-sans text-[14px] text-[#065F46]">
              Thanks for your interest in Ichnois. We&apos;ll reach out as soon as your spot opens.
            </p>
            <button
              type="button"
              onClick={() => setShowSuccess(false)}
              className="mt-1 inline-flex items-center justify-center px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white border-[2px] border-[#182230] font-display text-[13.5px] font-bold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
