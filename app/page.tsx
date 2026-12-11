import Link from "next/link";
import { ArrowUpRight, Users, Shield, Flame } from "lucide-react";
import { db } from "../packages/db/src/client";
import { games, servers, giveaways } from "../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import { steamCover } from "@/lib/steam/cdn";

async function getData() {
  try {
    const [g, s, w] = await Promise.all([
      db.select().from(games).where(eq(games.isFeatured, true)).limit(4),
      db.select({ s: servers, g: games }).from(servers).leftJoin(games, eq(servers.gameId, games.id)).orderBy(desc(servers.currentPlayers)).limit(6),
      db.select().from(giveaways).where(eq(giveaways.status, "active")).limit(3),
    ]);
    return {
      games: g.map((x) => ({ id: x.id, slug: x.slug, name: x.name, img: x.coverImage ?? steamCover(x.steamAppId), count: s.filter((y) => y.s.gameId === x.id).length })),
      servers: s.map(({ s, g }) => ({ id: s.id, name: s.name, game: (g?.name ?? "Game").toUpperCase(), img: g?.coverImage ?? steamCover(g?.steamAppId), players: s.currentPlayers ?? 0, max: s.maxPlayers ?? 0, online: s.status === "online", ping: s.pingMs })),
      giveaways: w.map((x) => ({ id: x.id, title: x.title, prize: x.prize, joined: x.participants ?? 0 })),
      totalPlayers: s.reduce((a, x) => a + (x.s.currentPlayers ?? 0), 0),
      totalServers: s.length,
    };
  } catch { return { games: [], servers: [], giveaways: [], totalPlayers: 0, totalServers: 0 }; }
}

export default async function Home() {
  const d = await getData();
  return (
    <div className="pt-16">
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(60% 50% at 20% 0%, rgba(255,106,0,0.18), transparent 60%), radial-gradient(50% 40% at 85% 20%, rgba(255,176,32,0.10), transparent 60%), radial-gradient(40% 40% at 60% 90%, rgba(76,195,255,0.06), transparent 60%)" }} />
        <div className="relative mx-auto max-w-[1400px] px-6 pb-16 pt-20">
          <p className="label mb-6 flex items-center gap-3 text-[#FF6A00]"><Flame className="h-4 w-4" />Р–РёРІРѕР№ РјРѕРЅРёС‚РѕСЂРёРЅРі survival-СЃРµСЂРІРµСЂРѕРІ</p>
          <h1 className="font-display text-6xl font-black leading-[0.95] text-white md:text-8xl">РќР°Р№РґРё СЃРІРѕСЋ<br /><span className="text-[#FF6A00]">С‚РѕС‡РєСѓ СЃР±РѕСЂР°.</span></h1>
          <p className="mt-6 max-w-xl text-base text-[#9AA3AF]">Р РµР°Р»СЊРЅС‹Рµ СЃРµСЂРІРµСЂС‹ Rust, DayZ, CS2 Рё РґСЂСѓРіРёС…. РћРЅР»Р°Р№РЅ, РїРёРЅРі Рё РёСЃС‚РѕСЂРёСЏ вЂ” Р±РµР· С„РµР№РєРѕРІ Рё Р±РµР· РїРѕРґРјРµРЅС‹ РґР°РЅРЅС‹С….</p>
          <div className="mt-10 flex flex-wrap items-end gap-10 border-t border-white/10 pt-8">
            <div><p className="font-display text-4xl font-black text-white">{d.totalServers}</p><p className="label mt-1">СЃРµСЂРІРµСЂРѕРІ РІ РєР°С‚Р°Р»РѕРіРµ</p></div>
            <div><p className="font-display text-4xl font-black text-[#FF6A00]">{d.totalPlayers.toLocaleString("ru-RU")}</p><p className="label mt-1">РёРіСЂРѕРєРѕРІ РѕРЅР»Р°Р№РЅ</p></div>
            <Link href="/servers" className="ml-auto inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]">РћС‚РєСЂС‹С‚СЊ РјРѕРЅРёС‚РѕСЂРёРЅРі <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-6 py-14">
        <div className="hairline mb-8 flex items-end justify-between pb-4"><div><p className="label mb-2">01 / Р’С‹Р±РµСЂРё РјРёСЂ</p><h2 className="font-display text-4xl font-bold text-white">РРіСЂС‹</h2></div><Link href="/games" className="label hover:text-[#FF6A00]">Р’СЃРµ РёРіСЂС‹</Link></div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {d.games.map((g) => (
            <Link key={g.id} href={"/games/" + g.slug} className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-white/10 bg-[#121214]">
              {g.img && <div className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: "url(" + g.img + ")" }} />}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
              <div className="absolute bottom-0 p-5"><p className="font-display text-2xl font-bold text-white">{g.name}</p><p className="label mt-1 text-[#FF8A3D]">{g.count} СЃРµСЂРІРµСЂРѕРІ</p></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-6 pb-14">
        <div className="hairline mb-8 flex items-end justify-between pb-4"><div><p className="label mb-2">02 / РќР° СЃРІСЏР·Рё</p><h2 className="font-display text-4xl font-bold text-white">РџСЂРѕРІРµСЂРµРЅРЅС‹Рµ СЃРёРіРЅР°Р»С‹</h2></div><p className="label">РѕР±РЅРѕРІР»РµРЅРёРµ РєР°Р¶РґС‹Рµ 5 РјРёРЅСѓС‚</p></div>
        <div className="grid gap-5 lg:grid-cols-2">
          {d.servers.map((s) => (
            <Link key={s.id} href={"/servers/" + s.id} className="card-shadow flex overflow-hidden rounded-lg border border-white/10 bg-[#121214] transition-transform hover:-translate-y-0.5">
              <div className="relative w-2/5 shrink-0 bg-[#17171A]">{s.img && <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(" + s.img + ")" }} />}<div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" /><span className="label absolute bottom-3 left-3 text-white">{s.game}</span></div>
              <div className="flex-1 p-5">
                <h3 className="font-display truncate text-lg font-bold text-white">{s.name}</h3>
                <div className="mt-3 flex items-center gap-2 text-xs text-[#9AA3AF]"><span className={"h-1.5 w-1.5 rounded-full " + (s.online ? "bg-[#34D399]" : "bg-[#6B7280]")} />{s.online ? "РћРЅР»Р°Р№РЅ" : "РћС„С„Р»Р°Р№РЅ"}</div>
                <div className="mt-4 grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-sm">
                  <div><p className="label mb-1">РРіСЂРѕРєРё</p><p className="font-semibold text-white">{s.players}/{s.max}</p></div>
                  <div><p className="label mb-1">РџРёРЅРі</p><p className="font-semibold text-white">{s.ping != null ? s.ping + " РјСЃ" : "вЂ”"}</p></div>
                  <div><p className="label mb-1">РЎС‚Р°С‚СѓСЃ</p><p className="font-semibold text-[#FF6A00]">{s.online ? "Live" : "Down"}</p></div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-6 pb-20">
        <div className="relative overflow-hidden rounded-xl border border-[#FF6A00]/30 bg-gradient-to-br from-[#1A1208] to-[#0A0A0B] px-10 py-14 text-center">
          <Shield className="mx-auto mb-4 h-8 w-8 text-[#FF6A00]" />
          <h2 className="font-display text-4xl font-black text-white">GAMEPORT <span className="text-[#FF6A00]">PRO</span></h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-[#9AA3AF]">Р‘РµР· СЂРµРєР»Р°РјС‹, РїСЂРёРѕСЂРёС‚РµС‚ РІ РјРѕРЅРёС‚РѕСЂРёРЅРіРµ, Р·РЅР°С‡РѕРє РІР»Р°РґРµР»СЊС†Р° Рё СЃРєРёРґРєРё РІ Р°РІС‚РѕРґРѕРЅР°С‚Рµ.</p>
          <Link href="/dashboard/subscriptions" className="mt-8 inline-flex items-center gap-2 rounded-md bg-[#FF6A00] px-6 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]">РћС„РѕСЂРјРёС‚СЊ PRO <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}