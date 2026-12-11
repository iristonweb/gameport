import Link from "next/link";
import { ArrowLeft, ShieldCheck, Zap, Crown } from "lucide-react";
import LoginButton from "@/components/auth/LoginButton";

const ERRORS: Record<string, string> = {
  assertion_invalid: "Steam РЅРµ РїРѕРґС‚РІРµСЂРґРёР» РїРѕРґРїРёСЃСЊ РІС…РѕРґР°. Р­С‚Рѕ РѕР±С‹С‡РЅРѕ РІСЂРµРјРµРЅРЅС‹Р№ СЃР±РѕР№ РїСЂРѕРІРµСЂРєРё вЂ” РїРѕРїСЂРѕР±СѓР№ РµС‰С‘ СЂР°Р·. Р•СЃР»Рё РїРѕРІС‚РѕСЂСЏРµС‚СЃСЏ, РјС‹ СѓР¶Рµ РІРёРґРёРј РїСЂРёС‡РёРЅСѓ РІ Р»РѕРіР°С….",
  state_mismatch: "РЎРµСЃСЃРёСЏ РІС…РѕРґР° СѓСЃС‚Р°СЂРµР»Р°. РќР°С‡РЅРё РІС…РѕРґ Р·Р°РЅРѕРІРѕ.",
  steam_unreachable: "Steam РІСЂРµРјРµРЅРЅРѕ РЅРµРґРѕСЃС‚СѓРїРµРЅ. РџРѕРІС‚РѕСЂРё С‡РµСЂРµР· РјРёРЅСѓС‚Сѓ.",
  db_unavailable: "Р‘Р°Р·Р° РґР°РЅРЅС‹С… РЅРµРґРѕСЃС‚СѓРїРЅР°. РџРѕРІС‚РѕСЂРё С‡РµСЂРµР· РјРёРЅСѓС‚Сѓ.",
  cancelled: "Р’С…РѕРґ РѕС‚РјРµРЅС‘РЅ РІ Steam.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  return (
    <div className="mx-auto max-w-[1200px] px-6 pb-24 pt-28">
      <Link href="/" className="label mb-10 inline-flex items-center gap-2 hover:text-[#FF6A00]"><ArrowLeft className="h-4 w-4" />РќР° РіР»Р°РІРЅСѓСЋ</Link>
      <div className="grid gap-12 lg:grid-cols-2">
        <div>
          <p className="label mb-4 flex items-center gap-3 text-[#FF6A00]"><span className="h-px w-10 bg-[#FF6A00]" />РРґРµРЅС‚РёС„РёРєР°С†РёСЏ</p>
          <h1 className="font-display text-6xl font-black leading-[0.95] text-white md:text-7xl">Р’С…РѕРґ<br />РІ СѓР±РµР¶РёС‰Рµ</h1>
          <p className="mt-6 max-w-md text-base text-[#9AA3AF]">РћРґРёРЅ Р°РєРєР°СѓРЅС‚ РґР»СЏ СЂРѕР·С‹РіСЂС‹С€РµР№, Р°РІС‚РѕРґРѕРЅР°С‚Р°, РєР°Р±РёРЅРµС‚Р° РІР»Р°РґРµР»СЊС†Р° Рё РёСЃС‚РѕСЂРёРё РїРѕРєСѓРїРѕРє РЅР° РІСЃРµС… СЃРµСЂРІРµСЂР°С… РїРѕСЂС‚Р°Р»Р°.</p>
          {error && <div className="mt-6 rounded-md border border-[#FFB020]/40 bg-[#FFB020]/10 px-4 py-3 text-sm text-[#FFB020]">{ERRORS[error] ?? "РќРµ СѓРґР°Р»РѕСЃСЊ РІРѕР№С‚Рё. РџРѕРїСЂРѕР±СѓР№ РµС‰С‘ СЂР°Р·."}</div>}
          <div className="mt-8"><LoginButton next={next} /></div>
          <p className="label mt-4">Р’С…РѕРґ С‡РµСЂРµР· VK Рё Discord вЂ” РІ Р±Р»РёР¶Р°Р№С€РµРј РѕР±РЅРѕРІР»РµРЅРёРё</p>
        </div>
        <div className="space-y-4">
          <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Р‘РµР· РїР°СЂРѕР»РµР№" text="РњС‹ РЅРµ С…СЂР°РЅРёРј Рё РЅРµ РІРёРґРёРј С‚РІРѕР№ РїР°СЂРѕР»СЊ Steam. OpenID РїРѕРґС‚РІРµСЂР¶РґР°РµС‚ Р»РёС‡РЅРѕСЃС‚СЊ, РЅРёС‡РµРіРѕ Р±РѕР»СЊС€Рµ." />
          <Feature icon={<Zap className="h-5 w-5" />} title="РњРіРЅРѕРІРµРЅРЅРѕ" text="Р”РІР° РєР»РёРєР° вЂ” Рё С‚С‹ РІРЅСѓС‚СЂРё. РЎРµСЃСЃРёСЏ РґРµР№СЃС‚РІСѓРµС‚ 7 РґРЅРµР№ Рё РїСЂРѕРґР»РµРІР°РµС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё." />
          <Feature icon={<Crown className="h-5 w-5" />} title="PRO Рё РґРѕРЅР°С‚" text="РџРѕРєСѓРїРєРё Рё VIP РїСЂРёРІСЏР·С‹РІР°СЋС‚СЃСЏ Рє SteamID: СЂР°Р±РѕС‚Р°СЋС‚ РЅР° Р»СЋР±РѕРј СѓСЃС‚СЂРѕР№СЃС‚РІРµ Р±РµР· РїРѕРІС‚РѕСЂРЅРѕРіРѕ РІС…РѕРґР°." />
          <p className="label pt-2">РџСЂРѕРґРѕР»Р¶Р°СЏ, С‚С‹ РїСЂРёРЅРёРјР°РµС€СЊ <Link href="/terms" className="underline hover:text-[#FF6A00]">РїСЂР°РІРёР»Р°</Link> Рё <Link href="/privacy" className="underline hover:text-[#FF6A00]">РїРѕР»РёС‚РёРєСѓ РєРѕРЅС„РёРґРµРЅС†РёР°Р»СЊРЅРѕСЃС‚Рё</Link></p>
        </div>
      </div>
    </div>
  );
}
function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-[#121214] p-6">
      <div className="flex items-center gap-3 text-[#FF6A00]">{icon}<p className="font-display text-lg font-bold text-white">{title}</p></div>
      <p className="mt-2 text-sm text-[#9AA3AF]">{text}</p>
    </div>
  );
}