import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 60;
const MAX_TRACKED_IPS = 2_000;

const ipBuckets = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return req.ip || 'unknown';
}

function pruneBuckets(now: number) {
  if (ipBuckets.size <= MAX_TRACKED_IPS) return;
  for (const [key, timestamps] of ipBuckets.entries()) {
    const recent = timestamps.filter((t) => now - t < WINDOW_MS);
    if (recent.length === 0) {
      ipBuckets.delete(key);
    } else {
      ipBuckets.set(key, recent);
    }
    if (ipBuckets.size <= MAX_TRACKED_IPS * 0.8) break;
  }
}

export function middleware(req: NextRequest) {
  const now = Date.now();
  const ip = getClientIp(req);

  const prev = ipBuckets.get(ip) || [];
  const recent = prev.filter((t) => now - t < WINDOW_MS);

  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return new NextResponse('Too many requests. Please slow down and try again shortly.', {
      status: 429,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Retry-After': String(retryAfterSec),
        'X-RateLimit-Limit': String(MAX_REQUESTS_PER_WINDOW),
        'X-RateLimit-Remaining': '0',
      },
    });
  }

  recent.push(now);
  ipBuckets.set(ip, recent);
  pruneBuckets(now);

  const res = NextResponse.next();
  res.headers.set('X-RateLimit-Limit', String(MAX_REQUESTS_PER_WINDOW));
  res.headers.set(
    'X-RateLimit-Remaining',
    String(Math.max(0, MAX_REQUESTS_PER_WINDOW - recent.length))
  );
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|brand/).*)'],
};
