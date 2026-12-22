import type { LucideIcon } from "lucide-react";
type SectionProps = {
  title?: string;
  sub?: string;
  action?: React.ReactNode;
  icon?: LucideIcon;
  accent?: string;
  className?: string;
  children?: React.ReactNode;
};
type EmptyProps = {
  title?: string;
  text?: string;
  icon?: LucideIcon;
  accent?: string;
  className?: string;
  children?: React.ReactNode;
};
const cx = (...a: any[]) => a.filter(Boolean).join(" ");
export function SectionCard(p: SectionProps) {
  const Icon = p.icon;
  const accent = p.accent || "#FF6A00";
  return (
    <section className={cx("rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6", p.className)}>
      {(p.title || Icon || p.action) ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {Icon ? (
              <span className="inline-grid h-9 w-9 place-items-center rounded-lg" style={{ background: accent + "22", color: accent }}>
                <Icon className="h-4 w-4" />
              </span>
            ) : null}
            <div>
              {p.title ? <h2 className="font-display text-xl font-black text-white">{p.title}</h2> : null}
              {p.sub ? <p className="mt-1 text-sm text-[#9AA3AF]">{p.sub}</p> : null}
            </div>
          </div>
          {p.action ? <div className="shrink-0">{p.action}</div> : null}
        </div>
      ) : null}
      {p.children}
    </section>
  );
}
export function EmptyState(p: EmptyProps) {
  const Icon = p.icon;
  const accent = p.accent || "#9A9186";
  return (
    <div className={cx("grid place-items-center rounded-xl border border-dashed border-white/15 bg-[#0F1113] px-6 py-12 text-center", p.className)}>
      {Icon ? (
        <span className="mb-4 inline-grid h-12 w-12 place-items-center rounded-full" style={{ background: accent + "1f", color: accent }}>
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
      {p.title ? <p className="font-display text-lg font-black text-white">{p.title}</p> : null}
      {p.text ? <p className="mt-2 max-w-sm text-sm text-[#9AA3AF]">{p.text}</p> : null}
      {p.children}
    </div>
  );
}