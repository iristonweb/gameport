"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Tag,
  Ticket,
} from "lucide-react";
type Result = {
  discount: number;
  type: string;
};
export default function PromoPanel() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [isError, setIsError] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    setMessage(null);
    setResult(null);
    setIsError(false);
    if (c.length < 3 || c.length > 64) {
      setIsError(true);
      setMessage("Код должен содержать от 3 до 64 символов.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/v1.1/promo/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code: c }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        discount?: number | string;
        type?: string;
      };
      const discount = Number(data.discount);
      if (res.ok && Number.isFinite(discount)) {
        setResult({
          discount,
          type: String(data.type ?? "percentage"),
        });
        setMessage("Промокод проверен. Скидка применится при оформлении оплаты.");
        setIsError(false);
        return;
      }
      setIsError(true);
      if (res.status === 429) {
        setMessage("Слишком много проверок подряд. Подожди минуту и попробуй снова.");
      } else if (res.status === 401) {
        setMessage("Для применения промокода нужен вход через Steam или аккаунт GAMEPORT.");
      } else if (data.error === "NOT_FOUND") {
        setMessage("Промокод не найден. Проверь раскладку и регистр.");
      } else if (data.error === "EXPIRED") {
        setMessage("Срок действия промокода истёк.");
      } else if (data.error === "EXHAUSTED") {
        setMessage("Лимит использований промокода исчерпан.");
      } else if (data.error === "INVALID") {
        setMessage("Некорректный формат промокода.");
      } else {
        setMessage("Промокод сейчас недоступен. Попробуй позже или напиши в поддержку.");
      }
    } catch {
      setIsError(true);
      setMessage("Сетевая ошибка. Проверь соединение и попробуй ещё раз.");
    } finally {
      setLoading(false);
    }
  };
  const discountText = result
    ? result.type === "percentage"
      ? `${result.discount}%`
      : `${result.discount} ₽`
    : "";
  return (
    <div data-promo-panel="1" className="mx-auto max-w-[900px] px-4 py-12 sm:px-6">
      <div className="mb-10 border-b border-white/10 pb-8">
        <p className="label mb-2 text-[#9AA3AF]">Скидки / акции</p>
        <h1 className="font-display text-4xl font-black text-white sm:text-5xl md:text-6xl">
          Промокоды <span className="text-[#FF6A00]">GAMEPORT</span>
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#9AA3AF] sm:text-base">
          Введи код, полученный от команды GAMEPORT, партнёра или стримера. Скидка применяется к подписке Premium,
          бустерам и другим оплачиваемым услугам портала.
        </p>
      </div>
      <form
        onSubmit={submit}
        noValidate
        className="rounded-xl border border-white/10 bg-[#121214] p-5 sm:p-6"
      >
        <label htmlFor="promo-code" className="label mb-2 block text-[#9AA3AF]">
          Промокод
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="promo-code"
            name="promo-code"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setMessage(null);
              setResult(null);
              setIsError(false);
            }}
            placeholder="WINTER2026"
            className="min-h-[48px] flex-1 rounded-md border border-white/10 bg-[#17171A] px-4 font-mono text-base text-white uppercase outline-none ring-1 ring-transparent transition placeholder:text-[#9A9186] focus:border-[#FF6A00] focus:ring-[#FF6A00]/20"
          />
          <button
            type="submit"
            disabled={loading || code.trim().length < 3}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-5 text-base font-black text-black transition hover:bg-[#FF8A3D] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Tag className="h-4 w-4" />}
            Проверить
          </button>
        </div>
        <p className="label mt-3 text-[#9A9186]">
          GAMEPORT не публикует секретные коды без согласия кампании. Проверяй только те, что получены из официальных источников.
        </p>
      </form>
      <div role="status" aria-live="polite" className="mt-5">
        {message && (
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 text-sm font-bold ${
              isError
                ? "border-[#FF4D4D]/30 bg-[#FF4D4D]/10 text-[#FF8080]"
                : "border-[#10B981]/30 bg-[#10B981]/10 text-[#6EE7B7]"
            }`}
          >
            {isError ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{message}</span>
          </div>
        )}
        {result && (
          <div className="mt-4 rounded-xl border border-[#FFB020]/30 bg-[#1A1208] p-5">
            <p className="label text-[#FFB020]">Промокод активен</p>
            <p className="font-display mt-2 text-3xl font-black text-white">
              Скидка <span className="text-[#FF6A00]">{discountText}</span>
            </p>
            <p className="mt-2 text-sm text-[#9AA3AF]">
              Тип: {result.type === "percentage" ? "процент от суммы" : "фиксированная сумма"}.
              Продолжи оформление в биллинге, чтобы применить скидку.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard/billing"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#FF6A00] px-5 text-sm font-black text-black transition hover:bg-[#FF8A3D]"
              >
                <CreditCard className="h-4 w-4" /> Перейти к оплате
              </Link>
              <Link
                href="/dashboard/premium"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-5 text-sm font-bold text-white transition hover:border-[#FF6A00]/40"
              >
                <ShieldCheck className="h-4 w-4" /> Подписка PRO
              </Link>
              <Link
                href="/dashboard/tickets"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-5 text-sm font-bold text-[#9AA3AF] transition hover:text-white"
              >
                <Ticket className="h-4 w-4" /> Не применилось?
              </Link>
            </div>
          </div>
        )}
      </div>
      <section className="mt-10 grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
          <p className="label mb-2 text-[#FF6A00]">Где взять код</p>
          <p className="text-sm leading-relaxed text-[#9AA3AF]">
            Официальные анонсы, партнёрские стримы, события серверов и поддержка GAMEPORT.
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
          <p className="label mb-2 text-[#FF6A00]">Как применить</p>
          <p className="text-sm leading-relaxed text-[#9AA3AF]">
            Проверь код здесь, затем оформи подписку, буст или услугу в биллинге. Скидка подставится автоматически.
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#121214] p-5">
          <p className="label mb-2 text-[#FF6A00]">Лимиты</p>
          <p className="text-sm leading-relaxed text-[#9AA3AF]">
            Коды могут иметь срок действия, максимальное число использований и ограничение на одну операцию.
          </p>
        </div>
      </section>
    </div>
  );
}