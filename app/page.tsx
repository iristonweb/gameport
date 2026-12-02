import Link from "next/link";
import { Gamepad2, Shield, Trophy, Zap, ArrowRight, Server, Users, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { db } from "@gameport/db";
import { games, servers, giveaways, wipes, projects } from "@gameport/db/schema";
import { desc, eq, and, gte } from "drizzle-orm";
// ═══════════════════════════════════════════════════════════════
// METADATA
// ═══════════════════════════════════════════════════════════════
export const metadata = {
  title: "GAMEPORT - Премиум мониторинг игровых серверов | DayZ, Rust, CS2",
  description: "Survival-мониторинг №1 в России. 1000+ серверов DayZ, Rust, CS2, STALKER 2. Live online, автодонат, PRO-подписка, розыгрыши.",
  keywords: ["мониторинг серверов", "dayz", "rust", "cs2", "stalker 2", "pve", "pvp", "автодонат"],
  openGraph: {
    title: "GAMEPORT - Премиум мониторинг игровых серверов",
    description: "Survival-мониторинг №1. 1000+ серверов в реальном времени.",
    siteName: "GAMEPORT",
    locale: "ru_RU",
    type: "website",
  },
};
// ═══════════════════════════════════════════════════════════════
// DATA FETCHING (с fallback если БД недоступна)
// ═══════════════════════════════════════════════════════════════
async function getHomePageData() {
  try {
    const [featuredGames, vipServers, activeGiveaways, upcomingWipes, verifiedProjects] = await Promise.all([
      db.select().from(games).where(eq(games.isFeatured, true)).limit(7),
      db.select().from(servers).where(eq(servers.isVip, true)).orderBy(desc(servers.votes)).limit(6),
      db.select().from(giveaways).where(eq(giveaways.status, "active")).limit(3),
      db.select().from(wipes).where(gte(wipes.wipeDate, new Date())).orderBy(wipes.wipeDate).limit(4),
      db.select().from(projects).where(eq(projects.isVerified, true)).limit(5),
    ]);
    const totalPlayers = vipServers.reduce((sum, s) => sum + (s.currentPlayers || 0), 0);
    return { featuredGames, vipServers, activeGiveaways, upcomingWipes, verifiedProjects, totalPlayers, hasDb: true };
  } catch (error) {
    console.warn("⚠️  DB unavailable, using mock data:", error);
    return {
      featuredGames: [
        { id: "1", slug: "dayz", name: "DayZ", coverImage: null, genre: "survival" },
        { id: "2", slug: "rust", name: "Rust", coverImage: null, genre: "survival" },
        { id: "3", slug: "cs2", name: "CS2", coverImage: null, genre: "fps" },
        { id: "4", slug: "stalker2", name: "S.T.A.L.K.E.R. 2", coverImage: null, genre: "survival" },
        { id: "5", slug: "7dtd", name: "7 Days to Die", coverImage: null, genre: "survival" },
        { id: "6", slug: "ark", name: "ARK", coverImage: null, genre: "survival" },
        { id: "7", slug: "project-zomboid", name: "Project Zomboid", coverImage: null, genre: "survival" },
      ],
      vipServers: [
        { id: "1", name: "ТЕРРИТОРИЯ PvE | Чернорусь", address: "185.71.66.95", port: 2302, currentPlayers: 45, maxPlayers: 60, map: "Chernarus", gameMode: "PvE", votes: 1250, gameId: "1" },
        { id: "2", name: "РАССВЕТ PVE #1 | X10", address: "185.71.66.100", port: 2302, currentPlayers: 58, maxPlayers: 60, map: "Chernarus", gameMode: "PvE", votes: 2100, gameId: "1" },
        { id: "3", name: "BLACKOUT | Vanilla++", address: "45.12.212.50", port: 2302, currentPlayers: 52, maxPlayers: 60, map: "Livonia", gameMode: "PvP", votes: 890, gameId: "1" },
        { id: "4", name: "Rust [RU] Monthly", address: "185.22.154.11", port: 28015, currentPlayers: 180, maxPlayers: 250, map: "Procedural", gameMode: "Modded", votes: 2340, gameId: "2" },
        { id: "5", name: "DayZForever PVE #1", address: "45.12.212.80", port: 2302, currentPlayers: 48, maxPlayers: 60, map: "Chernarus", gameMode: "PvE", votes: 1560, gameId: "1" },
        { id: "6", name: "ARK: Survival [RU]", address: "45.12.212.120", port: 7777, currentPlayers: 45, maxPlayers: 70, map: "TheIsland", gameMode: "PvE", votes: 670, gameId: "7" },
      ],
      activeGiveaways: [
        { id: "1", title: "VIP на год", prize: "VIP подписка 12 месяцев", endDate: new Date(Date.now() + 7 * 86400000), participants: 1247 },
        { id: "2", title: "5000₽ на баланс", prize: "Пополнение баланса GAMEPORT", endDate: new Date(Date.now() + 3 * 86400000), participants: 2103 },
        { id: "3", title: "Rust Battle Pass", prize: "Battle Pass на сезон", endDate: new Date(Date.now() + 5 * 86400000), participants: 892 },
      ],
      upcomingWipes: [],
      verifiedProjects: [
        { id: "1", slug: "territory", name: "Территория", logo: null },
        { id: "2", slug: "rassvet", name: "Рассвет", logo: null },
        { id: "3", slug: "blackout", name: "BLACKOUT", logo: null },
      ],
      totalPlayers: 428,
      hasDb: false,
    };
  }
}
// ═══════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════
export default async function HomePage() {
  const data = await getHomePageData();
  return (
    <div className="flex flex-col min-h-screen">
      {/* ═══════════════ HERO ═══════════════ */}
      <section className="relative overflow-hidden border-b border-emerald-900/20">
        <div className="absolute inset-0 bg-gradient-to-b from-emerald-950/20 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.15),transparent_50%)]" />
        <div className="container relative mx-auto px-4 py-20 md:py-32">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-sm text-emerald-300 backdrop-blur-sm mb-6">
              <Flame className="h-4 w-4" />
              <span>№1 Survival мониторинг в России</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
              <span className="block text-white">Найди свой</span>
              <span className="gradient-text">игровой сервер</span>
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground mb-10 max-w-2xl leading-relaxed">
              Premium-мониторинг DayZ, Rust, CS2 и STALKER 2. 
              Live online, автодонат в один клик, PRO-подписка без рекламы.
            </p>
            <div className="flex flex-wrap gap-4 mb-12">
              <Button asChild size="xl" variant="survival" className="text-base">
                <Link href="/servers">
                  <Server className="mr-2 h-5 w-5" />
                  Смотреть серверы
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button asChild size="xl" variant="outline" className="text-base border-emerald-500/30 hover:bg-emerald-500/10">
                <Link href="/games">
                  <Gamepad2 className="mr-2 h-5 w-5" />
                  Каталог игр
                </Link>
              </Button>
            </div>
            {/* Live stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-8 border-t border-emerald-900/20">
              <Stat icon={<Server className="h-5 w-5 text-emerald-400" />} value="1,247" label="Серверов" />
              <Stat icon={<Users className="h-5 w-5 text-amber-400" />} value={data.totalPlayers.toLocaleString("ru-RU")} label="Игроков online" />
              <Stat icon={<Gamepad2 className="h-5 w-5 text-emerald-400" />} value="7" label="Игр" />
              <Stat icon={<Trophy className="h-5 w-5 text-amber-400" />} value="89K" label="Игроков" />
            </div>
          </div>
        </div>
      </section>
      {/* ═══════════════ ИГРЫ ═══════════════ */}
      <section className="container mx-auto px-4 py-16">
        <SectionHeader
          title="Популярные игры"
          subtitle="Выбери игру и найди лучший сервер"
          action={<Link href="/games" className="text-emerald-400 hover:text-emerald-300 text-sm flex items-center gap-1">Все игры <ArrowRight className="h-4 w-4" /></Link>}
        />
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {data.featuredGames.map((game) => (
            <Link
              key={game.id}
              href={`/games/${game.slug}`}
              className="group relative aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-survival-pine to-survival-slate border border-emerald-900/20 hover:border-emerald-500/50 transition-all hover:scale-105 hover:shadow-[0_0_30px_-5px_rgba(16,185,129,0.3)]"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Gamepad2 className="h-12 w-12 text-emerald-500/40 group-hover:text-emerald-400 transition-colors" />
              </div>
              <div className="absolute bottom-0 left-0 right-0 p-3">
                <h3 className="text-white font-semibold text-sm truncate">{game.name}</h3>
                <p className="text-xs text-emerald-300/70 capitalize">{game.genre}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      {/* ═══════════════ VIP СЕРВЕРЫ ═══════════════ */}
      <section className="container mx-auto px-4 py-16">
        <SectionHeader
          title="VIP серверы"
          subtitle="Топ серверов по голосам игроков"
          badge="VIP"
          action={<Link href="/servers" className="text-emerald-400 hover:text-emerald-300 text-sm flex items-center gap-1">Все серверы <ArrowRight className="h-4 w-4" /></Link>}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.vipServers.map((server) => (
            <Link
              key={server.id}
              href={`/servers/${server.id}`}
              className="group relative rounded-xl overflow-hidden glass-strong hover:border-emerald-500/50 transition-all hover:glow-emerald"
            >
              <div className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs text-emerald-300 font-medium">{server.gameMode}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{server.map}</span>
                </div>
                <h3 className="text-white font-semibold mb-2 group-hover:text-emerald-300 transition-colors line-clamp-2">
                  {server.name}
                </h3>
                <div className="flex items-center justify-between mb-4">
                  <code className="text-xs text-muted-foreground font-mono">
                    {server.address}:{server.port}
                  </code>
                  <div className="flex items-center gap-1 text-amber-400 text-sm">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>{server.votes}</span>
                  </div>
                </div>
                {/* Progress bar online */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Online</span>
                    <span className="text-emerald-300 font-medium">{server.currentPlayers}/{server.maxPlayers}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-emerald-950 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all"
                      style={{ width: `${(server.currentPlayers / server.maxPlayers) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
      {/* ═══════════════ РОЗЫГРЫШИ ═══════════════ */}
      {data.activeGiveaways.length > 0 && (
        <section className="container mx-auto px-4 py-16">
          <SectionHeader
            title="Активные розыгрыши"
            subtitle="Участвуй бесплатно и выигрывай призы"
            badge="FREE"
            action={<Link href="/giveaways" className="text-amber-400 hover:text-amber-300 text-sm flex items-center gap-1">Все розыгрыши <ArrowRight className="h-4 w-4" /></Link>}
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {data.activeGiveaways.map((g) => (
              <Link
                key={g.id}
                href={`/giveaways/${g.id}`}
                className="group relative rounded-xl overflow-hidden glass-strong border-amber-500/20 hover:border-amber-500/50 transition-all hover:glow-amber"
              >
                <div className="p-5">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 text-xs text-amber-300 mb-3">
                    <Zap className="h-3 w-3" />
                    <span>Участвуют {g.participants}</span>
                  </div>
                  <h3 className="text-white font-semibold text-lg mb-2 group-hover:text-amber-300 transition-colors">
                    {g.title}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">{g.prize}</p>
                  <Countdown endDate={new Date(g.endDate)} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {/* ═══════════════ CTA PRO ═══════════════ */}
      <section className="container mx-auto px-4 py-16">
        <div className="relative rounded-2xl overflow-hidden border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-survival-slate to-survival-slate">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.2),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(245,158,11,0.1),transparent_50%)]" />
          <div className="relative p-8 md:p-12 text-center max-w-3xl mx-auto">
            <Shield className="h-12 w-12 text-emerald-400 mx-auto mb-4" />
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              GAMEPORT <span className="gradient-text">PRO</span>
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              Без рекламы, приоритет в мониторинге, эксклюзивные значки и скидки в автодонате.
            </p>
            <Button asChild size="xl" variant="amber" className="text-base">
              <Link href="/dashboard/subscriptions">
                Оформить PRO от 299₽/мес
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
// ═══════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════
function SectionHeader({ title, subtitle, badge, action }: { title: string; subtitle: string; badge?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between mb-8 flex-wrap gap-4">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <h2 className="text-3xl font-bold text-white">{title}</h2>
          {badge && (
            <span className="rounded-md bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-xs text-amber-300 font-medium">
              {badge}
            </span>
          )}
        </div>
        <p className="text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 mb-1">{icon}<span className="text-2xl font-bold text-white">{value}</span></div>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
function Countdown({ endDate }: { endDate: Date }) {
  const now = new Date();
  const diff = endDate.getTime() - now.getTime();
  const days = Math.max(0, Math.floor(diff / 86400000));
  const hours = Math.max(0, Math.floor((diff % 86400000) / 3600000));
  const minutes = Math.max(0, Math.floor((diff % 3600000) / 60000));
  return (
    <div className="flex items-center gap-2">
      <TimeUnit value={days} label="дн" />
      <span className="text-amber-400/50">:</span>
      <TimeUnit value={hours} label="ч" />
      <span className="text-amber-400/50">:</span>
      <TimeUnit value={minutes} label="мин" />
    </div>
  );
}
function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-baseline gap-1 rounded-md bg-amber-500/10 border border-amber-500/20 px-2 py-1">
      <span className="text-lg font-bold text-amber-300 tabular-nums">{String(value).padStart(2, "0")}</span>
      <span className="text-xs text-amber-300/60">{label}</span>
    </div>
  );
}
