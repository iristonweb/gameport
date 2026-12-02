"use client";
import { useMemo, useState } from "react";
const TARGETS = [
  { id: "wood-wall", label: "Деревянная стена", hp: 250 },
  { id: "stone-wall", label: "Каменная стена", hp: 500 },
  { id: "metal-wall", label: "Металлическая стена", hp: 1000 },
  { id: "hq-wall", label: "Высококач. стена", hp: 2000 },
  { id: "wood-door", label: "Деревянная дверь", hp: 200 },
  { id: "sheet-door", label: "Железная дверь", hp: 250 },
  { id: "garage", label: "Гаражная дверь", hp: 600 },
  { id: "armored-door", label: "Бронированная дверь", hp: 800 },
  { id: "tc", label: "Шкаф (TC)", hp: 1000 },
];
const AMMO = [
  { id: "explo", label: "Взрывчатка (C4)", dmg: 275, res: "взрывчатка" },
  { id: "rocket", label: "Ракета", dmg: 220, res: "ракета" },
  { id: "hvrocket", label: "Бронебойная ракета", dmg: 110, res: "бронебойная ракета" },
  { id: "satchel", label: "Сумка с взрывчаткой", dmg: 70, res: "сумка" },
  { id: "f1", label: "Граната F1", dmg: 225, res: "граната" },
  { id: "beancan", label: "Бобовая граната", dmg: 45, res: "бобовая граната" },
];
export default function RaidCalculator() {
  const [targetId, setTargetId] = useState("sheet-door");
  const [ammoId, setAmmoId] = useState("rocket");
  const target = TARGETS.find((t) => t.id === targetId)!;
  const ammo = AMMO.find((a) => a.id === ammoId)!;
  const count = useMemo(() => Math.max(1, Math.ceil(target.hp / ammo.dmg)), [target, ammo]);
  const waste = useMemo(() => {
    const per = count * ammo.dmg - target.hp;
    return per;
  }, [count, ammo, target]);
  return (
    <div className="space-y-4">
      <label className="block">
        <span className="label">Цель</span>
        <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#161A17]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0E2A1F]">
          {TARGETS.map((t) => <option key={t.id} value={t.id}>{t.label} · {t.hp} HP</option>)}
        </select>
      </label>
      <label className="block">
        <span className="label">Взрывчатка</span>
        <select value={ammoId} onChange={(e) => setAmmoId(e.target.value)} className="mt-1.5 w-full rounded-md border border-[#161A17]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0E2A1F]">
          {AMMO.map((a) => <option key={a.id} value={a.id}>{a.label} · {a.dmg} урона</option>)}
        </select>
      </label>
      <div className="rounded-lg bg-[#0E2A1F] p-4 text-center text-[#F2F1EA]">
        <p className="label text-[#C9F24D]">нужно</p>
        <p className="font-display text-4xl font-bold">{count}</p>
        <p className="label mt-1">{ammo.res}{count > 1 && !ammo.res.endsWith("а") ? "ов" : ""}</p>
        <p className="mt-2 font-mono text-xs text-[#F2F1EA]/50">перебор урона: {waste} · сера ≈ {count * 10}</p>
      </div>
      <p className="label">Данные баланса патча 2026 — округление вверх</p>
    </div>
  );
}
