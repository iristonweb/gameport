"use client";
import { motion } from 'framer-motion';
interface SkeletonProps {
  className?: string;
  delay?: number;
}
export function Skeleton({ className = '', delay = 0 }: SkeletonProps) {
  return (
    <motion.div
      initial={{ opacity: 0.5 }}
      animate={{ opacity: [0.5, 0.8, 0.5] }}
      transition={{ duration: 1.5, repeat: Infinity, delay }}
      className={`bg-gradient-to-r from-[#1a2332] via-[#243044] to-[#1a2332] rounded ${className}`}
    />
  );
}
export function CardSkeleton() {
  return (
    <div className="bg-[#0f1419] border border-[#1f2937] rounded-lg p-4">
      <Skeleton className="h-5 w-3/4 mb-3" />
      <Skeleton className="h-8 w-1/2 mb-2" />
      <Skeleton className="h-4 w-full" delay={0.1} />
    </div>
  );
}
export function ServerCardSkeleton() {
  return (
    <div className="bg-[#0f1419] border border-[#1f2937] rounded-lg p-4 hover:border-[#10b981]/50 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <Skeleton className="h-5 w-3/4 mb-2" />
          <Skeleton className="h-4 w-1/2" delay={0.1} />
        </div>
        <Skeleton className="h-8 w-8 rounded-full" delay={0.15} />
      </div>
      <div className="flex items-center gap-4 text-sm">
        <Skeleton className="h-4 w-16" delay={0.2} />
        <Skeleton className="h-4 w-16" delay={0.25} />
        <Skeleton className="h-4 w-16" delay={0.3} />
      </div>
    </div>
  );
}
