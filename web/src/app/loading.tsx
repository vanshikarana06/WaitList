export default function Loading() {
  return (
    <div
      className="min-h-screen w-full bg-[#FAF6EE] text-[#182230] overflow-x-clip"
      role="status"
      aria-live="polite"
      aria-label="Loading Ichnois waitlist"
    >
      {/* Navbar skeleton */}
      <header className="sticky top-0 z-50 w-full bg-[#FAF6EE]/95 border-b border-[#182230]/[0.07]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 lg:px-12 h-[88px] flex items-center justify-between gap-4">
          <div className="skeleton-sketch h-12 w-36 rounded-xl border border-[#182230]/10" />
          <div className="skeleton-sketch h-11 w-28 rounded-[12px] border border-[#182230]/10" />
        </div>
      </header>

      <main className="w-full px-4 sm:px-8 lg:px-12 pt-12 sm:pt-16 pb-20">
        {/* Hero headline + hanging mascot + CTA skeleton */}
        <div className="max-w-[920px] mx-auto flex flex-col items-center gap-4">
          <div className="skeleton-sketch h-11 sm:h-14 w-[88%] max-w-[780px] rounded-xl border border-[#182230]/10" />
          <div className="skeleton-sketch mt-4 h-36 sm:h-44 w-28 sm:w-32 rounded-2xl border border-[#182230]/10" />
          <div className="skeleton-sketch mt-4 h-12 w-40 rounded-xl border-[2px] border-[#182230]/15 shadow-[4px_4px_0_rgba(24,34,48,0.08)]" />
        </div>

        {/* 16:9 promo video frame skeleton */}
        <div className="max-w-[1120px] mx-auto px-1 sm:px-4 mt-10 sm:mt-12">
          <div className="skeleton-sketch aspect-video max-h-[500px] w-full rounded-2xl border border-[#182230]/10 shadow-[0_24px_64px_-20px_rgba(24,34,48,0.16)] flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-white/70 border border-[#182230]/10" />
          </div>
        </div>

        {/* Waitlist form card skeleton */}
        <div className="mx-auto mt-12 w-full max-w-[560px] rounded-2xl bg-white border-[2.5px] border-[#182230]/15 shadow-[7px_7px_0_rgba(24,34,48,0.08)] p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <div className="skeleton-sketch h-4 w-28 rounded-md" />
            <div className="skeleton-sketch h-11 w-full rounded-xl border border-[#182230]/10" />
          </div>
          <div className="skeleton-sketch h-12 w-full rounded-xl border border-dashed border-[#182230]/15" />
          <div className="skeleton-sketch h-12 w-full rounded-xl border-[2px] border-[#182230]/15" />
          <div className="skeleton-sketch mx-auto h-3 w-64 rounded-md" />
        </div>
      </main>
    </div>
  );
}
