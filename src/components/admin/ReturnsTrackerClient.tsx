"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  RotateCcw,
  CheckCircle2,
  Package,
  Search,
  X,
  Check,
  Undo2,
  Loader2,
  ReceiptText,
} from "lucide-react";
import type { ShipmentStatus } from "@prisma/client";
import {
  formatDateDDMMYYYY,
  formatEgp,
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS_AR,
} from "@/lib/format";

export interface ReturnOrderRow {
  id: string;
  orderNumber: string;
  waybillNumber: string | null;
  recipientName: string;
  recipientPhone: string;
  governorateNameAr: string;
  shipmentStatus: ShipmentStatus;
  returnedValueMinor: number;
  shippingFeeMinor: number;
  collectedTotalMinor: number;
  adminNotes: string | null;
  returnReceivedByMerchant: boolean;
  returnReceivedAt: string | null;
  returnReceiptNote: string | null;
  returnRestockedAt: string | null;
  createdAt: string;
  paymentRecord: { id: string; code: number } | null;
  hasRestockableItems: boolean;
}

type FilterTab = "unreceived" | "received" | "all";

export default function ReturnsTrackerClient({
  initialOrders,
}: {
  initialOrders: ReturnOrderRow[];
}) {
  const [orders, setOrders] = useState<ReturnOrderRow[]>(initialOrders);
  const [tab, setTab] = useState<FilterTab>("unreceived");
  const [q, setQ] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const o of initialOrders) {
      map[o.id] = o.returnReceiptNote ?? "";
    }
    return map;
  });
  const [restockChoices, setRestockChoices] = useState<Record<string, boolean>>({});
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    let unreceivedCount = 0;
    let unreceivedValueMinor = 0;
    let receivedCount = 0;
    let receivedValueMinor = 0;

    for (const o of orders) {
      if (o.returnReceivedByMerchant) {
        receivedCount += 1;
        receivedValueMinor += o.returnedValueMinor;
      } else {
        unreceivedCount += 1;
        unreceivedValueMinor += o.returnedValueMinor;
      }
    }

    return {
      unreceivedCount,
      unreceivedValueMinor,
      receivedCount,
      receivedValueMinor,
      totalCount: orders.length,
      totalValueMinor: unreceivedValueMinor + receivedValueMinor,
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab === "unreceived" && o.returnReceivedByMerchant) return false;
      if (tab === "received" && !o.returnReceivedByMerchant) return false;
      if (!needle) return true;
      const haystack = [
        o.waybillNumber ?? "",
        o.orderNumber,
        o.recipientName,
        o.recipientPhone,
        o.governorateNameAr,
        o.adminNotes ?? "",
        o.returnReceiptNote ?? "",
        o.paymentRecord ? String(o.paymentRecord.code) : "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [orders, tab, q]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((o) => selectedIds.includes(o.id));
  const anySelectedReceived = selectedIds.some(
    (id) => orders.find((o) => o.id === id)?.returnReceivedByMerchant
  );

  function notifySidebar() {
    window.dispatchEvent(new Event("bigstore:orders-updated"));
  }

  function toggleSelectAll() {
    if (allVisibleSelected) {
      const visibleSet = new Set(filtered.map((o) => o.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((o) => o.id)]);
      setSelectedIds(Array.from(merged));
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleToggleReceived(order: ReturnOrderRow, received: boolean) {
    setErrorMsg(null);
    setBusyId(order.id);
    try {
      const draftNote = (noteDrafts[order.id] ?? "").trim();
      const restockItems =
        received && order.hasRestockableItems && !order.returnRestockedAt
          ? Boolean(restockChoices[order.id])
          : false;

      const res = await fetch(`/api/admin/returns/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          received,
          note: draftNote,
          restockItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "تعذر تحديث حالة الاستلام");
        return;
      }

      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id
            ? {
                ...row,
                returnReceivedByMerchant: data.order.returnReceivedByMerchant,
                returnReceivedAt: data.order.returnReceivedAt,
                returnReceiptNote: data.order.returnReceiptNote,
                returnRestockedAt: data.order.returnRestockedAt,
              }
            : row
        )
      );
      setSelectedIds((prev) => prev.filter((id) => id !== order.id));
      notifySidebar();
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم، حاول مرة أخرى");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveNote(order: ReturnOrderRow) {
    const nextNote = (noteDrafts[order.id] ?? "").trim();
    const currentNote = (order.returnReceiptNote ?? "").trim();
    if (nextNote === currentNote) return;

    setErrorMsg(null);
    setBusyId(order.id);
    try {
      const res = await fetch(`/api/admin/returns/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: nextNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "تعذر حفظ الملاحظة");
        return;
      }
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id
            ? { ...row, returnReceiptNote: data.order.returnReceiptNote }
            : row
        )
      );
      setSavedNoteId(order.id);
      window.setTimeout(() => {
        setSavedNoteId((curr) => (curr === order.id ? null : curr));
      }, 1500);
    } catch {
      setErrorMsg("تعذر حفظ الملاحظة");
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulk(received: boolean) {
    if (selectedIds.length === 0) return;
    setErrorMsg(null);
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/returns/bulk-receive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderIds: selectedIds, received }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "تعذر تحديث الطلبات المحددة");
        return;
      }

      const idSet = new Set(selectedIds);
      setOrders((prev) =>
        prev.map((row) =>
          idSet.has(row.id)
            ? {
                ...row,
                returnReceivedByMerchant: received,
                returnReceivedAt: data.returnReceivedAt ?? null,
              }
            : row
        )
      );
      setSelectedIds([]);
      notifySidebar();
    } catch {
      setErrorMsg("تعذر الاتصال بالخادم");
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-amber-900">
              لسه عند شركة الشحن (لم يُستلم بعد)
            </span>
            <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-amber-100 text-amber-800 shrink-0">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p
              data-testid="returns-unreceived-count"
              className="text-2xl font-extrabold text-amber-950 tabular-nums"
            >
              {stats.unreceivedCount} طرد
            </p>
            <p
              data-testid="returns-unreceived-value"
              className="text-sm font-bold text-rose-700 mt-1 tabular-nums"
            >
              قيمة البضاعة (بدون الشحن): {formatEgp(stats.unreceivedValueMinor, "ar")}
            </p>
          </div>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-emerald-900">
              تم استلامه عندي (✓)
            </span>
            <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-100 text-emerald-700 shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p
              data-testid="returns-received-count"
              className="text-2xl font-extrabold text-emerald-900 tabular-nums"
            >
              {stats.receivedCount} طرد
            </p>
            <p
              data-testid="returns-received-value"
              className="text-sm font-bold text-emerald-800 mt-1 tabular-nums"
            >
              قيمة البضاعة (بدون الشحن): {formatEgp(stats.receivedValueMinor, "ar")}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-700">إجمالي المرتجعات</span>
            <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 text-slate-700 shrink-0">
              <Package className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p
              data-testid="returns-total-count"
              className="text-2xl font-extrabold text-slate-900 tabular-nums"
            >
              {stats.totalCount} طرد
            </p>
            <p className="text-sm font-bold text-slate-600 mt-1 tabular-nums">
              قيمة البضاعة (بدون الشحن): {formatEgp(stats.totalValueMinor, "ar")}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-1 rounded-lg hover:bg-rose-100"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs + Instant Search + Bulk Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: "unreceived",
                  label: "عند شركة الشحن (لم يُستلم)",
                  count: stats.unreceivedCount,
                  activeClass: "bg-amber-500 text-slate-950 border-amber-500",
                },
                {
                  id: "received",
                  label: "تم الاستلام عندي ✓",
                  count: stats.receivedCount,
                  activeClass: "bg-emerald-700 text-white border-emerald-700",
                },
                {
                  id: "all",
                  label: "الكل",
                  count: stats.totalCount,
                  activeClass: "bg-[#111827] text-white border-[#111827]",
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`returns-tab-${t.id}`}
                onClick={() => {
                  setTab(t.id);
                  setSelectedIds([]);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors ${
                  tab === t.id
                    ? t.activeClass
                    : "bg-white text-slate-700 border-slate-200 hover:border-[#B86B77]"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                    tab === t.id ? "bg-white/25 text-current" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="returns-search-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ابحث برقم البوليصة، رقم الطلب، الاسم أو الموبايل…"
              className="w-full rounded-xl border border-slate-300 ps-9 pe-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B86B77]/40 focus:border-[#B86B77]"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="مسح البحث"
                className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 rounded-md text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-xs font-extrabold text-slate-700 tabular-nums">
              تم تحديد {selectedIds.length} طرد
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulk(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold hover:bg-emerald-800 transition-colors disabled:opacity-50"
              >
                {bulkBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>✓ تعليم المحدد كمستلم ({selectedIds.length})</span>
              </button>
              {anySelectedReceived && (
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulk(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>تراجع عن الاستلام ({selectedIds.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-900"
              >
                إلغاء التحديد
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Returns Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-900 text-white text-xs">
              <tr>
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="تحديد كل المعروض"
                    className="w-4 h-4 accent-[#B86B77] rounded cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3 text-start font-bold">رقم البوليصة / الطلب</th>
                <th className="py-3 px-3 text-start font-bold">التاريخ / الفاتورة</th>
                <th className="py-3 px-3 text-start font-bold">المستلم والمحافظة</th>
                <th className="py-3 px-3 text-start font-bold">حالة شركة الشحن</th>
                <th className="py-3 px-3 text-start font-bold">قيمة البضاعة (بدون الشحن)</th>
                <th className="py-3 px-3 text-start font-bold min-w-[270px]">
                  حالة الاستلام عندك
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    {tab === "unreceived" && !q
                      ? "ممتاز! لا توجد أي مرتجعات متبقية عند شركة الشحن."
                      : tab === "received" && !q
                        ? "لم يتم تسجيل استلام أي مرتجعات بعد."
                        : "لا توجد نتائج مطابقة للبحث."}
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const isBusy = busyId === order.id;
                  const inReturnWarehouse = Boolean(
                    order.adminNotes?.includes("في مخزن المرتجعات")
                  );
                  const displayNote = noteDrafts[order.id] ?? "";

                  return (
                    <tr
                      key={order.id}
                      data-testid={`return-row-${order.waybillNumber || order.orderNumber}`}
                      className={
                        order.returnReceivedByMerchant
                          ? "bg-emerald-50/25 hover:bg-emerald-50/40"
                          : "hover:bg-slate-50"
                      }
                    >
                      <td className="py-3 px-3 text-center align-top">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(order.id)}
                          onChange={() => toggleSelect(order.id)}
                          aria-label={`تحديد الطلب ${order.waybillNumber || order.orderNumber}`}
                          className="w-4 h-4 accent-[#B86B77] rounded cursor-pointer mt-1"
                        />
                      </td>

                      <td className="py-3 px-3 align-top">
                        <Link
                          href={`/admin/orders?open=${order.id}`}
                          className="font-extrabold text-[#B86B77] hover:underline tabular-nums inline-block"
                          dir="ltr"
                        >
                          #{order.waybillNumber || order.orderNumber}
                        </Link>
                        {order.waybillNumber && (
                          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5" dir="ltr">
                            {order.orderNumber}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top">
                        <p className="text-slate-700 font-semibold tabular-nums">
                          {formatDateDDMMYYYY(order.createdAt)}
                        </p>
                        {order.paymentRecord ? (
                          <Link
                            href={`/admin/settlements/${order.paymentRecord.id}/print`}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-[#B86B77] mt-1 tabular-nums"
                          >
                            <ReceiptText className="w-3 h-3" aria-hidden="true" />
                            <span>فاتورة #{order.paymentRecord.code}</span>
                          </Link>
                        ) : (
                          <span className="text-[11px] text-slate-400">غير مسددة</span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top">
                        <p className="font-bold text-slate-900">{order.recipientName}</p>
                        <p className="text-xs text-slate-500">{order.governorateNameAr || "—"}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums mt-0.5" dir="ltr">
                          {order.recipientPhone}
                        </p>
                      </td>

                      <td className="py-3 px-3 align-top max-w-[230px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${SHIPMENT_STATUS_COLORS[order.shipmentStatus]}`}
                          >
                            {SHIPMENT_STATUS_LABELS_AR[order.shipmentStatus]}
                          </span>
                          {inReturnWarehouse && (
                            <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border bg-amber-50 text-amber-800 border-amber-200">
                              في مخزن المرتجعات
                            </span>
                          )}
                        </div>
                        {order.adminNotes && (
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {order.adminNotes}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top">
                        <p className="font-extrabold text-rose-700 tabular-nums">
                          {formatEgp(order.returnedValueMinor, "ar")}
                        </p>
                        {order.shippingFeeMinor > 0 && (
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            شحن: {formatEgp(order.shippingFeeMinor, "ar")}
                          </p>
                        )}
                      </td>

                      <td className="py-3 px-3 align-top">
                        <div className="space-y-2">
                          {order.returnReceivedByMerchant ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold tabular-nums">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    تم الاستلام ✓{" "}
                                    {order.returnReceivedAt
                                      ? formatDateDDMMYYYY(order.returnReceivedAt)
                                      : ""}
                                  </span>
                                </span>
                                {order.returnRestockedAt && (
                                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                    أُعيد للمخزون
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleReceived(order, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Undo2 className="w-3 h-3" />
                                )}
                                <span>تراجع</span>
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleReceived(order, true)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold hover:bg-emerald-800 transition-colors disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>✓ وصلني المرتجع</span>
                              </button>

                              {order.hasRestockableItems && !order.returnRestockedAt && (
                                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(restockChoices[order.id])}
                                    onChange={(e) =>
                                      setRestockChoices((prev) => ({
                                        ...prev,
                                        [order.id]: e.target.checked,
                                      }))
                                    }
                                    className="w-3.5 h-3.5 accent-emerald-700"
                                  />
                                  <span>إرجاع للمخزون</span>
                                </label>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={displayNote}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              onBlur={() => void handleSaveNote(order)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.currentTarget.blur();
                                }
                              }}
                              placeholder="ملاحظة الاستلام (مثال: وصلت سليمة)…"
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#B86B77]"
                            />
                            {savedNoteId === order.id && (
                              <span className="text-[10px] font-bold text-emerald-700 shrink-0">
                                حُفظ
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
