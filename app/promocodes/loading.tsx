export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
      <div className="gp-shimmer h-10 w-64 rounded-lg" />
      <div className="gp-shimmer mt-3 h-4 w-96 rounded" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-white/10 bg-[#121214] p-5">
            <div className="gp-shimmer h-5 w-3/4 rounded" />
            <div className="gp-shimmer mt-3 h-4 w-full rounded" />
            <div className="gp-shimmer mt-2 h-4 w-2/3 rounded" />
            <div className="gp-shimmer mt-5 h-9 w-full rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
