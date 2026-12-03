import Link from "next/link";
import { ArrowLeft, Puzzle } from "lucide-react";
export const metadata = { title: "Плагины - GAMEPORT", description: "Плагины выдачи и мониторинга для игровых серверов." };
const PLUGINS = [
  { name: "GamePort.Monitor", game: "Rust (Oxide/uMod)", desc: "Отправляет онлайн и статус в мониторинг каждые 60 секунд, принимает команды выдачи из очереди." },
  { name: "GamePort.Donate", game: "DayZ (Expansion)", desc: "Выдача покупок из автодоната: киты, VIP, транспорт — через RCON-очередь с подтверждением." },
  { name: "GamePort.Votes", game: "CS2 (CounterStrikeSharp)", desc: "Напоминает игрокам проголосовать, начисляет бонус за голос с сайта." },
  { name: "GamePort.A2S", game: "любой (общий)", desc: "Универсальный пушер статуса по A2S-протоколу для игр без готового плагина." },
];
export default function PluginsDocsPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/docs/api" className="label mb-8 inline-flex items-center gap-2 hover:text-[#0E2A1F]">
        <ArrowLeft className="h-4 w-4" /> Документация API
      </Link>
      <div className="hairline mb-8 pb-4">
        <p className="label mb-2 flex items-center gap-2"><Puzzle className="h-4 w-4 text-[#B45309]" /> Интеграции / сторона сервера</p>
        <h1 className="font-display text-5xl font-bold">Плагины</h1>
        <p className="mt-3 text-sm text-[#6B7268]">Серверные плагины связывают игру с мониторингом и автодонатом. Скачивание — из кабинета владельца после подтверждения сервера.</p>
      </div>
      <div className="space-y-4">
        {PLUGINS.map((p) => (
          <div key={p.name} className="card-shadow rounded-xl border border-[#161A17]/10 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">{p.name}</h2>
              <span className="rounded bg-[#161A17]/5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6B7268]">{p.game}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7268]">{p.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 rounded-xl bg-[#0E2A1F] p-6 text-[#F2F1EA]">
        <p className="label text-[#C9F24D]">Требования</p>
        <ul className="mt-3 list-inside list-disc space-y-1.5 text-sm text-[#F2F1EA]/70">
          <li>Сервер добавлен и подтверждён в мониторинге</li>
          <li>Активный API-ключ с правом <code className="font-mono text-xs">server:push</code></li>
          <li>Открытый query-порт (A2S) для сверки данных</li>
        </ul>
      </div>
    </div>
  );
}
