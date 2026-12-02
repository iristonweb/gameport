"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
export default function TicketForm() {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState("normal");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 10) return;
    setState("loading");
    const res = await fetch("/api/v1/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, message, priority }),
    });
    if (res.ok) {
      setState("done");
      setSubject(""); setMessage(""); setPriority("normal");
      router.refresh();
      setTimeout(() => setState("idle"), 3000);
    } else {
      setState("error");
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_180px]">
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Тема: оплата, сервер, розыгрыш…"
          className="rounded-md border border-[#161A17]/15 bg-white px-3 py-2.5 text-sm outline-none placeholder:text-[#6B7268] focus:border-[#0E2A1F]"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="rounded-md border border-[#161A17]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0E2A1F]"
        >
          <option value="low">Приоритет: низкий</option>
          <option value="normal">Приоритет: обычный</option>
          <option value="high">Приоритет: высокий</option>
        </select>
      </div>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Опиши ситуацию: что делал, что ожидал, что получилось. Чем точнее — тем быстрее поможем."
        rows={4}
        className="w-full rounded-md border border-[#161A17]/15 bg-white px-3 py-2.5 text-sm outline-none placeholder:text-[#6B7268] focus:border-[#0E2A1F]"
      />
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={state === "loading"}
          className="flex items-center gap-2 rounded-md bg-[#0E2A1F] px-5 py-2.5 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828] disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> {state === "loading" ? "Отправляем…" : "Отправить тикет"}
        </button>
        {state === "done" && <span className="text-sm font-semibold text-[#0E2A1F]">Тикет создан — мы уже читаем</span>}
        {state === "error" && <span className="text-sm font-semibold text-[#B45309]">Не удалось отправить — попробуй ещё раз</span>}
      </div>
    </form>
  );
}
