import Link from "next/link";
import { ArrowLeft } from "lucide-react";
export default function StubPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-20">
      <Link href="/" className="label mb-6 inline-flex items-center gap-2 hover:text-[#0E2A1F]">
        <ArrowLeft className="h-4 w-4" /> На главную
      </Link>
      <div className="hairline mb-8 pb-4">
        <p className="label mb-2">В РАЗРАБОТКЕ</p>
        <h1 className="font-display text-5xl font-bold md:text-6xl">Календарь вайпов</h1>
        <p className="mt-3 max-w-xl text-[#6B7268]">Расписание вайпов всех серверов. Таймеры до следующего сброса, история, уведомления.</p>
      </div>
      <div className="rounded-lg border border-dashed border-[#161A17]/20 bg-white p-16 text-center">
        <p className="font-display text-2xl font-bold">Раздел запускается</p>
        <p className="label mt-2">Сигнал будет получен в ближайшее время</p>
      </div>
    </div>
  );
}