"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Copy, Check } from "lucide-react";
const LEFT = ["Седой", "Быстрый", "Тихий", "Дальний", "Суровый", "Молчаливый", "Старый", "Железный", "Северный", "Пепельный", "Грозовой", "Ночной"];
const RIGHT = ["Волк", "Кабан", "Стрелок", "Сталкер", "Призрак", "Гонец", "Каратель", "Сыч", "Барон", "Химик", "Сапёр", "Хантер"];
const CLANS = ["Z.O.N.A", "ЧН", "Долг", "Свобода", "Наёмники", "Бандиты", "О-Сознание"];
function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
export default function NickGenerator() {
  const [nicks, setNicks] = useState<string[]>([]);
  const [clan, setClan] = useState("");
  useEffect(() => { setNicks(gen()); setClan(pick(CLANS)); }, []);
  const [copied, setCopied] = useState<string | null>(null);
  function gen(): string[] {
    return Array.from({ length: 6 }, () => {
      const base = `${pick(LEFT)}_${pick(RIGHT)}`;
      return Math.random() > 0.55 ? `${base}${Math.floor(Math.random() * 98) + 1}` : base;
    });
  }
  const copy = async (n: string) => {
    try { await navigator.clipboard.writeText(n); } catch { /* noop */ }
    setCopied(n);
    setTimeout(() => setCopied(null), 1500);
  };
  return (
    <div>
      <button onClick={() => setNicks(gen())} className="flex w-full items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-2.5 text-sm font-bold text-black hover:bg-[#FF8A3D]">
        <RefreshCw className="h-4 w-4" /> Сгенерировать
      </button>
      <ul className="mt-4 space-y-2">
        {nicks.map((n) => (
          <li key={n}>
            <button onClick={() => copy(n)} className="flex w-full items-center justify-between rounded-md border border-[white]/10 bg-[white]/50 px-3 py-2 font-mono text-sm transition-colors hover:border-[#FF6A00]">
              <span>{n}</span>
              {copied === n ? <Check className="h-4 w-4 text-[#FF8A3D]" /> : <Copy className="h-4 w-4 text-[#6B7268]" />}
            </button>
          </li>
        ))}
      </ul>
      <p className="label mt-4">клан-тег: <span className="text-[white]">{clan}</span></p>
    </div>
  );
}
