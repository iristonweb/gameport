import { getSessionUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/dashboard/data";
import { SectionCard } from "@/components/dashboard/StatCard";
export const metadata = { title: "Профиль - GAMEPORT" };
export default async function ProfilePage() {
  const user = (await getSessionUser())!;
  const profile = await getProfile(user.id);
  return (
    <div className="space-y-6">
      <SectionCard title="Профиль" sub="Данные из Steam обновляются при каждом входе">
        <div className="flex items-center gap-5">
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt={user.name} className="h-20 w-20 rounded-lg object-cover" />
          ) : (
            <span className="grid h-20 w-20 place-items-center rounded-lg bg-[#C9F24D] font-display text-3xl font-bold text-[#0E2A1F]">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div>
            <h3 className="font-display text-2xl font-bold">{user.name}</h3>
            <p className="label mt-1">STEAM {user.steamId}</p>
            {profile?.isPro && <span className="mt-2 inline-block rounded bg-[#C9F24D] px-2 py-0.5 text-xs font-bold text-[#0E2A1F]">PRO</span>}
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Уведомления" sub="Что присылать на аккаунт">
        <div className="space-y-3">
          {[
            ["Результаты розыгрышей", true],
            ["Ответы в тикетах", true],
            ["Вайпы избранных серверов", false],
            ["Новости и промокоды", false],
          ].map(([label, on]) => (
            <label key={String(label)} className="flex cursor-pointer items-center justify-between border-b border-[#161A17]/8 pb-3 last:border-0">
              <span className="text-sm">{label}</span>
              <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? "bg-[#0E2A1F]" : "bg-[#161A17]/15"}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
              </span>
            </label>
          ))}
          <p className="label">Настройки сохранятся вместе с полноценным центром уведомлений</p>
        </div>
      </SectionCard>
    </div>
  );
}
