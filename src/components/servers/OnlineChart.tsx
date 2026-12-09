"use client";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
export type Point = { t: string; players: number };
export default function OnlineChart({ points }: { points: Point[] }) {
  if (points.length === 0) return <div className="grid h-72 w-full place-items-center rounded-md bg-[#F2F1EA]/60"><p className="label">История появится после первых проверок</p></div>;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs><linearGradient id="forest" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0E2A1F" stopOpacity={0.35} /><stop offset="100%" stopColor="#0E2A1F" stopOpacity={0} /></linearGradient></defs>
          <XAxis dataKey="t" tick={{ fontSize: 11, fill: "#6B7268" }} tickLine={false} axisLine={{ stroke: "#161A17", strokeOpacity: 0.1 }} interval="preserveStartEnd" minTickGap={40} />
          <YAxis tick={{ fontSize: 11, fill: "#6B7268" }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={{ background: "#0E2A1F", border: "none", borderRadius: 8, color: "#F2F1EA", fontSize: 12 }} labelStyle={{ color: "#C9F24D" }} />
          <Area type="monotone" dataKey="players" stroke="#0E2A1F" strokeWidth={2} fill="url(#forest)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}