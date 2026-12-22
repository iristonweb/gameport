import { Wrench, Type, Bomb, Drumstick } from "lucide-react";
import NickGenerator from "@/components/tools/NickGenerator";
import RaidCalculator from "@/components/tools/RaidCalculator";
import NutritionCalculator from "@/components/tools/NutritionCalculator";
export const metadata = {
  title: "Утилиты - GAMEPORT",
  description: "Генератор ников, калькулятор рейда Rust и калькулятор питания DayZ.",
};
const TOOLS = [
  { icon: Type, num: "01", title: "Генератор ников", desc: "Сотни сочетаний: сталкерские позывные, бандитские клички и геройские теги.", comp: <NickGenerator /> },
  { icon: Bomb, num: "02", title: "Калькулятор рейда Rust", desc: "Сколько взрывчатки нужно на стену, дверь или турель — считаем по актуальным HP.", comp: <RaidCalculator /> },
  { icon: Drumstick, num: "03", title: "Калькулятор питания DayZ", desc: "Набери калории, воду и витамины из реальных продуктов Черноруссии.", comp: <NutritionCalculator /> },
];
export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-12">
      <div className="hairline mb-10 flex items-end justify-between pb-4">
        <div>
          <p className="label mb-2 flex items-center gap-2"><Wrench className="h-4 w-4 text-[#FFB020]" /> Инструменты / выживальщику</p>
          <h1 className="font-display text-5xl font-bold md:text-6xl">Утилиты</h1>
          <p className="mt-3 max-w-xl text-sm text-[#9A9186]">Всё работает прямо в браузере, без отправки данных. Новые инструменты добавляем по запросам из тикетов.</p>
        </div>
        <p className="label hidden md:block">{TOOLS.length} инструмента</p>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {TOOLS.map((t) => (
          <section key={t.num} className="card-shadow flex flex-col rounded-xl border border-white/10 bg-[#121214]">
            <div className="hairline flex items-start justify-between px-6 py-5">
              <div>
                <p className="font-display text-lg font-bold text-[#FFB020]">{t.num}</p>
                <h2 className="font-display mt-1 text-2xl font-bold">{t.title}</h2>
                <p className="mt-2 text-sm text-[#9A9186]">{t.desc}</p>
              </div>
              <t.icon className="h-6 w-6 shrink-0 text-[#9A9186]" />
            </div>
            <div className="flex-1 p-6 pt-4">{t.comp}</div>
          </section>
        ))}
      </div>
      <p className="label mt-12 text-center">Хочешь свой калькулятор? Опиши задачу в <a href="/dashboard/tickets" className="underline">тикете</a> — добавим в этот раздел</p>
    </div>
  );
}
