import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <Skeleton className="mb-6 h-10 w-56" />
      <div className="overflow-hidden rounded-lg border border-white/10 bg-[#121214]">
        <div className="flex gap-4 border-b border-white/10 px-4 py-3">
          <Skeleton className="h-4 w-8" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="divide-y divide-white/5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3">
              <Skeleton className="h-4 w-8" delay={i * 0.04} />
              <Skeleton className="h-4 w-1/3" delay={i * 0.04 + 0.02} />
              <Skeleton className="h-4 w-20" delay={i * 0.04 + 0.04} />
              <Skeleton className="h-4 w-20" delay={i * 0.04 + 0.06} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}