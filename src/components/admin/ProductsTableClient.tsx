"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { calcDiscountPercent, formatEgp } from "@/lib/format";

interface ProductRow {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  priceMinor: number;
  compareAtPriceMinor: number | null;
  costPriceMinor: number;
  isActive: boolean;
  category: { id: string; nameAr: string };
  images: Array<{ url: string }>;
  variants: Array<{ stock: number }>;
}

export default function ProductsTableClient({
  initialProducts,
  categories,
  lowStockThreshold = 4,
}: {
  initialProducts: ProductRow[];
  categories: Array<{ id: string; nameAr: string }>;
  lowStockThreshold?: number;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");

  const filtered = products.filter((p) => {
    if (catFilter && p.category.id !== catFilter) return false;
    if (q) {
      const s = q.toLowerCase();
      return (
        p.titleAr.toLowerCase().includes(s) ||
        p.titleEn.toLowerCase().includes(s) ||
        p.slug.toLowerCase().includes(s)
      );
    }
    return true;
  });

  async function toggleActive(p: ProductRow) {
    const next = !p.isActive;
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: next }),
    });
    if (res.ok) {
      setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, isActive: next } : x)));
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`هل أنت متأكد من حذف "${title}"؟`)) return;
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) setProducts((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث باسم المنتج…"
              aria-label="بحث في المنتجات"
              className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="تصفية بالقسم"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
          >
            <option value="">كل الأقسام</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.nameAr}</option>
            ))}
          </select>
        </div>

        <Link
          href="/admin/products/new"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>إضافة منتج جديد</span>
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-900 text-white text-xs">
              <tr>
                <th className="py-3 px-4 text-start font-bold">المنتج</th>
                <th className="py-3 px-4 text-start font-bold">القسم</th>
                <th className="py-3 px-4 text-start font-bold">السعر قبل / بعد</th>
                <th className="py-3 px-4 text-start font-bold">المخزون</th>
                <th className="py-3 px-4 text-start font-bold">الحالة</th>
                <th className="py-3 px-4 text-center font-bold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const stock = p.variants.reduce((acc, v) => acc + v.stock, 0);
                const outOfStockCount = p.variants.filter((v) => v.stock === 0).length;
                const lowStockCount = p.variants.filter(
                  (v) => v.stock > 0 && v.stock <= lowStockThreshold
                ).length;
                const discount = calcDiscountPercent(p.priceMinor, p.compareAtPriceMinor);
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.images[0]?.url || "/seed/cat-mens-warmers.webp"}
                          alt={p.titleAr}
                          width={48}
                          height={48}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate max-w-[260px]">{p.titleAr}</p>
                          <p className="text-xs text-slate-500 truncate max-w-[260px]">{p.titleEn}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                        {p.category.nameAr}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900">{formatEgp(p.priceMinor, "ar")}</span>
                        {p.compareAtPriceMinor && p.compareAtPriceMinor > p.priceMinor && (
                          <span className="text-xs text-slate-400 line-through">
                            {formatEgp(p.compareAtPriceMinor, "ar")}
                          </span>
                        )}
                        {discount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[11px] font-bold">
                            -{discount}%
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] font-bold">
                        <span
                          className={
                            p.costPriceMinor > 0 && p.priceMinor <= p.costPriceMinor
                              ? "text-rose-700"
                              : "text-emerald-700"
                          }
                        >
                          ربح: {p.priceMinor - p.costPriceMinor >= 0 ? "+" : ""}
                          {formatEgp(p.priceMinor - p.costPriceMinor, "ar")}
                        </span>
                        <span className="text-slate-400">
                          تكلفة: {formatEgp(p.costPriceMinor, "ar")}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            outOfStockCount > 0 || stock <= lowStockThreshold
                              ? "bg-rose-50 text-rose-700"
                              : lowStockCount > 0
                              ? "bg-amber-50 text-amber-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {stock} قطعة
                        </span>
                        {outOfStockCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold whitespace-nowrap">
                            نفد مقاس/لون ({outOfStockCount})
                          </span>
                        )}
                        {lowStockCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold whitespace-nowrap">
                            مخزون منخفض ({lowStockCount})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleActive(p)}
                        className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                          p.isActive
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-slate-100 border-slate-300 text-slate-600"
                        }`}
                      >
                        {p.isActive ? "ظاهر" : "مخفي"}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <Link
                          href={`/admin/products/${p.id}`}
                          aria-label={`تعديل ${p.titleAr}`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:border-[#B86B77] hover:text-[#B86B77]"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.titleAr)}
                          aria-label={`حذف ${p.titleAr}`}
                          className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
