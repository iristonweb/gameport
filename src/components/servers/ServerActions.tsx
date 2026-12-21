"use client";
import { useState } from "react";
import { Play, Copy, Check } from "lucide-react";
export default function ServerActions({ address, port }: { address: string; port: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { await navigator.clipboard.writeText(`${address}:${port}`); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <div className="flex gap-3">
      <a href={`steam://connect/${address}:${port}`} className="flex items-center gap-2 rounded-md bg-[#FF6A00] px-5 py-3 text-sm font-bold text-black hover:bg-[#FF8A3D]"><Play className="h-4 w-4" />Играть</a>
      <button onClick={copy} className="flex items-center gap-2 rounded-md border border-white/10 bg-[#121214] px-5 py-3 text-sm font-semibold hover:bg-white/5">{copied ? <Check className="h-4 w-4 text-[#FF8A3D]" /> : <Copy className="h-4 w-4" />}{address}:{port}</button>
    </div>
  );
}