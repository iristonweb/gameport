import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Shield, Server as ServerIcon, Trophy } from "lucide-react";
import { getCheckedSessionUser } from "@/lib/auth/session-server";
import { getProjects } from "@/lib/dashboard/data";
export const metadata = { title: "РџСЂРѕРµРєС‚С‹ - GAMEPORT" };
export default async function ProjectsPage() {
  const user = await getCheckedSessionUser();
  if (!user) redirect("/login?next=/dashboard/projects");
  let list: Awaited<ReturnType<typeof getProjects>> = [];
  try { list = (await getProjects(user.id)) ?? []; } catch {}
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="label mb-1 text-[#9AA3AF]">Р’Р»Р°РґРµР»СЊС†Сѓ</p>
            <h2 className="font-display text-2xl font-black text-white">РџСЂРѕРµРєС‚С‹</h2>
            <p className="mt-1 text-sm text-[#9AA3AF]">РЎРµСЂРІРµСЂРЅС‹Рµ СЃРµС‚Рё, РїСЂРёРІСЏР·Р°РЅРЅС‹Рµ Рє С‚РІРѕРµРјСѓ Р°РєРєР°СѓРЅС‚Сѓ</p>
          </div>
          <Link href="/dashboard/add-server" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D]">
            <Plus className="h-4 w-4" /> Р”РѕР±Р°РІРёС‚СЊ
          </Link>
        </div>
        {list.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/15 p-10 text-center">
            <p className="font-display text-xl font-black text-white">РџСЂРѕРµРєС‚РѕРІ РїРѕРєР° РЅРµС‚</p>
            <p className="mt-2 text-sm text-[#9AA3AF]">Р”РѕР±Р°РІСЊ РїРµСЂРІС‹Р№ СЃРµСЂРІРµСЂ - Р·Р°СЏРІРєР° РЅР° РјРѕРґРµСЂР°С†РёРё РґРѕ 24 С‡Р°СЃРѕРІ</p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((p) => (
              <Link key={p.id} href="/servers" className="flex items-center gap-4 rounded-lg border border-white/10 bg-[#17171A] p-4 transition hover:border-[#FF6A00]/40 hover:bg-white/[0.04]">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#1A1208] font-display text-lg font-black text-[#FFB020] ring-1 ring-white/10">
                  {p.name.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display truncate text-lg font-bold text-white">{p.name}</h3>
                    {p.verified && <Shield className="h-4 w-4 shrink-0 text-[#FF6A00]" />}
                  </div>
                  <p className="label mt-0.5 text-[#9A9186]">{p.verified ? "РїСЂРѕРІРµСЂРµРЅРЅС‹Р№ РїСЂРѕРµРєС‚" : "РЅР° РјРѕРґРµСЂР°С†РёРё"}</p>
                </div>
                <div className="hidden items-center gap-6 sm:flex">
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-white">{p.servers}</p>
                    <p className="label text-[#9A9186]">СЃРµСЂРІРµСЂРѕРІ</p>
                  </div>
                  <div className="text-right">
                    <p className="flex items-center gap-1 font-mono text-sm font-bold text-white"><Trophy className="h-3 w-3 text-[#FFB020]" />{p.votes}</p>
                    <p className="label text-[#9A9186]">РіРѕР»РѕСЃРѕРІ</p>
                  </div>
                </div>
                <ServerIcon className="h-4 w-4 shrink-0 text-[#9A9186]" />
              </Link>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-xl border border-white/10 bg-[#121214] p-5 md:p-6">
        <p className="label mb-1 text-[#9AA3AF]">РРЅСЃС‚СЂСѓРєС†РёСЏ</p>
        <h2 className="font-display mb-4 text-2xl font-black text-white">РљР°Рє РґРѕР±Р°РІРёС‚СЊ СЃРµСЂРІРµСЂ</h2>
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            ["01", "РЈРєР°Р¶Рё Р°РґСЂРµСЃ", "IP, query-РїРѕСЂС‚ Рё РёРіСЂР°. РњС‹ СЃР°РјРё РѕРїСЂРµРґРµР»РёРј РїР°СЂР°РјРµС‚СЂС‹ СЃРµСЂРІРµСЂР°."],
            ["02", "РџСЂРѕР№РґРё РїСЂРѕРІРµСЂРєСѓ", "РњРѕРґРµСЂР°С‚РѕСЂ СѓР±РµР¶РґР°РµС‚СЃСЏ, С‡С‚Рѕ РїСЂРѕРµРєС‚ Р¶РёРІРѕР№ Рё РїСЂР°РІРёР»Р° С‡РµСЃС‚РЅС‹Рµ."],
            ["03", "РџРѕР»СѓС‡Р°Р№ РёРіСЂРѕРєРѕРІ", "РЎРµСЂРІРµСЂ РїРѕРїР°РґР°РµС‚ РІ РјРѕРЅРёС‚РѕСЂРёРЅРі СЃ Р°РІС‚РѕРґРѕРЅР°С‚РѕРј Рё API."],
          ].map(([n, t, d]) => (
            <li key={n} className="rounded-lg border border-white/10 bg-[#17171A] p-4">
              <p className="font-display text-2xl font-black text-[#FFB020]">{n}</p>
              <h3 className="font-display mt-2 text-lg font-bold text-white">{t}</h3>
              <p className="mt-1 text-sm text-[#9AA3AF]">{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}