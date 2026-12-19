"use client";
import Link from "next/link";
import { Gamepad2 } from "lucide-react";
type Props = {
  next?: string;
  label?: string;
  className?: string;
};
export default function LoginButton({ next = "/dashboard", label = "Войти через Steam", className = "" }: Props) {
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const href = "/api/auth/steam/login?next=" + encodeURIComponent(safeNext);
  return (
    <Link
      href={href}
      className={
        "inline-flex items-center justify-center gap-3 rounded-md bg-[#171A17] px-6 py-4 text-base font-black text-white ring-1 ring-white/10 transition hover:bg-[#1F2420] hover:ring-[#FF6A00]/50 " +
        className
      }
    >
      <Gamepad2 className="h-5 w-5 text-[#FF6A00]" />
      {label}
    </Link>
  );
}