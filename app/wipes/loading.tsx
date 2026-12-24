import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <Skeleton className="mb-2 h-10 w-52" />
      <Skeleton className="mb-6 h-4 w-80" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-white/10 bg-[#121214] p-5">
            <Skeleton className="mb-3 h-5 w-2/3" delay={i * 0.05} />
            <Skeleton className="mb-3 h-12 w-full" delay={i * 0.05 + 0.05} />
            <Skeleton className="h-4 w-1/2" delay={i * 0.05 + 0.1} />
          </div>
        ))}
      </div>
    </div>
  );
}