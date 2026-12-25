"use client";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type SnapPoint = {
  serverId: string;
  bucket: string;
  players: number;
  onlineChecks: number;
  totalChecks: number;
  pingMs: number | null;
};

export type VotePoint = {
  day: string;
  votes: number;
};

type Srv = { id: string; name: string };

const COLORS = ["#FF6A00", "#10B981", "#F59E0B", "#60A5FA", "#A78BFA", "#F472B6", "#C7CDD6"];

const tooltipStyle = {
  background: "#17171A",
  border: "1px solid rgba(255,255,255,0.10)",
  borderRadius: 12,
  color: "#F5F6F7",
} as const;

function fmt(n: number) {
  return n.toLocaleString("ru-RU");
}

function pct(n: number) {
  return `${n}%`;
}

function bucketLabel(iso: string) {
  try {
    return new Date(iso).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso.slice(5, 16).replace("T", " ");
  }
}

function Stat({
  label,
  value,
  hint,
  tone = "text-white",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#121214] p-4">
      <p className="label text-[#9A9186]">{label}</p>
      <p className={`font-display mt-2 text-2xl font-black tabular-nums ${tone}`}>{value}</p>
      {hint && <p className="label mt-1 text-[#9AA3AF]">{hint}</p>}
    </div>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/15 bg-[#0F0F12] p-10 text-center">
      <p className="font-display text-lg font-black text-white">{title}</p>
      <p className="label mt-2 text-[#9A9186]">{text}</p>
    </div>
  );
}

export default function AnalyticsCharts({
  servers,
  snapshots,
  votes,
}: {
  servers: Srv[];
  snapshots: SnapPoint[];
  votes: VotePoint[];
}) {
  const byBucket = new Map<string, Record<string, string | number>>();

  for (const s of snapshots) {
    const row = byBucket.get(s.bucket) ?? { label: bucketLabel(s.bucket) };
    row[s.serverId] = s.players;
    byBucket.set(s.bucket, row);
  }

  const lineData = [...byBucket.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, row]) => row);

  const uptimeRows = servers
    .map((s) => {
      const pts = snapshots.filter((x) => x.serverId === s.id);
      const total = pts.reduce((a, b) => a + b.totalChecks, 0);
      const online = pts.reduce((a, b) => a + b.onlineChecks, 0);
      return {
        name: s.name,
        uptime: total ? Math.round((online / total) * 100) : 0,
        total,
        online,
      };
    })
    .filter((r) => r.total > 0);

  const voteRows = votes.map((v) => ({
    day: v.day.slice(5),
    votes: v.votes,
  }));

  const totalVotes = votes.reduce((a, b) => a + b.votes, 0);
  const avgPlayers = snapshots.length
    ? Math.round(snapshots.reduce((a, b) => a + b.players, 0) / snapshots.length)
    : 0;
  const peakPlayers = snapshots.reduce((a, b) => Math.max(a, b.players), 0);
  const totalChecks = snapshots.reduce((a, b) => a + b.totalChecks, 0);
  const onlineChecks = snapshots.reduce((a, b) => a + b.onlineChecks, 0);
  const uptime = totalChecks ? Math.round((onlineChecks / totalChecks) * 100) : 0;
  const pingPoints = snapshots.filter((s) => s.pingMs != null);
  const avgPing = pingPoints.length
    ? Math.round(pingPoints.reduce((a, b) => a + (b.pingMs ?? 0), 0) / pingPoints.length)
    : 0;

  if (servers.length === 0) {
    return <Empty title="Нет подтверждённых серверов" text="Подтверди владение, чтобы увидеть аналитику." />;
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Средний онлайн"
          value={fmt(avgPlayers)}
          hint="по часовым агрегатам"
          tone="text-[#FF6A00]"
        />
        <Stat
          label="Пик онлайна"
          value={fmt(peakPlayers)}
          hint="за 7 дней"
          tone="text-white"
        />
        <Stat
          label="Аптайм"
          value={pct(uptime)}
          hint={`${fmt(onlineChecks)} из ${fmt(totalChecks)} проверок`}
          tone={uptime >= 90 ? "text-[#10B981]" : uptime >= 70 ? "text-[#F59E0B]" : "text-[#FF4D4D]"}
        />
        <Stat
          label="Голоса"
          value={fmt(totalVotes)}
          hint="реальные голоса за 7 дней"
          tone="text-[#F59E0B]"
        />
      </div>

      <section className="rounded-xl border border-white/10 bg-[#121214] p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-black text-white">Онлайн по часам</h2>
            <p className="label mt-1 text-[#9A9186]">
              Каждая точка — усреднение A2S-снапшотов за час. Нет ответа — нет точки.
            </p>
          </div>
          <p className="label text-[#9AA3AF]">{servers.length} сервер(ов)</p>
        </div>

        {snapshots.length === 0 ? (
          <Empty
            title="Снапшотов ещё нет"
            text="Крон опроса пишет историю после первых успешных A2S-проверок. Вернись через 5–10 минут."
          />
        ) : (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={lineData} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <defs>
                  {servers.map((s, i) => {
                    const c = COLORS[i % COLORS.length];
                    return (
                      <linearGradient key={s.id} id={`grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={c} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={c} stopOpacity={0.02} />
                      </linearGradient>
                    );
                  })}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#9AA3AF" }} />
                <YAxis tick={{ fontSize: 10, fill: "#9AA3AF" }} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12, color: "#C7CDD6" }} />
                {servers.map((s, i) => {
                  const c = COLORS[i % COLORS.length];
                  return (
                    <Area
                      key={s.id}
                      type="monotone"
                      dataKey={s.id}
                      name={s.name}
                      stroke={c}
                      fill={`url(#grad-${i})`}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 3 }}
                    />
                  );
                })}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-[#121214] p-5">
          <h2 className="font-display text-xl font-black text-white">Аптайм по серверам</h2>
          <p className="label mt-1 mb-4 text-[#9A9186]">Доля online-проверок за 7 дней.</p>

          {uptimeRows.length === 0 ? (
            <Empty title="Нет данных опроса" text="Аптайм появится после первых снапшотов." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={uptimeRows} layout="vertical" margin={{ top: 4, right: 18, bottom: 0, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: "#9AA3AF" }} unit="%" />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: "#C7CDD6" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="uptime" fill="#10B981" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-white/10 bg-[#121214] p-5">
          <h2 className="font-display text-xl font-black text-white">Голоса по дням</h2>
          <p className="label mt-1 mb-4 text-[#9A9186]">Только подтверждённые голоса пользователей.</p>

          {voteRows.length === 0 ? (
            <Empty title="Голосов пока нет" text="Попроси игроков проголосовать или включи автоголоса в PRO." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={voteRows} margin={{ top: 4, right: 12, bottom: 0, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9AA3AF" }} />
                  <YAxis tick={{ fontSize: 10, fill: "#9AA3AF" }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="votes" fill="#FF6A00" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {avgPing > 0 && (
        <p className="label text-center text-[#9A9186]">
          Средний пинг по online-проверкам: {fmt(avgPing)} мс
        </p>
      )}
    </div>
  );
}