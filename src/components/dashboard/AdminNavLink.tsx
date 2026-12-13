"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Shield } from "lucide-react";
export default function AdminNavLink() {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => { fetch("/api/v1/me/role").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.role === "admin") setIsAdmin(true); }).catch(() => {}); }, []);
  if (!isAdmin) return null;
  return <Link href="/dashboard/admin" className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6A00]/15 px-3 py-1.5 text-sm font-bold text-[#FF6A00] hover:bg-[#FF6A00]/25"><Shield className="h-4 w-4" />Админка</Link>;
}