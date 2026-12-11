"use client";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
export type Point = { t: string; players: number };
export default function OnlineChart({ points }: { points: Point[] }) {
  if (points.length === 0) return <div className="grid h-72 w-full place-items-center rounded-md bg-white/5"><p className="label">РСЃС‚РѕСЂРёСЏ РїРѕСЏРІРёС‚СЃСЏ РїРѕСЃР»Рµ РїРµСЂРІС‹С… РїСЂРѕРІРµСЂРѕРє</p></div>;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs><linearGradient id="ember" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FF6A00" stopOpacity={0.4} /><stop offset="100%" stopColor="#FF6A00" stopOpacity={0} /></linearGradient></defs>
          <XAxis dataKey="t" tick={{ fontSize: 11, fill: "#9AA3AF" }} tickLine={false} axisLine={{ stroke: "rgba(255,255,255,0.1)" }} interval="preserveStartEnd" minTickGap={40} />
          <YAxis tick={{ fontSize: 11, fill: "#9AA3AF" }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={{ background: "#17171A", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#F5F6F7", fontSize: 12 }} labelStyle={{ color: "#FF6A00" }} />
          <Area type="monotone" dataKey="players" stroke="#FF6A00" strokeWidth={2} fill="url(#ember)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}