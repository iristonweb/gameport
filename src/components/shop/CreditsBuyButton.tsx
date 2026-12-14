"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShoppingBag } from "lucide-react";
type Props = { productId: string; priceCredits: number; name: string };
export default function CreditsBuyButton({ productId, priceCredits, name }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function buy() {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/v1.1/shop/credits/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity: 1 }),
      });
      if (res.status === 401) {
        router.push("/login?next=/servers");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean; status?: string; remainingCredits?: number };
      if (res.status === 402) {
        setErr("Недостаточно кредитов. Голосуй за серверы, чтобы заработать.");
        return;
      }
      if (!res.ok || !data.ok) {
        setErr(data.error ?? "Не удалось купить");
        return;
      }
      setMsg("Куплено: " + name + ". Остаток: " + (data.remainingCredits ?? 0) + " кредитов.");
      router.refresh();
    } catch {
      setErr("Сетевая ошибка");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => void buy()}
        disabled={busy}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#10B981] px-4 py-2.5 text-base font-black text-black transition hover:bg-[#34D399] disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
        Купить за {priceCredits} кредитов
      </button>
      {msg && <p className="mt-2 text-sm font-bold text-[#34D399]">{msg}</p>}
      {err && (
        <p className="mt-2 text-sm font-bold text-[#FFB3B3]">
          {err}{" "}
          <Link href="/dashboard/wallet" className="underline text-[#FF6A00]">Кошелёк</Link>
        </p>
      )}
    </div>
  );
}