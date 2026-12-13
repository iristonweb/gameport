export default function Loading() {
  return <div className="mx-auto max-w-[1400px] px-6 py-10"><div className="h-10 w-48 animate-pulse rounded bg-white/10" /><div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-white/5" />)}</div></div>;
}