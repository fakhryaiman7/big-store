"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatEgp } from "@/lib/format";
import type { DiscountType } from "@prisma/client";

interface CouponRow {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderMinor: number | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}

export default function CouponsClient({ initial }: { initial: CouponRow[] }) {
  const [coupons, setCoupons] = useState(initial);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENT");
  const [value, setValue] = useState("10");
  const [minOrderEgp, setMinOrderEgp] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [creating, setCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const discountValue =
        discountType === "PERCENT" ? Number(value) : Math.round(Number(value) * 100);
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.toUpperCase(),
          discountType,
          discountValue,
          minOrderMinor: minOrderEgp ? Math.round(Number(minOrderEgp) * 100) : null,
          maxUses: maxUses ? Number(maxUses) : null,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.coupon) {
        setCoupons((prev) => [data.coupon, ...prev]);
        setCode("");
        setValue("10");
        setMinOrderEgp("");
        setMaxUses("");
      } else {
        alert(data.error || "تعذر إضافة الكود");
      }
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(c: CouponRow) {
    const res = await fetch(`/api/admin/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (res.ok) setCoupons((prev) => prev.map((x) => (x.id === c.id ? { ...x, isActive: !c.isActive } : x)));
  }

  async function removeCoupon(id: string) {
    const res = await fetch(`/api/admin/coupons/${id}`, { method: "DELETE" });
    if (res.ok) setCoupons((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
        <h2 className="text-base font-extrabold">إنشاء كود خصم جديد</h2>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label htmlFor="cpn-code" className="block text-xs font-bold mb-1">الكود *</label>
            <input id="cpn-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WINTER20" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase font-mono" />
          </div>
          <div>
            <label htmlFor="cpn-type" className="block text-xs font-bold mb-1">النوع</label>
            <select id="cpn-type" value={discountType} onChange={(e) => setDiscountType(e.target.value as DiscountType)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="PERCENT">نسبة مئوية %</option>
              <option value="FIXED">مبلغ ثابت (ج.م)</option>
            </select>
          </div>
          <div>
            <label htmlFor="cpn-val" className="block text-xs font-bold mb-1">القيمة *</label>
            <input id="cpn-val" type="number" min={1} required value={value} onChange={(e) => setValue(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
          </div>
          <div>
            <label htmlFor="cpn-min" className="block text-xs font-bold mb-1">حد أدنى (ج.م)</label>
            <input id="cpn-min" type="number" min={0} value={minOrderEgp} onChange={(e) => setMinOrderEgp(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
          </div>
          <div>
            <label htmlFor="cpn-max" className="block text-xs font-bold mb-1">أقصى استخدامات</label>
            <input id="cpn-max" type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
          </div>
        </div>
        <button type="submit" disabled={creating} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77]">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{creating ? "جاري الإنشاء…" : "إضافة الكود"}</span>
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <table className="w-full text-sm text-start">
          <thead className="bg-slate-900 text-white text-xs">
            <tr>
              <th className="py-3 px-4 text-start font-bold">الكود</th>
              <th className="py-3 px-4 text-start font-bold">الخصم</th>
              <th className="py-3 px-4 text-start font-bold">الحد الأدنى</th>
              <th className="py-3 px-4 text-start font-bold">الاستخدام</th>
              <th className="py-3 px-4 text-start font-bold">الحالة</th>
              <th className="py-3 px-4 text-center font-bold">حذف</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {coupons.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-mono font-extrabold text-slate-900">{c.code}</td>
                <td className="py-3 px-4 font-bold tabular-nums">
                  {c.discountType === "PERCENT" ? `${c.discountValue}%` : formatEgp(c.discountValue, "ar")}
                </td>
                <td className="py-3 px-4 text-slate-600 tabular-nums">
                  {c.minOrderMinor ? formatEgp(c.minOrderMinor, "ar") : "بدون حد"}
                </td>
                <td className="py-3 px-4 tabular-nums">
                  {c.usedCount} / {c.maxUses ?? "∞"}
                </td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      c.isActive ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-slate-100 border-slate-300 text-slate-600"
                    }`}
                  >
                    {c.isActive ? "مفعل" : "متوقف"}
                  </button>
                </td>
                <td className="py-3 px-4 text-center">
                  <button type="button" onClick={() => removeCoupon(c.id)} aria-label="حذف الكوبون" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
