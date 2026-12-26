import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { db } from "../../packages/db/src/client";
import RatingClient, { type RatingRow } from "@/components/rating/RatingClient";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = {
  title: "Р РµР№С‚РёРЅРі GAMEPORT - РєР°Рє СЂР°Р±РѕС‚Р°РµС‚ С‚РѕРї СЃРµСЂРІРµСЂРѕРІ",
  description: "РџСЂРѕР·СЂР°С‡РЅР°СЏ С„РѕСЂРјСѓР»Р° СЂРµР№С‚РёРЅРіР°: РѕРЅР»Р°Р№РЅ, РіРѕР»РѕСЃР°, Р°РїС‚Р°Р№Рј, Р±СѓСЃС‚С‹ Рё VIP. РўРѕРї РїРѕ РєР°Р¶РґРѕР№ РёРіСЂРµ.",
};
async function run(query: SQL): Promise<RatingRow[]> {
  const res = await db.execute(query);
  const wrapped = res as unknown as { rows?: RatingRow[] };
  return wrapped.rows ?? (res as unknown as RatingRow[]);
}
export default async function RatingPage() {
  const rows = await run(sql`
    WITH ranked AS (
      SELECT
        s.id, s.name, s.current_players, s.max_players, s.votes,
        s.activity_score, s.players_suspect, s.status,
        g.name AS game_name, g.slug AS game_slug,
        ROW_NUMBER() OVER (
          PARTITION BY s.game_id
          ORDER BY
            CASE WHEN COALESCE(s.players_suspect,false) THEN 1 ELSE 0 END,
            CASE WHEN s.status = 'online' THEN 0 ELSE 1 END,
            COALESCE(s.activity_score, 0) DESC,
            COALESCE(s.current_players, 0) DESC,
            COALESCE(s.votes, 0) DESC
        ) AS rn
      FROM servers s
      JOIN games g ON g.id = s.game_id
    )
    SELECT * FROM ranked
    WHERE rn <= 3
    ORDER BY game_name, rn
    LIMIT 90
  `);
  return (
    <main className="min-h-screen bg-[#121214] text-white">
      <section className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
        <Link href="/" className="label text-[#FF6A00] hover:text-[#FF8533]">в†ђ РЅР°Р·Р°Рґ РЅР° РіР»Р°РІРЅСѓСЋ</Link>
        <h1 className="mt-6 font-display text-4xl font-black sm:text-5xl">РљР°Рє СЂР°Р±РѕС‚Р°РµС‚ <span className="text-[#FF6A00]">СЂРµР№С‚РёРЅРі</span></h1>
        <p className="mt-4 max-w-3xl text-base text-[#9AA3AF] sm:text-lg">
          Р РµР№С‚РёРЅРі СЃРµСЂРІРµСЂР° - СЌС‚Рѕ РЅРµ РїСЂРѕСЃС‚Рѕ РѕРЅР»Р°Р№РЅ. РћРЅ РїРѕРєР°Р·С‹РІР°РµС‚, РЅР°СЃРєРѕР»СЊРєРѕ СЃРµСЂРІРµСЂ Р¶РёРІРѕР№, СЃС‚Р°Р±РёР»СЊРЅС‹Р№ Рё РІРѕСЃС‚СЂРµР±РѕРІР°РЅРЅС‹Р№ РёРіСЂРѕРєР°РјРё. Р’Р»Р°РґРµР»РµС† РјРѕР¶РµС‚ РІР»РёСЏС‚СЊ РЅР° РїРѕР·РёС†РёСЋ С‡РµСЂРµР· РіРѕР»РѕСЃ, Р°РїС‚Р°Р№Рј, VIP Рё Р±СѓСЃС‚С‹.
        </p>
        <div data-rc="1" className="mt-10 grid gap-4 md:grid-cols-4">
          <FormulaCard title="РћРЅР»Р°Р№РЅ" value="45%" text="Р—Р°РїРѕР»РЅРµРЅРЅРѕСЃС‚СЊ: РёРіСЂРѕРєРё / СЃР»РѕС‚С‹." />
          <FormulaCard title="Р“РѕР»РѕСЃР°" value="30%" text="Р“РѕР»РѕСЃР° Р·Р° 7 РґРЅРµР№. 1 РіРѕР»РѕСЃ РІ РґРµРЅСЊ РЅР° РёРіСЂРѕРєР°. PRO РґР°С‘С‚ Р±РѕРЅСѓСЃРЅС‹Рµ РіРѕР»РѕСЃР° Рё Р°РІС‚РѕРіРѕР»РѕСЃР°." />
          <FormulaCard title="РђРїС‚Р°Р№Рј" value="25%" text="Р”РѕР»СЏ online-РїСЂРѕРІРµСЂРѕРє Р·Р° 7 РґРЅРµР№. РЎРµСЂРІРµСЂ, РєРѕС‚РѕСЂС‹Р№ С‡Р°СЃС‚Рѕ РїР°РґР°РµС‚, С‚РµСЂСЏРµС‚ РїРѕР·РёС†РёСЋ." />
          <FormulaCard title="Р‘СѓСЃС‚/VIP" value="+8..+15" text="VIP РґР°С‘С‚ +8, Р°РєС‚РёРІРЅС‹Р№ Р±СѓСЃС‚ +15. РЎСѓРјРјР°СЂРЅС‹Р№ Р±РѕРЅСѓСЃ РЅРµ РІС‹С€Рµ +20 Рє СЂРµР№С‚РёРЅРіСѓ." />
        </div>
        <RatingClient rows={rows} />
      </section>
    </main>
  );
}
function FormulaCard({ title, value, text }: { title: string; value: string; text: string }) {
  return (
    <div className="card-shadow rounded-xl border border-white/10 bg-[#121214] p-5">
      <p className="label text-[#9A9186]">{title}</p>
      <p className="mt-2 font-display text-3xl font-black text-[#FF6A00]">{value}</p>
      <p className="mt-3 text-sm leading-relaxed text-[#9AA3AF]">{text}</p>
    </div>
  );
}