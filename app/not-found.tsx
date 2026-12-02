import Link from "next/link";
import { ArrowLeft } from "lucide-react";
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[1400px] flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-8 grid h-20 w-20 place-items-center rounded-xl border border-[#161A17]/10 bg-white"><span className="font-display text-3xl font-bold text-[#0E2A1F]">G</span></div>
      <p className="label mb-4 text-[#C9F24D]">404 / СИГНАЛ ПОТЕРЯН</p>
      <h1 className="font-display text-6xl font-bold md:text-8xl">Нет связи</h1>
      <p className="mt-4 max-w-md text-[#6B7268]">
        Страница перемещена, удалена или никогда не существовала. Проверь координаты.
      </p>
      <div className="mt-10 flex gap-3">
        <Link href="/" className="flex items-center gap-2 rounded-md bg-[#0E2A1F] px-6 py-3 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]">
          <ArrowLeft className="h-4 w-4" /> На главную
        </Link>
        <Link href="/servers" className="rounded-md border border-[#161A17]/10 bg-white px-6 py-3 text-sm font-semibold hover:bg-[#F2F1EA]">
          К мониторингу
        </Link>
      </div>
      <p className="label mt-16 text-[#6B7268]/50">arn1::midm1-{Date.now().toString(16)}</p>
    </div>
  );
}