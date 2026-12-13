export default function Loading() {
  return <div className="mx-auto max-w-[1400px] px-6 py-10"><div className="h-10 w-64 animate-pulse rounded bg-white/10" /><div className="mt-6 space-y-3">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-white/5" />)}</div></div>;
}