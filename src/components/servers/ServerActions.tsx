"use client";
import { useState } from "react";
import { Play, Copy, Check } from "lucide-react";
export default function ServerActions({ address, port }: { address: string; port: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { await navigator.clipboard.writeText(`${address}:${port}`); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <div className="flex gap-3">
      <a href={`steam://connect/${address}:${port}`} className="flex items-center gap-2 rounded-md bg-[#0E2A1F] px-5 py-3 text-sm font-bold text-[#F2F1EA] hover:bg-[#143828]"><Play className="h-4 w-4" />Играть</a>
      <button onClick={copy} className="flex items-center gap-2 rounded-md border border-[#161A17]/10 bg-white px-5 py-3 text-sm font-semibold hover:bg-[#F2F1EA]">{copied ? <Check className="h-4 w-4 text-[#0E2A1F]" /> : <Copy className="h-4 w-4" />}{address}:{port}</button>
    </div>
  );
}