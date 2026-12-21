"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShoppingBag } from "lucide-react";
type Props = { serverId: string; productId: string; label: string };
export default function FiatBuyButton({ serverId, productId, label }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function buy() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/v1.1/shop/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serverId, items: [{ productId, quantity: 1 }] }),
      });
      if (res.status === 401) {
        router.push("/login?next=/servers/" + serverId + "/shop");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { paymentUrl?: string; error?: string };
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      setErr(data.error ?? "CHECKOUT_FAILED");
    } catch {
      setErr("NETWORK_ERROR");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-1">
      <button
        type="button"
        onClick={() => void buy()}
        disabled={busy}
        className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black transition hover:bg-[#FF8A3D] disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
        {label}
      </button>
      {err && <span className="font-mono text-[10px] font-bold text-[#FF4D4D]">{err}</span>}
    </div>
  );
}
