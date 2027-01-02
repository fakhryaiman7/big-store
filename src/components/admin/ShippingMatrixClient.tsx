"use client";

import { useState } from "react";
import { Save, Plus, CheckCircle2, ShieldCheck } from "lucide-react";

interface GovRow {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  shippingFeeMinor: number;
  estimatedDaysAr: string;
  isActive: boolean;
  sortOrder: number;
}

export default function ShippingMatrixClient({
  initial,
  initialCodInsurance,
}: {
  initial: GovRow[];
  initialCodInsurance: boolean;
}) {
  const [rows, setRows] = useState(
    initial.map((r) => ({ ...r, feeEgp: String(r.shippingFeeMinor / 100) }))
  );
  const [codInsurance, setCodInsurance] = useState(initialCodInsurance);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newNameAr, setNewNameAr] = useState("");
  const [newFee, setNewFee] = useState("85");
  const [newDays, setNewDays] = useState("");

  async function saveAll() {
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/admin/shipping/bulk", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: rows.map((r) => ({
            id: r.id,
            shippingFeeMinor: Math.round(Number(r.feeEgp || 0) * 100),
            estimatedDaysAr: r.estimatedDaysAr,
            isActive: r.isActive,
          })),
          enableHighValueCodInsurance: codInsurance,
        }),
      });
      if (res.ok) {
        setSavedMsg("تم حفظ جميع أسعار الشحن وإعدادات التحصيل وتحديث المتجر بنجاح!");
      }
    } finally {
      setSaving(false);
    }
  }

  async function addZone(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/shipping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: newCode,
        nameAr: newNameAr,
        shippingFeeMinor: Math.round(Number(newFee) * 100),
        estimatedDaysAr: newDays || "-",
      }),
    });
    const data = await res.json();
    if (res.ok && data.governorate) {
      setRows((prev) => [
        ...prev,
        { ...data.governorate, feeEgp: String(data.governorate.shippingFeeMinor / 100) },
      ]);
      setShowNew(false);
      setNewCode("");
      setNewNameAr("");
      setNewDays("");
    }
  }

  const activeCount = rows.filter((r) => r.isActive).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            أسعار الشحن لجميع محافظات مصر ({activeCount} مفعل / {rows.length} إجمالي)
          </h2>
          <p className="text-xs text-slate-500">
            مرتبة حسب جدول الشرقية إكسبريس — أي تعديل هنا يظهر مباشرة في صفحة إتمام الطلب (Checkout).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold hover:bg-slate-50"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>إضافة منطقة</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={saveAll}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? "جاري الحفظ…" : "حفظ الكل دفعة واحدة"}</span>
          </button>
        </div>
      </div>

      {/* Optional High-Value COD Insurance Setting */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#FDF3EE] text-[#B86B77] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <label htmlFor="cod-insurance-toggle" className="text-sm font-extrabold text-slate-900 cursor-pointer block">
              تطبيق رسوم تأمين وتحصيل 1% على ما يزيد عن 2,000 ج.م
            </label>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              اختياري (مغلق افتراضياً). مثال: طلب بقيمة 3,000 ج.م ← تُضاف رسوم تأمين 10 ج.م تلقائياً عند التفعيل.
            </p>
          </div>
        </div>
        <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0">
          <input
            id="cod-insurance-toggle"
            type="checkbox"
            checked={codInsurance}
            onChange={(e) => setCodInsurance(e.target.checked)}
            className="w-5 h-5 accent-[#B86B77] cursor-pointer"
          />
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              codInsurance
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-slate-100 border-slate-300 text-slate-600"
            }`}
          >
            {codInsurance ? "مفعل" : "مغلق"}
          </span>
        </label>
      </div>

      {savedMsg && (
        <div role="status" className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>{savedMsg}</span>
        </div>
      )}

      {showNew && (
        <form onSubmit={addZone} className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label htmlFor="zn-code" className="block text-xs font-bold mb-1">الكود *</label>
            <input id="zn-code" required value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} placeholder="NEW1" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="zn-name" className="block text-xs font-bold mb-1">اسم المنطقة / المحافظة *</label>
            <input id="zn-name" required value={newNameAr} onChange={(e) => setNewNameAr(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="zn-fee" className="block text-xs font-bold mb-1">السعر (ج.م)</label>
            <input id="zn-fee" type="number" required value={newFee} onChange={(e) => setNewFee(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="py-2 px-4 rounded-lg bg-[#111827] text-white text-sm font-bold">إضافة</button>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-900 text-white text-xs">
              <tr>
                <th className="py-3 px-4 text-center font-bold w-14">#</th>
                <th className="py-3 px-4 text-start font-bold">الكود</th>
                <th className="py-3 px-4 text-start font-bold">المحافظة / المنطقة</th>
                <th className="py-3 px-4 text-start font-bold">سعر الشحن (ج.م)</th>
                <th className="py-3 px-4 text-center font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, idx) => (
                <tr key={r.id} className={`hover:bg-slate-50 ${!r.isActive ? "bg-slate-50/70 opacity-75" : ""}`}>
                  <td className="py-2.5 px-4 text-center text-xs font-bold text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs font-bold text-slate-500">{r.code}</td>
                  <td className="py-2.5 px-4 font-bold text-slate-900">{r.nameAr}</td>
                  <td className="py-2.5 px-4">
                    <input
                      type="number"
                      min={0}
                      step="1"
                      aria-label={`سعر شحن ${r.nameAr}`}
                      value={r.feeEgp}
                      onChange={(e) =>
                        setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, feeEgp: e.target.value } : x)))
                      }
                      className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-bold text-slate-900 tabular-nums"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, isActive: !x.isActive } : x)))
                      }
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${
                        r.isActive
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-slate-100 border-slate-300 text-slate-600"
                      }`}
                    >
                      {r.isActive ? "مفعل" : "معطل"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
