"use client";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
type Snap = { serverId: string; t: string; players: number };
type Vote = { serverId: string; day: string };
type Srv = { id: string; name: string };
export default function AnalyticsCharts({ snapshots, votes, servers }: { snapshots: Snap[]; votes: Vote[]; servers: Srv[] }) {
  const byHour = new Map<string, Record<string, number>>();
  for (const s of snapshots) {
    const h = s.t.slice(0, 13);
    const rec = byHour.get(h) ?? {};
    rec[s.serverId] = s.players;
    byHour.set(h, rec);
  }
  const lineData = [...byHour.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([h, rec]) => ({ h: h.slice(5, 13).replace("T", " "), ...rec }));
  const byDay = new Map<string, number>();
  for (const v of votes) byDay.set(v.day, (byDay.get(v.day) ?? 0) + 1);
  const barData = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, n]) => ({ day: day.slice(5), votes: n }));
  const colors = ["#FF6A00", "#FFB020", "#FF8A3D", "#4CC3FF", "#FF4D4D"];
  return (
    <div className="mt-8 space-y-8">
      <div className="rounded-lg border border-white/10 bg-[#121214] p-5">
        <p className="label mb-4">Онлайн по часам (7 дней)</p>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={lineData}>
              <XAxis dataKey="h" tick={{ fontSize: 10, fill: "#9AA3AF" }} />
              <YAxis tick={{ fontSize: 10, fill: "#9AA3AF" }} />
              <Tooltip contentStyle={{ background: "#17171A", border: "1px solid rgba(255,255,255,0.1)", color: "#F5F6F7" }} />
              <Legend />
              {servers.map((s, i) => <Area key={s.id} type="monotone" dataKey={s.id} name={s.name} stroke={colors[i % colors.length]} fill={colors[i % colors.length]} fillOpacity={0.15} />)}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="rounded-lg border border-white/10 bg-[#121214] p-5">
        <p className="label mb-4">Голоса по дням</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData}><XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9AA3AF" }} /><YAxis tick={{ fontSize: 10, fill: "#9AA3AF" }} /><Tooltip contentStyle={{ background: "#17171A", border: "1px solid rgba(255,255,255,0.1)", color: "#F5F6F7" }} /><Bar dataKey="votes" fill="#FF6A00" /></BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}