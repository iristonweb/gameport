import { db } from "../../packages/db/src/client";
import { giveaways } from "../../packages/db/src/schema";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Gift, Users, Clock } from "lucide-react";
import FadeIn from "@/components/motion/FadeIn";
export const dynamic = "force-dynamic";
export const metadata = { title: "Розыгрыши - GAMEPORT" };
export default async function GiveawaysPage() {
  const active = await db.select().from(giveaways).where(eq(giveaways.status, "active")).orderBy(desc(giveaways.createdAt)).limit(10);
  const ended = await db.select().from(giveaways).where(eq(giveaways.status, "ended")).orderBy(desc(giveaways.endDate)).limit(5);
  return (
    <div className="mx-auto max-w-[1200px] px-6 py-12">
      <FadeIn><p className="label mb-2">Призы</p><h1 className="font-display text-5xl font-black text-white">Розыгрыши</h1><p className="mt-3 text-[#9AA3AF]">Участвуй в розыгрышах VIP, китов, аккаунтов</p></FadeIn>
      <div className="mt-10 space-y-6">
        {active.map((g, i) => (
          <FadeIn key={g.id} delay={i * 0.1}>
            <div className="lift rounded-lg border border-[#FF6A00]/30 bg-[#121214] p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2"><Gift className="h-5 w-5 text-[#FF6A00]" /><p className="label text-[#FF6A00]">Активный</p></div>
                  <h2 className="font-display mt-2 text-2xl font-bold text-white">{g.title}</h2>
                  <p className="mt-2 text-[#9AA3AF]">{g.prize}</p>
                  <div className="mt-4 flex items-center gap-4 text-sm">
                    <span className="flex items-center gap-1.5 text-[#9AA3AF]"><Users className="h-4 w-4" />{g.participants} участников</span>
                    <span className="flex items-center gap-1.5 text-[#9AA3AF]"><Clock className="h-4 w-4" />до {new Date(g.endDate).toLocaleDateString("ru-RU")}</span>
                  </div>
                </div>
                <Link href={`/giveaways/${g.id}`} className="rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black hover:bg-[#FF8A3D]">Участвовать</Link>
              </div>
            </div>
          </FadeIn>
        ))}
        {active.length === 0 && <div className="rounded-lg border border-dashed border-white/20 p-16 text-center"><p className="font-display text-2xl text-white">Нет активных розыгрышей</p><p className="label mt-2">Скоро появятся новые</p></div>}
      </div>
      {ended.length > 0 && (
        <div className="mt-12">
          <p className="label mb-4">Завершённые</p>
          <div className="space-y-3">
            {ended.map((g) => (
              <div key={g.id} className="rounded-lg border border-white/10 bg-[#17171A] p-4"><p className="font-semibold text-white">{g.title}</p><p className="text-sm text-[#9AA3AF]">{g.prize} · {g.participants} участников</p></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}