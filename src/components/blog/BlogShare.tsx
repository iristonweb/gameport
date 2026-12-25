"use client";
import { useEffect, useState } from "react";
import { Check, Link2, MessageSquare, Send } from "lucide-react";
export default function BlogShare({ title }: { title: string }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setUrl(window.location.href);
  }, []);
  const open = (href: string) => {
    if (!url) return;
    window.open(href, "_blank", "noopener,noreferrer");
  };
  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const base = "inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 text-xs font-bold text-[#9AA3AF] transition hover:border-[#FF6A00]/40 hover:text-white disabled:opacity-40";
  return (
    <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
      <p className="label mr-auto text-[#9A9186]">Поделиться</p>
      <button
        type="button"
        className={base}
        disabled={!url}
        onClick={() => open(`https://vk.com/share.php?url=${encodedUrl}&title=${encodedTitle}`)}
      >
        <MessageSquare className="h-3.5 w-3.5" /> VK
      </button>
      <button
        type="button"
        className={base}
        disabled={!url}
        onClick={() => open(`https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`)}
      >
        <Send className="h-3.5 w-3.5" /> Telegram
      </button>
      <button type="button" className={base} disabled={!url} onClick={() => void copy()}>
        {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Link2 className="h-3.5 w-3.5" />}
        {copied ? "Скопировано" : "Ссылка"}
      </button>
    </div>
  );
}