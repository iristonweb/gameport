import Link from "next/link";
export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0A0A0B]">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-6 py-12 md:grid-cols-4">
        <div>
          <p className="font-display text-xl font-black text-white">GAME<span className="text-[#FF6A00]">PORT</span></p>
          <p className="mt-3 text-sm text-[#9AA3AF]">РњРѕРЅРёС‚РѕСЂРёРЅРі survival-СЃРµСЂРІРµСЂРѕРІ, Р°РІС‚РѕРґРѕРЅР°С‚ Рё СЃРѕРѕР±С‰РµСЃС‚РІРѕ. Р–РёРІС‹Рµ РґР°РЅРЅС‹Рµ РєР°Р¶РґС‹Рµ 5 РјРёРЅСѓС‚.</p>
        </div>
        <div><p className="label mb-3">РџРѕСЂС‚Р°Р»</p><div className="space-y-2 text-sm text-[#9AA3AF]"><Link className="block hover:text-[#FF6A00]" href="/servers">РњРѕРЅРёС‚РѕСЂРёРЅРі</Link><Link className="block hover:text-[#FF6A00]" href="/games">РРіСЂС‹</Link><Link className="block hover:text-[#FF6A00]" href="/giveaways">Р РѕР·С‹РіСЂС‹С€Рё</Link><Link className="block hover:text-[#FF6A00]" href="/wipes">Р’Р°Р№РїС‹</Link></div></div>
        <div><p className="label mb-3">Р Р°Р·СЂР°Р±РѕС‚С‡РёРєР°Рј</p><div className="space-y-2 text-sm text-[#9AA3AF]"><Link className="block hover:text-[#FF6A00]" href="/docs/api">API v1.1</Link><Link className="block hover:text-[#FF6A00]" href="/docs/widgets">Р’РёРґР¶РµС‚С‹</Link><Link className="block hover:text-[#FF6A00]" href="/docs/plugins">РџР»Р°РіРёРЅС‹</Link></div></div>
        <div><p className="label mb-3">РџСЂР°РІРѕРІРѕРµ</p><div className="space-y-2 text-sm text-[#9AA3AF]"><Link className="block hover:text-[#FF6A00]" href="/terms">РЈСЃР»РѕРІРёСЏ</Link><Link className="block hover:text-[#FF6A00]" href="/privacy">РљРѕРЅС„РёРґРµРЅС†РёР°Р»СЊРЅРѕСЃС‚СЊ</Link><Link className="block hover:text-[#FF6A00]" href="/rules">РџСЂР°РІРёР»Р°</Link></div></div>
      </div>
      <div className="border-t border-white/10 px-6 py-4 text-center text-xs text-[#6B7280]">GAMEPORT В· РґР°РЅРЅС‹Рµ СЃРµСЂРІРµСЂРѕРІ РѕР±РЅРѕРІР»СЏСЋС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё В· РЅРµ Р°С„С„РёР»РёСЂРѕРІР°РЅ СЃ Valve / Facepunch / Bohemia</div>
    </footer>
  );
}