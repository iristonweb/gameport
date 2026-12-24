import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <Skeleton className="mb-6 h-10 w-48" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/3] w-full rounded-lg" delay={i * 0.05} />
        ))}
      </div>
    </div>
  );
}