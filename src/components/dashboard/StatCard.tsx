import type { LucideIcon } from "lucide-react";
export default function StatCard({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className="card-shadow rounded-lg border border-[#161A17]/10 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="label">{label}</p>
        <Icon className="h-4 w-4 text-[#6B7268]" />
      </div>
      <p className="font-display mt-3 text-3xl font-bold">{value}</p>
      {hint && <p className="label mt-1">{hint}</p>}
    </div>
  );
}
export function SectionCard({ title, sub, children, action }: { title: string; sub?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="card-shadow rounded-lg border border-[#161A17]/10 bg-white">
      <div className="hairline flex items-center justify-between px-5 py-4">
        <div>
          <h2 className="font-display text-xl font-bold">{title}</h2>
          {sub && <p className="label mt-0.5">{sub}</p>}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}
export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-[#161A17]/20 p-10 text-center">
      <p className="font-display text-xl font-bold">{title}</p>
      <p className="label mt-2">{text}</p>
    </div>
  );
}
