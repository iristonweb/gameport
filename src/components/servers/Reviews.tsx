"use client";
import { useState } from "react";
import { Star, Send } from "lucide-react";
type Review = { id: string; userId: string; userName: string; rating: number; comment: string | null; createdAt: string };
export default function Reviews({ serverId, initial }: { serverId: string; initial: Review[] }) {
  const [reviews, setReviews] = useState(initial);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (rating < 1 || rating > 5) return;
    setBusy(true);
    const res = await fetch(`/api/v1/server/${serverId}/reviews`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating, comment: comment || null }) });
    if (res.ok) {
      const r = await res.json();
      setReviews([r.review, ...reviews]);
      setComment("");
    }
    setBusy(false);
  };
  const avg = reviews.length ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1) : "-";
  return (
    <div className="mt-10">
      <div className="hairline mb-6 pb-4"><p className="label mb-2">03 / Отзывы</p><h2 className="font-display text-3xl font-bold text-white">Что говорят игроки</h2></div>
      <div className="mb-6 flex items-center gap-4">
        <div className="rounded-lg border border-white/10 bg-[#121214] px-6 py-4 text-center"><p className="font-display text-4xl font-black text-[#FF6A00]">{avg}</p><p className="label mt-1">{reviews.length} отзывов</p></div>
        <div className="flex-1 rounded-lg border border-white/10 bg-[#121214] p-4">
          <p className="label mb-3">Оставить отзыв</p>
          <div className="mb-3 flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setRating(n)} className="p-1"><Star className={`h-6 w-6 ${n <= rating ? "fill-[#FF6A00] text-[#FF6A00]" : "text-[#6B7280]"}`} /></button>)}</div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Напиши отзыв (опционально)..." rows={3} className="w-full rounded-md border border-white/10 bg-[#17171A] px-3 py-2 text-sm text-white outline-none focus:border-[#FF6A00]" />
          <button onClick={submit} disabled={busy || rating < 1} className="mt-3 rounded-md bg-[#FF6A00] px-4 py-2 text-sm font-bold text-black disabled:opacity-40"><Send className="inline h-4 w-4" /> Отправить</button>
        </div>
      </div>
      <div className="space-y-3">
        {reviews.map((r) => (
          <div key={r.id} className="rounded-lg border border-white/10 bg-[#121214] p-4">
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><div className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`h-4 w-4 ${n <= r.rating ? "fill-[#FF6A00] text-[#FF6A00]" : "text-[#6B7280]"}`} />)}</div><p className="text-sm text-white">{r.userName}</p></div><p className="label">{new Date(r.createdAt).toLocaleDateString("ru-RU")}</p></div>
            {r.comment && <p className="mt-2 text-sm text-[#9AA3AF]">{r.comment}</p>}
          </div>
        ))}
        {reviews.length === 0 && <p className="text-sm text-[#9AA3AF]">Пока нет отзывов. Будь первым!</p>}
      </div>
    </div>
  );
}