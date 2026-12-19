import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";
export default function LegalPage({ label, title, updated, children }: { label: string; title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="label mb-8 inline-flex items-center gap-2 hover:text-[#0D1110]">
        <ArrowLeft className="h-4 w-4" /> На главную
      </Link>
      <header className="hairline mb-8 pb-4">
        <p className="label mb-2 flex items-center gap-2"><Scale className="h-4 w-4 text-[#B45309]" /> {label}</p>
        <h1 className="font-display text-5xl font-bold">{title}</h1>
        <p className="label mt-3">редакция от {updated}</p>
      </header>
      <div className="space-y-8">{children}</div>
    </div>
  );
}
export function LegalSection({ num, title, children }: { num: string; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display flex items-baseline gap-3 text-2xl font-bold">
        <span className="text-[#F59E0B]">{num}</span> {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-[#2A312B]">{children}</div>
    </section>
  );
}
