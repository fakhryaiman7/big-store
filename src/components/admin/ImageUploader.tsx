"use client";

import { useState, useRef } from "react";
import { Upload, Loader2 } from "lucide-react";

export default function ImageUploader({
  label,
  value,
  onChange,
  compact = false,
}: {
  label?: string;
  value?: string | null;
  onChange: (url: string) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(file: File) {
    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "فشل رفع الصورة");
        return;
      }
      onChange(data.url);
    } catch {
      setError("حدث خطأ أثناء الرفع");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      {label && <label className="block text-sm font-bold text-slate-800">{label}</label>}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
      <div className="flex items-center gap-3">
        {value && !compact && (
          <img
            src={value}
            alt="Preview"
            width={64}
            height={64}
            className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
          />
        )}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 hover:border-[#B86B77] hover:text-[#B86B77] transition-colors disabled:opacity-50 ${
            compact ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-xs sm:text-sm"
          }`}
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{uploading ? "جاري الرفع…" : value ? "تغيير الصورة" : "رفع صورة"}</span>
        </button>
      </div>
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
}
