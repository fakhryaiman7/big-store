"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Printer, Plus, Search, Upload, X, Check, Loader2, Eye } from "lucide-react";
import {
  formatDateDDMMYYYY,
  formatInvoiceAmount,
  SHIPMENT_STATUS_LABELS_AR,
} from "@/lib/format";
import type { ShipmentStatus } from "@prisma/client";

interface RecordRow {
  id: string;
  code: number;
  recordDate: string;
  paidFrom: string;
  paidTo: string;
  amountMinor: number;
  notes: string;
  transferImageUrl: string | null;
  paymentMethodLabel: string;
  clientDisplayName: string;
  _count: { orders: number };
}

interface UnsettledOrder {
  id: string;
  orderNumber: string;
  waybillNumber: string | null;
  recipientName: string;
  recipientPhone: string;
  governorateNameAr: string;
  areaCity: string;
  shipmentStatus: ShipmentStatus;
  entryTotalMinor: number;
  collectedTotalMinor: number;
  shippingFeeMinor: number;
  adminNotes: string | null;
  createdAt: string;
}

export default function SettlementsClient({
  initialRecords,
  defaults,
}: {
  initialRecords: RecordRow[];
  defaults: {
    clientDisplayName: string;
    paymentMethodLabel: string;
    defaultPaidFrom: string;
    defaultPaidTo: string;
  };
}) {
  const [records, setRecords] = useState(initialRecords);
  const [q, setQ] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingUploadRecordId = useRef<string | null>(null);

  // Create Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [unsettledOrders, setUnsettledOrders] = useState<UnsettledOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newCode, setNewCode] = useState("");
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
  const [newPaidFrom, setNewPaidFrom] = useState(defaults.defaultPaidFrom);
  const [newPaidTo, setNewPaidTo] = useState(defaults.defaultPaidTo);
  const [newMethod, setNewMethod] = useState(defaults.paymentMethodLabel);
  const [newClientName, setNewClientName] = useState(defaults.clientDisplayName);
  const [newNotes, setNewNotes] = useState("");
  const [newTransferUrl, setNewTransferUrl] = useState("");
  const [manualAmountEgp, setManualAmountEgp] = useState("");
  const [creating, setCreating] = useState(false);

  const filtered = records.filter((r) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      String(r.code).includes(s) ||
      formatDateDDMMYYYY(r.recordDate).includes(s) ||
      r.notes.toLowerCase().includes(s) ||
      r.paymentMethodLabel.toLowerCase().includes(s)
    );
  });

  async function triggerInlineUpload(recordId: string) {
    pendingUploadRecordId.current = recordId;
    fileInputRef.current?.click();
  }

  async function onInlineFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const recordId = pendingUploadRecordId.current;
    e.target.value = "";
    if (!file || !recordId) return;
    setUploadingId(recordId);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) {
        alert(upData.error || "فشل رفع صورة التحويل");
        return;
      }
      const patchRes = await fetch(`/api/admin/settlements/${recordId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transferImageUrl: upData.url }),
      });
      if (patchRes.ok) {
        setRecords((prev) =>
          prev.map((r) => (r.id === recordId ? { ...r, transferImageUrl: upData.url } : r))
        );
      }
    } finally {
      setUploadingId(null);
      pendingUploadRecordId.current = null;
    }
  }

  async function openCreateModal() {
    setCreateOpen(true);
    setLoadingOrders(true);
    setSelectedIds([]);
    const maxCode = records.reduce((m, r) => Math.max(m, r.code), 4494);
    setNewCode(String(maxCode + 1));
    try {
      const res = await fetch("/api/admin/settlements/unsettled-orders");
      const data = await res.json();
      setUnsettledOrders(data.orders || []);
    } finally {
      setLoadingOrders(false);
    }
  }

  function toggleOrder(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const selectedOrders = unsettledOrders.filter((o) => selectedIds.includes(o.id));
  const totalCollectedMinor = selectedOrders.reduce((a, o) => a + o.collectedTotalMinor, 0);
  const totalShippingMinor = selectedOrders.reduce((a, o) => a + o.shippingFeeMinor, 0);
  const netMinor = totalCollectedMinor - totalShippingMinor;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/settlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode ? Number(newCode) : undefined,
          recordDate: newDate,
          paidFrom: newPaidFrom,
          paidTo: newPaidTo,
          notes: newNotes || `تم - ${selectedIds.length}`,
          paymentMethodLabel: newMethod,
          clientDisplayName: newClientName,
          transferImageUrl: newTransferUrl || null,
          orderIds: selectedIds,
          manualAmountMinor:
            selectedIds.length === 0 && manualAmountEgp
              ? Math.round(Number(manualAmountEgp) * 100)
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "تعذر إنشاء سجل السداد");
        return;
      }
      setRecords((prev) => [
        { ...data.record, recordDate: data.record.recordDate },
        ...prev,
      ]);
      setCreateOpen(false);
      setNewNotes("");
      setNewTransferUrl("");
      setManualAmountEgp("");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Hidden inline receipt file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={onInlineFileChange}
      />

      {/* Header matching sharqiaexpress reference */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">سجلات السداد</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إدارة دفعات التسوية المالية وإيصالات التحويل وطباعة فواتير السداد (13 عموداً)
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>إنشاء سجل سداد جديد</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث هنا … (كود السداد، التاريخ، ملاحظات، أو رقم البوليصة)"
          aria-label="بحث في سجلات السداد"
          className="w-full ps-10 pe-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/25"
        />
      </div>

      {/* EXACT 8-COLUMN RTL TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#222222] text-white text-[13px]">
                <th className="py-3.5 px-3 text-center font-bold border-e border-white/10">كود</th>
                <th className="py-3.5 px-3 text-center font-bold border-e border-white/10">التاريخ</th>
                <th className="py-3.5 px-3 text-center font-bold border-e border-white/10">سداد من</th>
                <th className="py-3.5 px-3 text-center font-bold border-e border-white/10">سداد إلى</th>
                <th className="py-3.5 px-3 text-center font-bold border-e border-white/10">قيمة السداد</th>
                <th className="py-3.5 px-3 text-center font-bold border-e border-white/10">ملاحظات</th>
                <th className="py-3.5 px-3 text-center font-bold border-e border-white/10">صورة التحويل</th>
                <th className="py-3.5 px-3 text-center font-bold">طباعة فاتورة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    لا توجد سجلات سداد مطابقة
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr
                    key={r.id}
                    className={idx % 2 === 1 ? "bg-slate-50/70 hover:bg-slate-100/70" : "bg-white hover:bg-slate-50"}
                  >
                    {/* 1. كود */}
                    <td className="py-3 px-3 text-center font-extrabold text-slate-900 tabular-nums border-e border-slate-100">
                      {r.code}
                    </td>

                    {/* 2. التاريخ */}
                    <td className="py-3 px-3 text-center text-slate-700 font-semibold tabular-nums border-e border-slate-100">
                      {formatDateDDMMYYYY(r.recordDate)}
                    </td>

                    {/* 3. سداد من */}
                    <td className="py-3 px-3 text-center border-e border-slate-100">
                      <span className="inline-flex px-3 py-1 rounded-full bg-[#D1FAE5] text-[#065F46] text-xs font-bold">
                        {r.paidFrom}
                      </span>
                    </td>

                    {/* 4. سداد إلى */}
                    <td className="py-3 px-3 text-center border-e border-slate-100">
                      <span className="inline-flex px-3 py-1 rounded-full bg-[#D1FAE5] text-[#065F46] text-xs font-bold">
                        {r.paidTo}
                      </span>
                    </td>

                    {/* 5. قيمة السداد */}
                    <td className="py-3 px-3 text-center border-e border-slate-100">
                      <span className="inline-flex px-3.5 py-1 rounded-full bg-[#DBEAFE] text-[#1D4ED8] text-sm font-extrabold tabular-nums">
                        {formatInvoiceAmount(r.amountMinor)}
                      </span>
                    </td>

                    {/* 6. ملاحظات */}
                    <td className="py-3 px-3 text-center font-semibold text-slate-800 border-e border-slate-100">
                      {r.notes || `تم - ${r._count.orders}`}
                    </td>

                    {/* 7. صورة التحويل */}
                    <td className="py-3 px-3 text-center border-e border-slate-100">
                      <div className="flex items-center justify-center gap-2">
                        {r.transferImageUrl ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(r.transferImageUrl)}
                              aria-label="عرض صورة التحويل"
                              className="group relative rounded-lg overflow-hidden border border-slate-300 w-10 h-10 shrink-0"
                            >
                              <img
                                src={r.transferImageUrl}
                                alt={`إيصال سداد ${r.code}`}
                                width={40}
                                height={40}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Eye className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={uploadingId === r.id}
                              onClick={() => triggerInlineUpload(r.id)}
                              className="text-[11px] font-bold text-slate-500 hover:text-[#B86B77]"
                            >
                              استبدال
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={uploadingId === r.id}
                            onClick={() => triggerInlineUpload(r.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-400 text-xs font-bold text-slate-700 hover:border-[#B86B77] hover:text-[#B86B77] disabled:opacity-50"
                          >
                            {uploadingId === r.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>رفع إيصال</span>
                          </button>
                        )}
                      </div>
                    </td>

                    {/* 8. طباعة فاتورة */}
                    <td className="py-3 px-3 text-center">
                      <Link
                        href={`/admin/settlements/${r.id}/print`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E6F4F1] text-[#0F5146] border border-[#B2DFD5] text-xs font-bold hover:bg-[#0F5146] hover:text-white transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>طباعة فاتورة</span>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Image Lightbox */}
      {lightboxUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75" onClick={() => setLightboxUrl(null)}>
          <div className="relative max-w-2xl max-h-[90vh] bg-white rounded-2xl p-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="إغلاق"
              className="absolute -top-3 -end-3 w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shadow"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <img src={lightboxUrl} alt="صورة التحويل" className="max-h-[82vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}

      {/* Create New Settlement Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setCreateOpen(false)} />
          <form
            onSubmit={handleCreate}
            className="relative z-10 w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-lg font-extrabold text-slate-900">إنشاء سجل سداد جديد</h3>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="إغلاق" className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Step 1: Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="st-code" className="block text-xs font-bold mb-1">كود السداد</label>
                  <input id="st-code" type="number" required value={newCode} onChange={(e) => setNewCode(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold tabular-nums" />
                </div>
                <div>
                  <label htmlFor="st-date" className="block text-xs font-bold mb-1">تاريخ الفاتورة</label>
                  <input id="st-date" type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="st-notes" className="block text-xs font-bold mb-1">ملاحظات (افتراضي: تم - العدد)</label>
                  <input id="st-notes" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder={`تم - ${selectedIds.length}`} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="st-from" className="block text-xs font-bold mb-1">سداد من</label>
                  <input id="st-from" value={newPaidFrom} onChange={(e) => setNewPaidFrom(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="st-to" className="block text-xs font-bold mb-1">سداد إلى</label>
                  <input id="st-to" value={newPaidTo} onChange={(e) => setNewPaidTo(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="st-method" className="block text-xs font-bold mb-1">طريقة السداد</label>
                  <input id="st-method" value={newMethod} onChange={(e) => setNewMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="st-client" className="block text-xs font-bold mb-1">اسم المستفيد في الفاتورة</label>
                  <input id="st-client" value={newClientName} onChange={(e) => setNewClientName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>

              {/* Step 2: Pick unsettled orders */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold">اختيار الشحنات غير المسوّاة ({unsettledOrders.length})</h4>
                  {unsettledOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIds(
                          selectedIds.length === unsettledOrders.length
                            ? []
                            : unsettledOrders.map((o) => o.id)
                        )
                      }
                      className="text-xs font-bold text-[#B86B77] hover:underline"
                    >
                      {selectedIds.length === unsettledOrders.length ? "إلغاء تحديد الكل" : "تحديد الكل"}
                    </button>
                  )}
                </div>

                {loadingOrders ? (
                  <p className="py-6 text-center text-sm text-slate-500">جاري تحميل الشحنات…</p>
                ) : unsettledOrders.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <p className="text-xs text-slate-600">كل الشحنات الحالية مربوطة بسجلات سداد. يمكنك إدخال قيمة يدوية مؤقتة إن رغبت:</p>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="قيمة السداد اليدوية (ج.م)"
                      value={manualAmountEgp}
                      onChange={(e) => setManualAmountEgp(e.target.value)}
                      className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    />
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                    {unsettledOrders.map((o) => {
                      const checked = selectedIds.includes(o.id);
                      const net = o.collectedTotalMinor - o.shippingFeeMinor;
                      return (
                        <label
                          key={o.id}
                          className={`flex items-center justify-between gap-3 p-3 cursor-pointer text-xs ${
                            checked ? "bg-emerald-50/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOrder(o.id)}
                              className="w-4 h-4 accent-[#111827]"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900">
                                #{o.orderNumber} {o.waybillNumber ? `(بوليصة ${o.waybillNumber})` : ""} — {o.recipientName}
                              </p>
                              <p className="text-slate-500">
                                {o.areaCity} · {o.governorateNameAr} · {SHIPMENT_STATUS_LABELS_AR[o.shipmentStatus]}
                              </p>
                            </div>
                          </div>
                          <div className="text-end tabular-nums shrink-0">
                            <p className="font-extrabold text-emerald-700">{formatInvoiceAmount(net)}</p>
                            <p className="text-[11px] text-slate-500">
                              {formatInvoiceAmount(o.collectedTotalMinor)} − {formatInvoiceAmount(o.shippingFeeMinor)}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Live Breakdown */}
              <div className="rounded-xl bg-[#F3F4F6] p-4 grid grid-cols-3 gap-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] font-bold text-slate-500">إجمالي المحصّل</p>
                  <p className="text-base font-extrabold text-slate-900">{formatInvoiceAmount(totalCollectedMinor)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-500">إجمالي الشحن</p>
                  <p className="text-base font-extrabold text-slate-700">{formatInvoiceAmount(totalShippingMinor)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-500">صافي قيمة السداد</p>
                  <p className="text-lg font-extrabold text-[#DC2626]">
                    {selectedIds.length > 0
                      ? formatInvoiceAmount(netMinor)
                      : manualAmountEgp
                      ? Number(manualAmountEgp).toFixed(2)
                      : "0.00"}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold">
                إلغاء
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-2 px-6 py-2 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] disabled:opacity-50"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{creating ? "جاري الحفظ…" : "حفظ سجل السداد"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
