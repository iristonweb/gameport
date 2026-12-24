import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <Skeleton className="mb-6 h-10 w-64" />
      <div className="space-y-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" delay={i * 0.06} />
        ))}
      </div>
    </div>
  );
}