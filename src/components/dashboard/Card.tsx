import type { LucideIcon } from "lucide-react";
type AnyProps = {
  icon?: LucideIcon;
  title?: string;
  heading?: string;
  subtitle?: string;
  description?: string;
  action?: React.ReactNode;
  cta?: React.ReactNode;
  button?: React.ReactNode;
  accent?: string;
  className?: string;
  children?: React.ReactNode;
};
const cx = (...a: any[]) => a.filter(Boolean).join(" ");
export function SectionCard(p: AnyProps) {
  const Icon = p.icon;
  const title = p.title ?? p.heading;
  const subtitle = p.subtitle ?? p.description;
  const action = p.action ?? p.cta ?? p.button;
  const accent = p.accent || "#10B981";
  return (
    <section className={cx("rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6", p.className)}>
      {(title || Icon || action) ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {Icon ? (
              <span className="inline-grid h-9 w-9 place-items-center rounded-lg" style={{ background: accent + "22", color: accent }}>
                <Icon className="h-4 w-4" />
              </span>
            ) : null}
            <div>
              {title ? <h2 className="font-display text-xl font-black text-white">{title}</h2> : null}
              {subtitle ? <p className="mt-1 text-sm text-[#9AA3AF]">{subtitle}</p> : null}
            </div>
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {p.children}
    </section>
  );
}
export function EmptyState(p: AnyProps) {
  const Icon = p.icon;
  const title = p.title ?? p.heading;
  const description = p.description ?? p.text ?? p.message;
  const action = p.action ?? p.cta ?? p.button;
  const accent = p.accent || "#6B7268";
  return (
    <div className={cx("grid place-items-center rounded-xl border border-dashed border-white/15 bg-[#0F1113] px-6 py-12 text-center", p.className)}>
      {Icon ? (
        <span className="mb-4 inline-grid h-12 w-12 place-items-center rounded-full" style={{ background: accent + "1f", color: accent }}>
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
      {title ? <p className="font-display text-lg font-black text-white">{title}</p> : null}
      {description ? <p className="mt-2 max-w-sm text-sm text-[#9AA3AF]">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
      {p.children}
    </div>
  );
}