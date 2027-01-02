"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, Save, X, Megaphone } from "lucide-react";
import type { AdPlatform } from "@prisma/client";
import {
  AD_PLATFORM_LABELS_AR,
  ALL_AD_PLATFORMS,
  formatDateDDMMYYYY,
  formatEgp,
} from "@/lib/format";

export interface AdSpendItem {
  id: string;
  spendDate: string; // ISO
  platform: AdPlatform;
  campaignName: string | null;
  amountMinor: number;
  notes: string | null;
}

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function AdSpendManagerClient({
  initialAdSpends,
  onChanged,
}: {
  initialAdSpends: AdSpendItem[];
  onChanged: () => void;
}) {
  const [items, setItems] = useState<AdSpendItem[]>(initialAdSpends);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [spendDate, setSpendDate] = useState(todayIsoDate());
  const [platform, setPlatform] = useState<AdPlatform>("FACEBOOK_ADS");
  const [campaignName, setCampaignName] = useState("");
  const [amountEgp, setAmountEgp] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  function resetForm() {
    setEditingId(null);
    setSpendDate(todayIsoDate());
    setPlatform("FACEBOOK_ADS");
    setCampaignName("");
    setAmountEgp("");
    setNotes("");
    setErr("");
  }

  function startEdit(row: AdSpendItem) {
    setEditingId(row.id);
    setSpendDate(row.spendDate.slice(0, 10));
    setPlatform(row.platform);
    setCampaignName(row.campaignName ?? "");
    setAmountEgp(String(row.amountMinor / 100));
    setNotes(row.notes ?? "");
    setErr("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountMinor = Math.round(Number(amountEgp || 0) * 100);
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      setErr("أدخل مبلغ إعلان صحيح أكبر من صفر");
      return;
    }
    setSaving(true);
    setErr("");
    try {
      const url = editingId ? `/api/admin/ad-spend/${editingId}` : "/api/admin/ad-spend";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spendDate,
          platform,
          campaignName: campaignName.trim() || null,
          amountMinor,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "تعذر حفظ مصروف الإعلان");
        return;
      }
      if (editingId) {
        setItems((prev) => prev.map((x) => (x.id === editingId ? data.adSpend : x)));
      } else {
        setItems((prev) => [data.adSpend, ...prev]);
      }
      resetForm();
      onChanged();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("هل أنت متأكد من حذف هذا المصروف الإعلاني؟")) return;
    const res = await fetch(`/api/admin/ad-spend/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (editingId === id) resetForm();
      onChanged();
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#B86B77]" aria-hidden="true" />
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            إدارة مصاريف الإعلانات
          </h3>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">{items.length} عملية</span>
      </div>

      <form onSubmit={handleSubmit} className="p-5 bg-slate-50 border-b border-slate-200 space-y-3">
        {err && (
          <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            {err}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-2">
            <label htmlFor="ad-date" className="block text-xs font-bold mb-1">التاريخ</label>
            <input
              id="ad-date"
              type="date"
              required
              value={spendDate}
              onChange={(e) => setSpendDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums"
            />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="ad-platform" className="block text-xs font-bold mb-1">المنصة</label>
            <select
              id="ad-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as AdPlatform)}
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
            >
              {ALL_AD_PLATFORMS.map((p) => (
                <option key={p} value={p}>{AD_PLATFORM_LABELS_AR[p]}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <label htmlFor="ad-camp" className="block text-xs font-bold mb-1">اسم الحملة</label>
            <input
              id="ad-camp"
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              placeholder="مثال: حملة دفايات موناليزا"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="ad-amount" className="block text-xs font-bold mb-1">المبلغ (ج.م) *</label>
            <input
              id="ad-amount"
              type="number"
              step="0.01"
              min="1"
              required
              value={amountEgp}
              onChange={(e) => setAmountEgp(e.target.value)}
              placeholder="500"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums"
            />
          </div>
          <div className="lg:col-span-3 flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-[#111827] text-white text-xs font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
            >
              {editingId ? <Save className="w-3.5 h-3.5" aria-hidden="true" /> : <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{saving ? "حفظ…" : editingId ? "تحديث" : "إضافة مصروف"}</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                aria-label="إلغاء التعديل"
                className="p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <div>
          <label htmlFor="ad-notes" className="block text-xs font-bold mb-1">ملاحظات (اختياري)</label>
          <input
            id="ad-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="تفاصيل إضافية عن الحملة أو الاستهداف…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
          />
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-start">
          <thead className="bg-slate-900 text-white text-xs">
            <tr>
              <th className="py-3 px-4 text-start font-bold">التاريخ</th>
              <th className="py-3 px-4 text-start font-bold">المنصة</th>
              <th className="py-3 px-4 text-start font-bold">اسم الحملة</th>
              <th className="py-3 px-4 text-start font-bold">المبلغ</th>
              <th className="py-3 px-4 text-start font-bold">ملاحظات</th>
              <th className="py-3 px-4 text-center font-bold">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500">
                  لم يتم تسجيل أي مصاريف إعلانات بعد.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 text-xs font-semibold tabular-nums">
                    {formatDateDDMMYYYY(row.spendDate)}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                      {AD_PLATFORM_LABELS_AR[row.platform]}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs font-bold text-slate-900">
                    {row.campaignName || "—"}
                  </td>
                  <td className="py-3 px-4 font-extrabold text-rose-700 tabular-nums">
                    {formatEgp(row.amountMinor, "ar")}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 max-w-[240px] truncate">
                    {row.notes || "—"}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(row)}
                        aria-label="تعديل المصروف"
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:border-[#B86B77] hover:text-[#B86B77]"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(row.id)}
                        aria-label="حذف المصروف"
                        className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
