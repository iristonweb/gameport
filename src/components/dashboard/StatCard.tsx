"use client";

import { motion } from "framer-motion";

type P = Record<string, any>;

const cx = (...a: any[]) => a.filter(Boolean).join(" ");

export default function StatCard(p: P) {
  const Icon = p.icon;
  const label = p.label ?? p.title;
  const value = p.value ?? p.metric;
  const hint = p.hint ?? p.description;
  const accent = p.accent || "#FF6A00";

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, scale: 1.015 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className={cx(
        "relative overflow-hidden rounded-xl border border-white/10 bg-[#121214] p-5",
        p.className
      )}
    >
      <div
        className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-20 blur-2xl"
        style={{ background: accent }}
      />

      {Icon ? (
        <div
          className="mb-3 inline-grid h-9 w-9 place-items-center rounded-lg"
          style={{ background: accent + "22", color: accent }}
        >
          <Icon className="h-4 w-4" />
        </div>
      ) : null}

      {p.children ?? (
        <>
          {label != null ? <p className="label mb-1 text-[#9AA3AF]">{label}</p> : null}
          {value != null ? <p className="font-display text-3xl font-black text-white">{value}</p> : null}
          {hint != null ? <p className="mt-1 text-xs text-[#6B7268]">{hint}</p> : null}
        </>
      )}
    </motion.div>
  );
}

export function SectionCard(p: P) {
  const Icon = p.icon;
  const title = p.title ?? p.heading;
  const subtitle = p.subtitle ?? p.description;
  const action = p.action ?? p.cta ?? p.button;
  const accent = p.accent || "#10B981";

  return (
    <section
      className={cx(
        "rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6",
        p.className
      )}
    >
      {(title || Icon || action) ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {Icon ? (
              <span
                className="inline-grid h-9 w-9 place-items-center rounded-lg"
                style={{ background: accent + "22", color: accent }}
              >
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

export function EmptyState(p: P) {
  const Icon = p.icon;
  const title = p.title ?? p.heading;
  const description = p.description ?? p.text ?? p.message;
  const action = p.action ?? p.cta ?? p.button;
  const accent = p.accent || "#6B7268";

  return (
    <div
      className={cx(
        "grid place-items-center rounded-xl border border-dashed border-white/15 bg-[#0F1113] px-6 py-12 text-center",
        p.className
      )}
    >
      {Icon ? (
        <span
          className="mb-4 inline-grid h-12 w-12 place-items-center rounded-full"
          style={{ background: accent + "1f", color: accent }}
        >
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