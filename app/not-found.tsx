import Link from "next/link";
import { ArrowLeft } from "lucide-react";
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[1400px] flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-8 grid h-20 w-20 place-items-center rounded-xl border border-white/10 bg-[#121214]"><span className="font-display text-3xl font-bold text-[#FF6A00]">G</span></div>
      <p className="label mb-4 text-[#FFB020]">404 / СИГНАЛ ПОТЕРЯН</p>
      <h1 className="font-display text-6xl font-bold md:text-8xl">Нет связи</h1>
      <p className="mt-4 max-w-md text-[#9A9186]">
        Страница перемещена, удалена или никогда не существовала. Проверь координаты.
      </p>
      <div className="mt-10 flex gap-3">
        <Link href="/" className="flex items-center gap-2 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]">
          <ArrowLeft className="h-4 w-4" /> На главную
        </Link>
        <Link href="/servers" className="rounded-md border border-white/10 bg-[#121214] px-6 py-3 text-sm font-semibold hover:bg-white/5">
          К мониторингу
        </Link>
      </div>
    </div>
  );
}