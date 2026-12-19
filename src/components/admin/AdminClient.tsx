"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Shield,
  Server,
  Users,
  CreditCard,
  Trophy,
  Gift,
  FileText,
  RefreshCw,
  Trash2,
  Rocket,
  Check,
  Search,
  Download,
  Settings,
  History,
  Plus,
  Pencil,
  Layers,
} from "lucide-react";
type Row = Record<string, any>;
const TABS = [
  { id: "overview", label: "Обзор", icon: Shield },
  { id: "servers", label: "Серверы", icon: Server },
  { id: "users", label: "Пользователи", icon: Users },
  { id: "payments", label: "Платежи", icon: CreditCard },
  { id: "votes", label: "Голоса", icon: Trophy },
  { id: "giveaways", label: "Розыгрыши", icon: Gift },
  { id: "blog", label: "Блог", icon: FileText },
  { id: "promo", label: "Промокоды", icon: Gift },
  { id: "projects", label: "Проекты", icon: Layers },
  { id: "tickets", label: "Тикеты", icon: FileText },
  { id: "moderation", label: "Модерация", icon: Shield },
  { id: "audit", label: "Аудит", icon: History },
  { id: "settings", label: "Настройки", icon: Settings },
] as const;
type TabId = (typeof TABS)[number]["id"];
const COLS: Record<TabId, string[]> = {
  overview: [],
  servers: ["name", "address", "port", "status", "currentPlayers", "votes", "isVip", "playersSuspect"],
  users: ["name", "steamId", "role", "premiumTier", "premiumExpiresAt", "boosters"],
  payments: ["id", "amount", "status", "provider", "createdAt"],
  votes: ["serverId", "userId", "votedDay"],
  giveaways: ["title", "prize", "status", "participants", "endDate"],
  blog: ["title", "slug", "published", "publishedAt"],
  promo: ["code", "discount", "type", "currentUses", "maxUses", "isActive", "expiresAt"],
  projects: ["name", "slug", "serverCount", "onlineCount", "players", "votes", "isVerified"],
  tickets: ["subject", "status", "priority", "response", "createdAt"],
  moderation: ["serverName", "serverAddress", "serverPort", "status", "createdAt"],
  audit: ["adminId", "action", "target", "createdAt"],
  settings: [],
};
export default function AdminClient() {
  const [tab, setTab] = useState<TabId>("overview");
  const [rows, setRows] = useState<Row[]>([]);
  const [stats, setStats] = useState<Row | null>(null);
  const [env, setEnv] = useState<Row | null>(null);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [gw, setGw] = useState({ title: "", prize: "", days: 7 });
  const [post, setPost] = useState({ title: "", slug: "", category: "news", content: "" });
  const [proj, setProj] = useState({ name: "", slug: "", description: "", website: "", discord: "", vk: "" });
  const load = useCallback(async (t: TabId) => {
    setLoading(true);
    setMsg(null);
    try {
      if (t === "settings") {
        const r = await fetch("/api/admin/settings");
        const d = await r.json();
        setEnv(d.env ?? null);
        setRows([]);
        setStats(null);
        return;
      }
      const r = await fetch("/api/admin/" + t);
      if (r.status === 403) {
        setMsg("Нет доступа");
        setRows([]);
        setStats(null);
        return;
      }
      const d = await r.json();
      setRows(Array.isArray(d.rows) ? d.rows : []);
      setStats(d.stats ?? null);
    } catch {
      setMsg("Ошибка загрузки");
      setRows([]);
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load(tab);
  }, [tab, load]);
  const endpointFor = (t: TabId) => (t === "servers" ? "/api/admin/server-quick" : "/api/admin/" + t);
  const act = async (method: string, body: Row, reload = true) => {
    setLoading(true);
    setMsg(null);
    try {
      const r = await fetch(endpointFor(tab), {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      setMsg(d.ok ? "Готово" + (d.winner ? " · победитель: " + d.winner : "") : (d.error ?? "Ошибка"));
      if (reload) await load(tab);
    } catch {
      setMsg("Ошибка запроса");
    } finally {
      setLoading(false);
    }
  };
  const del = (id: string) => {
    if (confirm("Удалить запись " + id + "?")) act("DELETE", { id });
  };
  const editServer = (r: Row) => {
    const name = prompt("Название сервера", r.name);
    if (name === null) return;
    const address = prompt("Адрес", r.address);
    if (address === null) return;
    const portRaw = prompt("Порт", String(r.port));
    if (portRaw === null) return;
    const port = Number(portRaw);
    if (!Number.isFinite(port)) {
      setMsg("Некорректный порт");
      return;
    }
    act("PATCH", { id: r.id, name, address, port });
  };
  const grant = (id: string, tier: string, lifetime: boolean) => act("PATCH", { id, premiumTier: tier, lifetime });
  const addBoosters = (id: string, cur: number) => {
    const raw = prompt("Бустеров всего", String(cur));
    if (raw === null) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) {
      setMsg("Некорректное число бустеров");
      return;
    }
    act("PATCH", { id, boosters: n });
  };
  const filtered = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  const cell = (r: Row, k: string) => {
    const v = r[k];
    if (v == null) return k === "premiumExpiresAt" ? "бессрочно" : "-";
    if (typeof v === "boolean") return v ? "да" : "нет";
    if (k.endsWith("At") || k === "timestamp" || k === "endDate") {
      const d = new Date(v);
      return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("ru-RU");
    }
    if (k === "amount") return (Number(v) / 100).toFixed(0) + " ₽";
    if (k === "response" || k === "message" || k === "description" || k === "content") {
      const s = String(v);
      return s.length > 90 ? s.slice(0, 90) + "…" : s;
    }
    return String(v);
  };
  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label mb-1 text-[#FF6A00]">Панель управления</p>
          <h1 className="font-display text-4xl font-black text-white">Админка GAMEPORT</h1>
        </div>
        <div className="flex gap-2">
          {["servers", "users", "payments", "votes"].includes(tab) && (
            <button
              onClick={() => window.open("/api/admin/export?resource=" + tab)}
              className="inline-flex items-center gap-2 rounded-md bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/15"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
          )}
          <button
            onClick={() => load(tab)}
            className="inline-flex items-center gap-2 rounded-md bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/15"
          >
            <RefreshCw className="h-4 w-4" /> Обновить
          </button>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setQ("");
            }}
            className={
              "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-bold " +
              (tab === t.id
                ? "bg-[#FF6A00] text-black"
                : "bg-white/5 text-[#9AA3AF] hover:bg-white/10 hover:text-white")
            }
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>
      {msg && <p className="label mt-4 text-[#FF6A00]">{msg}</p>}
      {tab !== "overview" && tab !== "settings" && (
        <div className="mt-4 flex items-center gap-2 rounded-md border border-white/10 bg-[#121214] px-3 py-2">
          <Search className="h-4 w-4 text-[#9AA3AF]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск по таблице…"
            className="w-full bg-transparent text-sm text-white outline-none"
          />
        </div>
      )}
      {loading && <p className="label mt-6">Загрузка…</p>}
      {tab === "overview" && stats && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Серверов", stats.servers],
            ["Онлайн", stats.online],
            ["Пользователей", stats.users],
            ["Premium", stats.premium],
            ["Платежей", stats.payments],
            ["Выручка", (Number(stats.revenue ?? 0) / 100).toFixed(0) + " ₽"],
            ["Голосов сегодня", stats.votesToday],
            ["Тикетов", stats.ticketsOpen ?? 0],
            ["Модераций", stats.moderationPending ?? 0],
          ].map(([l, v]) => (
            <div key={String(l)} className="lift rounded-lg border border-white/10 bg-[#121214] p-5">
              <p className="label mb-1">{l}</p>
              <p className="font-display text-3xl font-black text-[#FF6A00]">{v}</p>
            </div>
          ))}
        </div>
      )}
      {tab === "settings" && env && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(env).map(([k, v]) => (
            <div key={k} className="rounded-lg border border-white/10 bg-[#121214] p-4">
              <p className="label mb-1">{k}</p>
              <p className={"font-bold " + (v ? "text-[#FF8A3D]" : "text-[#FF4D4D]")}>{v ? "configured" : "missing"}</p>
            </div>
          ))}
          <button
            onClick={async () => {
              const r = await fetch("/api/admin/notify-test", { method: "POST" });
              setMsg(r.ok ? "Тест отправлен" : "Ошибка");
            }}
            className="rounded-lg border border-[#FF6A00]/40 bg-[#FF6A00]/10 p-4 text-sm font-bold text-[#FF6A00]"
          >
            Тест уведомления
          </button>
        </div>
      )}
      {tab === "giveaways" && (
        <div className="mt-4 flex flex-wrap gap-2 rounded-lg border border-white/10 bg-[#121214] p-4">
          <input
            value={gw.title}
            onChange={(e) => setGw({ ...gw, title: e.target.value })}
            placeholder="Название"
            className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
          />
          <input
            value={gw.prize}
            onChange={(e) => setGw({ ...gw, prize: e.target.value })}
            placeholder="Приз"
            className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={gw.days}
            onChange={(e) => setGw({ ...gw, days: Number(e.target.value) })}
            className="w-20 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
          />
          <button
            onClick={() => act("POST", gw)}
            className="inline-flex items-center gap-1 rounded-md bg-[#FF6A00] px-3 py-2 text-sm font-bold text-black"
          >
            <Plus className="h-4 w-4" /> Создать
          </button>
        </div>
      )}
      {tab === "blog" && (
        <div className="mt-4 grid gap-2 rounded-lg border border-white/10 bg-[#121214] p-4">
          <div className="flex flex-wrap gap-2">
            <input
              value={post.title}
              onChange={(e) =>
                setPost({
                  ...post,
                  title: e.target.value,
                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
                })
              }
              placeholder="Заголовок"
              className="flex-1 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <input
              value={post.slug}
              onChange={(e) => setPost({ ...post, slug: e.target.value })}
              placeholder="slug"
              className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <input
              value={post.category}
              onChange={(e) => setPost({ ...post, category: e.target.value })}
              placeholder="категория"
              className="w-28 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
          </div>
          <textarea
            value={post.content}
            onChange={(e) => setPost({ ...post, content: e.target.value })}
            placeholder="HTML/текст статьи"
            rows={4}
            className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
          />
          <button
            onClick={() => act("POST", post)}
            className="inline-flex w-fit items-center gap-1 rounded-md bg-[#FF6A00] px-3 py-2 text-sm font-bold text-black"
          >
            <Plus className="h-4 w-4" /> Создать статью
          </button>
        </div>
      )}
      {tab === "projects" && (
        <div className="mt-4 grid gap-2 rounded-lg border border-white/10 bg-[#121214] p-4">
          <div className="flex flex-wrap gap-2">
            <input
              value={proj.name}
              onChange={(e) =>
                setProj({
                  ...proj,
                  name: e.target.value,
                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
                })
              }
              placeholder="Название сети"
              className="flex-1 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <input
              value={proj.slug}
              onChange={(e) => setProj({ ...proj, slug: e.target.value })}
              placeholder="slug"
              className="w-44 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <input
              value={proj.website}
              onChange={(e) => setProj({ ...proj, website: e.target.value })}
              placeholder="Сайт"
              className="w-56 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
          </div>
          <textarea
            value={proj.description}
            onChange={(e) => setProj({ ...proj, description: e.target.value })}
            placeholder="Описание проекта"
            rows={2}
            className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
          />
          <div className="flex flex-wrap gap-2">
            <input
              value={proj.discord}
              onChange={(e) => setProj({ ...proj, discord: e.target.value })}
              placeholder="Discord"
              className="w-64 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <input
              value={proj.vk}
              onChange={(e) => setProj({ ...proj, vk: e.target.value })}
              placeholder="VK"
              className="w-64 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <button
              onClick={() => act("POST", { ...proj, isVerified: false })}
              className="inline-flex items-center gap-1 rounded-md bg-[#FF6A00] px-3 py-2 text-sm font-bold text-black"
            >
              <Plus className="h-4 w-4" /> Создать проект
            </button>
          </div>
        </div>
      )}
      {tab === "promo" && (
        <div className="mt-4 grid gap-2 rounded-lg border border-white/10 bg-[#121214] p-4">
          <div className="flex flex-wrap gap-2">
            <input
              id="promo-code"
              placeholder="Код (WINTER2026)"
              className="flex-1 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <input
              id="promo-discount"
              type="number"
              placeholder="скидка"
              className="w-24 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <select
              id="promo-type"
              className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            >
              <option value="percentage">% от суммы</option>
              <option value="fixed">фикс ₽</option>
            </select>
            <input
              id="promo-max"
              type="number"
              placeholder="макс. исп."
              className="w-28 rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
            <input
              id="promo-exp"
              type="date"
              className="rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            onClick={() => {
              const c = (document.getElementById("promo-code") as HTMLInputElement).value;
              const d = Number((document.getElementById("promo-discount") as HTMLInputElement).value);
              const t = (document.getElementById("promo-type") as HTMLSelectElement).value;
              const m = Number((document.getElementById("promo-max") as HTMLInputElement).value);
              const e = (document.getElementById("promo-exp") as HTMLInputElement).value;
              if (!c || !d) {
                setMsg("Код и скидка обязательны");
                return;
              }
              act("POST", {
                code: c,
                discount: d,
                type: t,
                maxUses: m > 0 ? m : null,
                expiresAt: e || null,
              });
            }}
            className="inline-flex w-fit items-center gap-1 rounded-md bg-[#FF6A00] px-3 py-2 text-sm font-bold text-black"
          >
            <Plus className="h-4 w-4" /> Создать промокод
          </button>
        </div>
      )}
      {tab !== "overview" && tab !== "settings" && !loading && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-white/10 bg-[#121214]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10">
                {COLS[tab].map((c) => (
                  <th key={c} className="px-3 py-2 text-left label">
                    {c}
                  </th>
                ))}
                <th className="px-3 py-2 text-left label">Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, idx) => (
                <tr key={String(r.id ?? idx)} className="border-b border-white/5 hover:bg-white/5">
                  {COLS[tab].map((c) => (
                    <td key={c} className="px-3 py-2 text-[#C7CDD6]">
                      {cell(r, c)}
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {tab === "servers" && (
                        <>
                          <button
                            title="Редактировать"
                            onClick={() => editServer(r)}
                            className="rounded bg-white/10 p-1.5 text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="VIP"
                            onClick={() => act("PATCH", { id: r.id, action: r.isVip ? "unvip" : "vip" })}
                            className="rounded bg-[#FF6A00]/20 p-1.5 text-[#FF6A00]"
                          >
                            <Rocket className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="status"
                            onClick={() => act("PATCH", { id: r.id, action: r.status === "online" ? "offline" : "online" })}
                            className="rounded bg-white/10 p-1.5 text-white"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="Удалить"
                            onClick={() => del(r.id)}
                            className="rounded bg-[#FF4D4D]/20 p-1.5 text-[#FF4D4D]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {tab === "users" && (
                        <>
                          <select
                            value={r.role}
                            onChange={(e) => act("PATCH", { id: r.id, role: e.target.value })}
                            className="rounded bg-[#17171A] px-1 py-1 text-xs text-white"
                          >
                            {["user", "owner", "moderator", "admin"].map((x) => (
                              <option key={x} value={x}>
                                {x}
                              </option>
                            ))}
                          </select>
                          <select
                            value={r.premiumTier}
                            onChange={(e) => grant(r.id, e.target.value, false)}
                            className="rounded bg-[#17171A] px-1 py-1 text-xs text-white"
                          >
                            {["free", "premium", "pro", "max"].map((x) => (
                              <option key={x} value={x}>
                                {x}
                              </option>
                            ))}
                          </select>
                          <button
                            title="MAX навсегда"
                            onClick={() => grant(r.id, "max", true)}
                            className="rounded bg-[#FF6A00]/20 px-1.5 py-1 text-xs font-bold text-[#FF6A00]"
                          >
                            MAX∞
                          </button>
                          <button
                            title="бустеры"
                            onClick={() => addBoosters(r.id, r.boosters ?? 0)}
                            className="rounded bg-[#FF8A3D]/20 p-1.5 text-[#FF8A3D]"
                          >
                            <Rocket className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {tab === "giveaways" && r.status === "active" && (
                        <button
                          title="draw"
                          onClick={() => act("PATCH", { id: r.id, action: "draw" })}
                          className="rounded bg-[#FF6A00]/20 p-1.5 text-[#FF6A00]"
                        >
                          <Gift className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {tab === "blog" && !r.published && (
                        <button
                          title="publish"
                          onClick={() => act("PATCH", { id: r.id, action: "publish" })}
                          className="rounded bg-[#FF8A3D]/20 p-1.5 text-[#FF8A3D]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {tab === "promo" && (
                        <>
                          <button
                            title={r.isActive ? "deactivate" : "activate"}
                            onClick={() => act("PATCH", { id: r.id, action: r.isActive ? "deactivate" : "activate" })}
                            className={
                              "rounded p-1.5 " +
                              (r.isActive ? "bg-[#FFB020]/20 text-[#FFB020]" : "bg-[#FF8A3D]/20 text-[#FF8A3D]")
                            }
                          >
                            <Rocket className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="del"
                            onClick={() => del(r.id)}
                            className="rounded bg-[#FF4D4D]/20 p-1.5 text-[#FF4D4D]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {tab === "projects" && (
                        <>
                          <button
                            title="Редактировать"
                            onClick={() => {
                              const name = prompt("Название", r.name);
                              const slug = prompt("Slug", r.slug);
                              const description = prompt("Описание", r.description ?? "");
                              const website = prompt("Сайт", r.website ?? "");
                              const discord = prompt("Discord", r.discord ?? "");
                              const vk = prompt("VK", r.vk ?? "");
                              const patch: Row = { id: r.id };
                              if (name !== null) patch.name = name;
                              if (slug !== null) patch.slug = slug;
                              if (description !== null) patch.description = description;
                              if (website !== null) patch.website = website;
                              if (discord !== null) patch.discord = discord;
                              if (vk !== null) patch.vk = vk;
                              if (Object.keys(patch).length > 1) act("PATCH", patch);
                            }}
                            className="rounded bg-white/10 p-1.5 text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title={r.isVerified ? "Снять проверку" : "Проверить"}
                            onClick={() => act("PATCH", { id: r.id, action: r.isVerified ? "unverify" : "verify" })}
                            className="rounded bg-[#F59E0B]/20 p-1.5 text-[#F59E0B]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="Отвязать серверы"
                            onClick={() => {
                              if (confirm("Отвязать все серверы от проекта?")) act("PATCH", { id: r.id, action: "unlink" });
                            }}
                            className="rounded bg-white/10 p-1.5 text-[#9AA3AF]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {tab === "tickets" && r.status !== "closed" && (
                        <>
                          <button
                            title="answer"
                            onClick={() => {
                              const a = prompt("Ответ пользователю", r.response ?? "");
                              if (a !== null) act("PATCH", { action: "respond", id: r.id, response: a });
                            }}
                            className="rounded bg-[#FF8A3D]/20 p-1.5 text-[#FF8A3D]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="close"
                            onClick={() => act("PATCH", { action: "close", id: r.id })}
                            className="rounded bg-[#9AA3AF]/20 p-1.5 text-[#9AA3AF]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {tab === "moderation" && r.status === "pending" && (
                        <>
                          <button
                            title="approve"
                            onClick={() => act("PATCH", { action: "approve", id: r.id })}
                            className="rounded bg-[#FF8A3D]/20 p-1.5 text-[#FF8A3D]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            title="reject"
                            onClick={() => {
                              const n = prompt("Причина отклонения (опц.)", "");
                              act("PATCH", { action: "reject", id: r.id, note: n });
                            }}
                            className="rounded bg-[#FF4D4D]/20 p-1.5 text-[#FF4D4D]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {(tab === "blog" ||
                        tab === "servers" ||
                        tab === "promo" ||
                        tab === "projects" ||
                        tab === "tickets") && (
                        <button
                          title="del"
                          onClick={() => del(r.id)}
                          className="rounded bg-[#FF4D4D]/20 p-1.5 text-[#FF4D4D]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={COLS[tab].length + 1} className="px-3 py-6 text-center text-[#9AA3AF]">
                    Пусто
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}