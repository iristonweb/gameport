"use client";
import { useCallback, useState } from "react";
import { Upload, X, Loader2 } from "lucide-react";
export default function ImageUploader({ value, onChange, kind, label }: { 
  value: string | null; onChange: (url: string | null) => void; 
  kind: "banner" | "logo"; label: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const upload = useCallback(async (file: File) => {
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    const res = await fetch("/api/admin/upload", { method: "POST", body: form });
    const data = await res.json();
    if (data.url) onChange(data.url);
    setUploading(false);
  }, [kind, onChange]);
  return (
    <div className="space-y-2">
      <label className="label text-[#9AA3AF]">{label}</label>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); }}
        className={`relative aspect-video overflow-hidden rounded-lg border-2 border-dashed transition ${dragOver ? "border-[#FF6A00] bg-[#FF6A00]/10" : "border-white/20 bg-[#17171A]"}`}
      >
        {value ? (
          <>
            <img src={value} alt="" className="h-full w-full object-cover" />
            <button onClick={() => onChange(null)} className="absolute right-2 top-2 rounded-full bg-red-500/90 p-1.5 text-white hover:bg-red-500">
              <X className="h-4 w-4" />
            </button>
          </>
        ) : (
          <label className="flex h-full cursor-pointer flex-col items-center justify-center gap-2">
            {uploading ? <Loader2 className="h-8 w-8 animate-spin text-[#FF6A00]" /> : (
              <>
                <Upload className="h-8 w-8 text-[#9A9186]" />
                <span className="text-sm text-[#9AA3AF]">Перетащи или <span className="text-[#FF6A00]">выбери файл</span></span>
              </>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { if (e.target.files?.[0]) upload(e.target.files[0]); }} disabled={uploading} />
          </label>
        )}
      </div>
    </div>
  );
}