"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { formatEgp } from "@/lib/format";

interface LowStockVariant {
  id: string;
  sku: string;
  size: string;
  colorNameAr: string;
  stock: number;
  product: { titleAr: string; images: Array<{ url: string }> };
}

export default function LowStockList({ initialItems }: { initialItems: LowStockVariant[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function restock(id: string, delta: number) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/variants/${id}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta }),
      });
      if (res.ok) {
        const data = await res.json();
        setItems((prev) =>
          prev
            .map((x) => (x.id === id ? { ...x, stock: data.variant.stock } : x))
            .filter((x) => x.stock <= 5)
        );
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return <p className="text-sm text-emerald-700 font-semibold py-6 text-center">كل المقاسات متوفرة بكمية ممتازة ✓</p>;
  }

  return (
    <ul className="divide-y divide-slate-100">
      {items.map((v) => (
        <li key={v.id} className="flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={v.product.images[0]?.url || "/seed/cat-mens-warmers.webp"}
              alt={v.product.titleAr}
              width={44}
              height={44}
              className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{v.product.titleAr}</p>
              <p className="text-xs text-slate-500">
                {v.size} · {v.colorNameAr} · <span className="font-mono">{v.sku}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-extrabold tabular-nums">
              باقي {v.stock}
            </span>
            <button
              type="button"
              disabled={busyId === v.id}
              onClick={() => restock(v.id, 10)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>10</span>
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MiniRevenueChart({ data }: { data: Array<{ label: string; revenueMinor: number; count: number }> }) {
  const maxVal = Math.max(10000, ...data.map((d) => d.revenueMinor));
  return (
    <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-48 pt-6">
      {data.map((d, idx) => {
        const pct = Math.max(6, Math.round((d.revenueMinor / maxVal) * 100));
        return (
          <div key={idx} className="flex flex-col items-center gap-2 h-full justify-end">
            <span className="text-[10px] font-bold text-slate-500 tabular-nums">
              {d.count}
            </span>
            <div
              title={`${d.label}: ${formatEgp(d.revenueMinor, "ar")} (${d.count} طلب)`}
              className="w-full max-w-[44px] rounded-t-lg bg-gradient-to-t from-[#111827] to-[#B86B77] transition-[height] duration-300"
              style={{ height: `${pct}%` }}
            />
            <span className="text-[10px] sm:text-xs font-semibold text-slate-600 tabular-nums">
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
