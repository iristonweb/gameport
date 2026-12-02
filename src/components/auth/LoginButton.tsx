"use client";
import { useState } from "react";
export default function LoginButton({ next }: { next?: string }) {
  const [loading, setLoading] = useState(false);
  const href = `/api/auth/steam/login${next && next.startsWith("/") ? `?next=${encodeURIComponent(next)}` : ""}`;
  return (
    <a
      href={href}
      onClick={() => setLoading(true)}
      className="group inline-flex items-center gap-3 rounded-md bg-[#C9F24D] px-8 py-4 text-base font-bold text-[#0E2A1F] transition-all hover:bg-[#F2F1EA] hover:shadow-[0_0_40px_-8px_rgba(201,242,77,0.5)]"
    >
      <SteamIcon className="h-6 w-6" />
      {loading ? "Соединяемся со Steam…" : "Войти через Steam"}
    </a>
  );
}
function SteamIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M11.98 0C5.4 0 .11 5.29.11 11.87c0 2.77 1.01 5.3 2.67 7.27l-1.58 2.57c-.18.3-.08.69.22.87l.21.13c.3.18.69.08.87-.22l1.69-2.76a11.83 11.83 0 0 0 7.59 2.74c6.58 0 11.87-5.29 11.87-11.87C23.85 5.29 18.56 0 11.98 0Zm7.32 17.06a2.85 2.85 0 0 1-3.93.95l-2.19 1.43c-.04.36-.11.71-.24 1.05a4.48 4.48 0 0 1-8.66-1.65l-2.56-1.05a2.86 2.86 0 0 1-3.78-1.58 2.86 2.86 0 0 1 1.58-3.78 2.85 2.85 0 0 1 3.42 1.11l2.29.94a4.48 4.48 0 0 1 5.46-1.92l2.03-1.33a2.86 2.86 0 0 1 5.34 1.4 2.85 2.85 0 0 1-.76 1.43Z" />
    </svg>
  );
}
