"use client";
import { useMemo, useState } from "react";
type Food = { name: string; kcal: number; water: number; w: number };
const FOODS: Food[] = [
  { name: "Консервы говяжьи", kcal: 400, water: 40, w: 1 },
  { name: "Сардины в масле", kcal: 350, water: 10, w: 0.5 },
  { name: "Рис варёный", kcal: 250, water: -20, w: 1 },
  { name: "Яблоко свежее", kcal: 90, water: 55, w: 0.4 },
  { name: "Кола тёплая", kcal: 150, water: 60, w: 0.3 },
  { name: "Грибы жареные", kcal: 120, water: -5, w: 0.5 },
  { name: "Мясо медведя", kcal: 600, water: 0, w: 1.2 },
  { name: "Вода в бутылке", kcal: 0, water: 100, w: 0.5 },
  { name: "Хлеб плесневелый", kcal: 300, water: -10, w: 0.6 },
  { name: "Клубника", kcal: 50, water: 70, w: 0.3 },
];
export default function NutritionCalculator() {
  const [portions, setPortions] = useState<Record<string, number>>({});
  const totals = useMemo(() => {
    let kcal = 0, water = 0, weight = 0;
    for (const f of FOODS) {
      const n = portions[f.name] ?? 0;
      kcal += f.kcal * n;
      water += f.water * n;
      weight += f.w * n;
    }
    return { kcal, water, weight };
  }, [portions]);
  const needKcal = 2200, needWater = 2500;
  return (
    <div className="space-y-4">
      <ul className="space-y-1.5">
        {FOODS.map((f) => {
          const n = portions[f.name] ?? 0;
          return (
            <li key={f.name} className="flex items-center justify-between gap-2 rounded-md border border-[#161A17]/10 px-3 py-1.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{f.name}</p>
                <p className="label">{f.kcal} ккал · {f.water > 0 ? "+" : ""}{f.water} вода</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => setPortions((p) => ({ ...p, [f.name]: Math.max(0, n - 1) }))} className="grid h-7 w-7 place-items-center rounded border border-[#161A17]/15 text-sm font-bold hover:bg-[#F2F1EA]">−</button>
                <span className="w-6 text-center font-mono text-sm font-bold">{n}</span>
                <button onClick={() => setPortions((p) => ({ ...p, [f.name]: n + 1 }))} className="grid h-7 w-7 place-items-center rounded border border-[#161A17]/15 text-sm font-bold hover:bg-[#F2F1EA]">+</button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="space-y-2 rounded-lg bg-[#0E2A1F] p-4 font-mono text-sm text-[#F2F1EA]">
        <div className="flex justify-between"><span className="text-[#F2F1EA]/60">калории</span><span>{totals.kcal} / {needKcal} ккал</span></div>
        <div className="h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-[#C9F24D]" style={{ width: `${Math.min(100, (totals.kcal / needKcal) * 100)}%` }} /></div>
        <div className="flex justify-between pt-1"><span className="text-[#F2F1EA]/60">вода</span><span>{Math.round(totals.water * 10)} / {needWater} мл</span></div>
        <div className="h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-[#38BDF8]" style={{ width: `${Math.min(100, (totals.water * 10 / needWater) * 100)}%` }} /></div>
        <p className="pt-1 text-xs text-[#F2F1EA]/50">вес рюкзака ≈ {totals.weight.toFixed(1)} кг</p>
      </div>
    </div>
  );
}
