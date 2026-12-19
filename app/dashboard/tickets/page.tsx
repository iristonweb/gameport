import { getSessionUser } from "@/lib/auth/session";
import { getTickets } from "@/lib/dashboard/data";
import { SectionCard } from "@/components/dashboard/Card";
import TicketForm from "@/components/dashboard/TicketForm";
export const metadata = { title: "Тикеты - GAMEPORT" };
const STATUS: Record<string, string> = { open: "Открыт", in_progress: "В работе", answered: "Отвечен", closed: "Закрыт" };
const PRIORITY: Record<string, string> = { low: "низкий", normal: "обычный", high: "высокий", critical: "критический" };
export default async function TicketsPage() {
  const user = (await getSessionUser())!;
  const tickets = await getTickets(user.id);
  return (
    <div className="space-y-6">
      <SectionCard title="Новый тикет" sub="Отвечаем в течение нескольких часов">
        <TicketForm />
      </SectionCard>
      <SectionCard title="История обращений" sub={`${tickets?.length ?? 0} тикетов`}>
        {tickets && tickets.length > 0 ? (
          <div className="space-y-2">
            {tickets.map((t) => (
              <div key={t.id} className="rounded-lg border border-[white]/10 px-4 py-3">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm font-semibold">{t.subject}</p>
                  <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-bold ${t.status === "open" ? "bg-[#F59E0B] text-[#0D1110]" : t.status === "closed" ? "bg-[white]/10 text-[#6B7268]" : "bg-[#0D1110] text-[white]"}`}>
                    {STATUS[t.status] ?? t.status}
                  </span>
                </div>
                <p className="label mt-1">{new Date(t.date).toLocaleString("ru-RU")} · приоритет: {PRIORITY[t.priority] ?? t.priority}</p>
                {t.response && (
                  <div className="mt-3 rounded-lg border border-[#FF6A00]/20 bg-[#FF6A00]/5 p-3">
                    <p className="label mb-1 text-[#FF6A00]">Ответ поддержки</p>
                    <p className="whitespace-pre-line text-sm text-[#C7CDD6]">{t.response}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#6B7268]">Обращений нет. Что-то пошло не так — напиши нам, разберёмся.</p>
        )}
      </SectionCard>
    </div>
  );
}
