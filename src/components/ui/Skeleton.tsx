export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-white/10 ${className}`} />;
}
export function CardSkeleton() {
  return <div className="rounded-lg border border-white/10 bg-[#121214] p-5"><Skeleton className="mb-3 h-5 w-3/4" /><Skeleton className="mb-2 h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div>;
}