"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Search, Download, X, Save, Plus, Copy, Check, ChevronDown, Printer } from "lucide-react";
import {
  ALL_ORDER_SOURCES,
  ALL_SHIPMENT_STATUSES,
  formatDateDDMMYYYY,
  formatEgp,
  formatInvoiceAmount,
  ORDER_SOURCE_COLORS,
  ORDER_SOURCE_LABELS_AR,
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS_AR,
  SHIPPING_PAYER_LABELS_AR,
} from "@/lib/format";
import type { OrderSource, ShipmentStatus, ShippingPayer } from "@prisma/client";
import ManualOrderDrawer, {
  type ManualOrderGovernorate,
  type ManualOrderProduct,
  type ReturningCustomerHint,
} from "./ManualOrderDrawer";

interface OrderRow {
  id: string;
  orderNumber: string;
  orderSource: OrderSource;
  merchantCode: string | null;
  waybillNumber: string | null;
  pickupReceiptNumber: string | null;
  recipientName: string;
  recipientPhone: string;
  recipientPhoneAlt: string | null;
  governorateId?: string | null;
  governorateNameAr: string;
  areaCity: string;
  addressLine: string;
  shippingPayer: ShippingPayer;
  shipmentStatus: ShipmentStatus;
  subtotalMinor: number;
  discountMinor: number;
  couponCode: string | null;
  entryTotalMinor: number;
  collectedTotalMinor: number;
  shippingFeeMinor: number;
  adminNotes: string | null;
  customerNotes: string | null;
  createdAt: string;
  paymentRecord: { id: string; code: number } | null;
  items: Array<{
    id: string;
    titleAr: string;
    size: string;
    colorNameAr: string;
    quantity: number;
    unitPriceMinor: number;
    unitCostMinor: number;
    lineTotalMinor: number;
    imageUrl: string | null;
  }>;
}

export default function OrdersManagerClient({
  initialOrders,
  products: initialProducts,
  governorates,
  customers,
  initialOpenOrderId = null,
}: {
  initialOrders: OrderRow[];
  products: ManualOrderProduct[];
  governorates: ManualOrderGovernorate[];
  customers: ReturningCustomerHint[];
  initialOpenOrderId?: string | null;
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [products, setProducts] = useState(initialProducts);
  const lastOpenedParamRef = useRef<string | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [manualOpen, setManualOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  // Drawer editable fields
  const [waybillNumber, setWaybillNumber] = useState("");
  const [merchantCode, setMerchantCode] = useState("");
  const [pickupReceiptNumber, setPickupReceiptNumber] = useState("");
  const [shippingPayer, setShippingPayer] = useState<ShippingPayer>("RECIPIENT");
  const [shipmentStatus, setShipmentStatus] = useState<ShipmentStatus>("PENDING");
  const [entryEgp, setEntryEgp] = useState("");
  const [collectedEgp, setCollectedEgp] = useState("");
  const [shippingEgp, setShippingEgp] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    if (!initialOpenOrderId) {
      lastOpenedParamRef.current = null;
      return;
    }
    if (lastOpenedParamRef.current === initialOpenOrderId) return;
    const found = orders.find((o) => o.id === initialOpenOrderId);
    if (found) {
      lastOpenedParamRef.current = initialOpenOrderId;
      openDrawer(found);
    }
  }, [initialOpenOrderId, orders]);

  function handleShipmentStatusChange(next: ShipmentStatus) {
    setShipmentStatus(next);
    if (!activeOrder) return;

    const matchedGov = governorates.find(
      (g) =>
        (activeOrder.governorateId && g.id === activeOrder.governorateId) ||
        g.nameAr === activeOrder.governorateNameAr
    );
    const fallbackShipMinor =
      activeOrder.shippingFeeMinor > 0
        ? activeOrder.shippingFeeMinor
        : matchedGov?.shippingFeeMinor ?? 0;

    if (next === "RETURNED" || next === "RETURNED_TO_SENDER") {
      setCollectedEgp("0");
      if (Number(shippingEgp || 0) <= 0 && fallbackShipMinor > 0) {
        setShippingEgp(String(fallbackShipMinor / 100));
      }
      return;
    }

    if (next === "CANCELLED") {
      setCollectedEgp("0");
      setShippingEgp("0");
      return;
    }

    if (next === "DELIVERED") {
      if (Number(collectedEgp || 0) <= 0) {
        const entryFallback =
          Number(entryEgp || 0) > 0 ? entryEgp : String(activeOrder.entryTotalMinor / 100);
        setCollectedEgp(entryFallback);
      }
      if (Number(shippingEgp || 0) <= 0 && fallbackShipMinor > 0) {
        setShippingEgp(String(fallbackShipMinor / 100));
      }
    }
  }

  function openDrawer(order: OrderRow) {
    setActiveOrder(order);
    setCopiedPhone(false);
    setWaybillNumber(order.waybillNumber ?? "");
    setMerchantCode(order.merchantCode ?? "");
    setPickupReceiptNumber(order.pickupReceiptNumber ?? "");
    setShippingPayer(order.shippingPayer);
    setShipmentStatus(order.shipmentStatus);
    setEntryEgp(String(order.entryTotalMinor / 100));
    setCollectedEgp(String(order.collectedTotalMinor / 100));
    setShippingEgp(String(order.shippingFeeMinor / 100));
    setAdminNotes(order.adminNotes ?? "");
  }

  async function saveOrder() {
    if (!activeOrder) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${activeOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          waybillNumber: waybillNumber || null,
          merchantCode: merchantCode || null,
          pickupReceiptNumber: pickupReceiptNumber || null,
          shippingPayer,
          shipmentStatus,
          entryTotalMinor: Math.round(Number(entryEgp || 0) * 100),
          collectedTotalMinor: Math.round(Number(collectedEgp || 0) * 100),
          shippingFeeMinor: Math.round(Number(shippingEgp || 0) * 100),
          adminNotes: adminNotes || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        const updated = { ...data.order, createdAt: data.order.createdAt };
        setOrders((prev) => prev.map((o) => (o.id === activeOrder.id ? updated : o)));
        setActiveOrder(null);
        window.dispatchEvent(new CustomEvent("bigstore:orders-updated"));
      }
    } finally {
      setSaving(false);
    }
  }

  const filtered = orders.filter((o) => {
    if (statusFilter && o.shipmentStatus !== statusFilter) return false;
    if (sourceFilter && o.orderSource !== sourceFilter) return false;
    if (q) {
      const s = q.toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(s) ||
        (o.waybillNumber ?? "").toLowerCase().includes(s) ||
        o.recipientName.toLowerCase().includes(s) ||
        o.recipientPhone.includes(s)
      );
    }
    return true;
  });

  const bulkSlipsHref = (() => {
    const qs = new URLSearchParams();
    if (selectedIds.length > 0) {
      qs.set("ids", selectedIds.join(","));
    } else {
      if (statusFilter) qs.set("status", statusFilter);
      if (sourceFilter) qs.set("source", sourceFilter);
      if (q.trim()) qs.set("q", q.trim());
    }
    const str = qs.toString();
    return `/admin/orders/slips${str ? `?${str}` : ""}`;
  })();

  const courierExportHref = (() => {
    const qs = new URLSearchParams();
    if (selectedIds.length > 0) {
      qs.set("ids", selectedIds.join(","));
    } else {
      if (statusFilter) qs.set("status", statusFilter);
      if (sourceFilter) qs.set("source", sourceFilter);
      if (q.trim()) qs.set("q", q.trim());
    }
    const str = qs.toString();
    return `/api/admin/orders/courier-export${str ? `?${str}` : ""}`;
  })();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="بحث برقم الطلب / البوليصة / الهاتف…"
              aria-label="بحث في الطلبات"
              className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="تصفية بحالة الشحنة"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
          >
            <option value="">كل الحالات</option>
            {ALL_SHIPMENT_STATUSES.map((st) => (
              <option key={st} value={st}>{SHIPMENT_STATUS_LABELS_AR[st]}</option>
            ))}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            aria-label="تصفية بمصدر الطلب"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
          >
            <option value="">كل المصادر</option>
            {ALL_ORDER_SOURCES.map((src) => (
              <option key={src} value={src}>{ORDER_SOURCE_LABELS_AR[src]}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>+ إضافة طلب جديد (ماسنجر / يدوي)</span>
          </button>
          <Link
            href={bulkSlipsHref}
            target="_blank"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>
              طباعة بوالص الشحن ({selectedIds.length > 0 ? `المحدد: ${selectedIds.length}` : "المؤكد"})
            </span>
          </Link>
          <a
            href={courierExportHref}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>
              تصدير شيت الشحن (CSV/Excel){selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
            </span>
          </a>
          <a
            href="/api/admin/orders/export"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>تصدير CSV</span>
          </a>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-900 text-white text-xs">
              <tr>
                <th className="py-3 px-3 text-center w-10">
                  <input
                    type="checkbox"
                    aria-label="تحديد كل الطلبات"
                    checked={filtered.length > 0 && filtered.every((o) => selectedIds.includes(o.id))}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(filtered.map((o) => o.id));
                      } else {
                        setSelectedIds([]);
                      }
                    }}
                    className="w-4 h-4 accent-[#B86B77] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3 text-start font-bold">رقم الطلب / البوليصة</th>
                <th className="py-3 px-3 text-start font-bold">المصدر</th>
                <th className="py-3 px-3 text-start font-bold">التاريخ</th>
                <th className="py-3 px-3 text-start font-bold">المستلم</th>
                <th className="py-3 px-3 text-start font-bold">العنوان</th>
                <th className="py-3 px-3 text-start font-bold">الحالة</th>
                <th className="py-3 px-3 text-start font-bold">المحصّل / الشحن</th>
                <th className="py-3 px-3 text-center font-bold">سجل سداد</th>
                <th className="py-3 px-3 text-center font-bold">بوليصة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((o) => (
                <tr key={o.id} onClick={() => openDrawer(o)} className="hover:bg-slate-50 cursor-pointer">
                  <td
                    className="py-3 px-3 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      aria-label={`تحديد الطلب ${o.orderNumber}`}
                      checked={selectedIds.includes(o.id)}
                      onChange={(e) => {
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, o.id] : prev.filter((id) => id !== o.id)
                        );
                      }}
                      className="w-4 h-4 accent-[#B86B77] cursor-pointer"
                    />
                  </td>
                  <td className="py-3 px-3 tabular-nums">
                    <p className="font-extrabold text-slate-900">#{o.orderNumber}</p>
                    <p className="text-xs text-slate-500">بوليصة: {o.waybillNumber || "—"}</p>
                  </td>
                  <td className="py-3 px-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${ORDER_SOURCE_COLORS[o.orderSource]}`}>
                      {ORDER_SOURCE_LABELS_AR[o.orderSource]}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 tabular-nums">{formatDateDDMMYYYY(o.createdAt)}</td>
                  <td className="py-3 px-3">
                    <p className="font-bold text-slate-900">{o.recipientName}</p>
                    <p className="text-xs text-slate-500 tabular-nums" dir="ltr">{o.recipientPhone}</p>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700">{o.areaCity} — {o.governorateNameAr}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${SHIPMENT_STATUS_COLORS[o.shipmentStatus]}`}>
                      {SHIPMENT_STATUS_LABELS_AR[o.shipmentStatus]}
                    </span>
                  </td>
                  <td className="py-3 px-3 tabular-nums text-xs">
                    <p className="font-extrabold text-slate-900">{formatInvoiceAmount(o.collectedTotalMinor)}</p>
                    <p className="text-slate-500">شحن: {formatInvoiceAmount(o.shippingFeeMinor)}</p>
                  </td>
                  <td className="py-3 px-3 text-center tabular-nums">
                    {o.paymentRecord ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                        #{o.paymentRecord.code}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">غير مسوى</span>
                    )}
                  </td>
                  <td
                    className="py-3 px-3 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link
                      href={`/admin/orders/${o.id}/slip`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E6F4F1] text-[#0F5146] border border-[#B2DFD5] text-xs font-bold whitespace-nowrap hover:bg-[#0F5146] hover:text-white transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>طباعة بوليصة شحن</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Shipment Detail Drawer */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="تفاصيل الشحنة">
          <div className="fixed inset-0 bg-black/50" onClick={() => setActiveOrder(null)} />
          <div className="relative z-10 w-full max-w-2xl bg-white h-full max-h-[100dvh] shadow-2xl flex flex-col overscroll-contain">
            {/* Fixed Header */}
            <div className="shrink-0 border-b border-slate-200 bg-white p-4 sm:p-5 flex items-start justify-between gap-3">
              <div className="space-y-2 min-w-0">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>تفاصيل الشحنة</span>
                  <span dir="ltr" className="inline-block tabular-nums text-[#B86B77]">
                    #{activeOrder.orderNumber}
                  </span>
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-600 font-semibold tabular-nums">
                    {formatDateDDMMYYYY(activeOrder.createdAt)}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold border ${ORDER_SOURCE_COLORS[activeOrder.orderSource]}`}>
                    {ORDER_SOURCE_LABELS_AR[activeOrder.orderSource]}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold border ${SHIPMENT_STATUS_COLORS[activeOrder.shipmentStatus]}`}>
                    {SHIPMENT_STATUS_LABELS_AR[activeOrder.shipmentStatus]}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                aria-label="إغلاق"
                className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 shrink-0 transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div data-testid="order-drawer-body" className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* 1. Customer & Delivery Card */}
              <section className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5">
                <h3 className="text-sm font-extrabold text-slate-900">بيانات العميل والتوصيل</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-0.5">الاسم الكامل</p>
                    <p className="text-sm font-semibold text-slate-900">{activeOrder.recipientName}</p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-0.5">رقم الموبايل</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="text-sm font-semibold text-slate-900 tabular-nums">
                        {activeOrder.recipientPhone}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(activeOrder.recipientPhone);
                            setCopiedPhone(true);
                            setTimeout(() => setCopiedPhone(false), 1500);
                          } catch {
                            // clipboard unavailable
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:border-[#B86B77] hover:text-[#B86B77] transition-colors"
                      >
                        {copiedPhone ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span className="text-emerald-700">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {activeOrder.recipientPhoneAlt && (
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-0.5">رقم بديل</p>
                      <p dir="ltr" className="text-sm font-semibold text-slate-900 tabular-nums inline-block">
                        {activeOrder.recipientPhoneAlt}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-0.5">المحافظة والمنطقة</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {activeOrder.governorateNameAr} — {activeOrder.areaCity}
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <p className="text-xs font-medium text-slate-500 mb-0.5">العنوان بالتفصيل</p>
                    <p className="text-sm font-semibold text-slate-900 whitespace-pre-wrap break-words leading-relaxed">
                      {activeOrder.addressLine}
                    </p>
                  </div>

                  {activeOrder.customerNotes && (
                    <div className="sm:col-span-2 rounded-lg bg-white border border-slate-200 p-3">
                      <p className="text-xs font-medium text-slate-500 mb-1">ملاحظات العميل</p>
                      <p className="text-sm font-semibold text-slate-900 whitespace-pre-wrap break-words leading-relaxed">
                        {activeOrder.customerNotes}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* 2. Order Items Card */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">تفاصيل المنتجات المطلوبة</h3>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {activeOrder.items.length} صنف
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {activeOrder.items.map((item) => (
                    <div key={item.id} className="p-4 flex items-start gap-3.5">
                      <img
                        src={item.imageUrl || "/seed/cat-mens-warmers.webp"}
                        alt={item.titleAr}
                        width={56}
                        height={56}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-bold text-slate-900 leading-snug">{item.titleAr}</p>
                          <p className="text-base font-bold text-slate-900 tabular-nums shrink-0">
                            {formatEgp(item.lineTotalMinor, "ar")}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium tabular-nums">
                            الكمية: {item.quantity}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium">
                            المقاس: {item.size}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium">
                            اللون: {item.colorNameAr}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium tabular-nums">
                            سعر الوحدة: {formatEgp(item.unitPriceMinor, "ar")}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-slate-700 text-xs font-medium tabular-nums">
                            تكلفة القطعة: {formatEgp(item.unitCostMinor, "ar")}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Summary Breakdown */}
                <div className="bg-slate-50 border-t border-slate-200 p-4 space-y-2 text-sm tabular-nums">
                  <div className="flex items-center justify-between text-slate-700">
                    <span>المجموع الفرعي للمنتجات</span>
                    <span className="font-semibold text-slate-900">{formatEgp(activeOrder.subtotalMinor, "ar")}</span>
                  </div>
                  {activeOrder.discountMinor > 0 && (
                    <div className="flex items-center justify-between text-emerald-700">
                      <span>
                        الخصم{activeOrder.couponCode ? ` (كوبون ${activeOrder.couponCode})` : ""}
                      </span>
                      <span className="font-semibold">-{formatEgp(activeOrder.discountMinor, "ar")}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-700">
                    <span>رسوم الشحن</span>
                    <span className="font-semibold text-slate-900">{formatEgp(activeOrder.shippingFeeMinor, "ar")}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-base font-extrabold text-slate-900">
                    <span>الإجمالي النهائي</span>
                    <span>{formatEgp(activeOrder.entryTotalMinor, "ar")}</span>
                  </div>
                </div>
              </section>

              {/* 3. Order Net Profit (Admin-Only) */}
              {(() => {
                const collectedMinorPreview = Math.max(0, Math.round(Number(collectedEgp || 0) * 100));
                const shippingMinorPreview = Math.max(0, Math.round(Number(shippingEgp || 0) * 100));

                if (shipmentStatus === "RETURNED" || shipmentStatus === "RETURNED_TO_SENDER") {
                  const lossMinor = Math.max(0, shippingMinorPreview - collectedMinorPreview);
                  const hasLoss = lossMinor > 0;
                  return (
                    <div
                      data-testid="order-drawer-profit-banner"
                      className={`rounded-xl border p-4 text-sm flex flex-wrap items-center justify-between gap-2 tabular-nums ${
                        hasLoss
                          ? "bg-rose-50 border-rose-200 text-rose-950"
                          : "bg-slate-100 border-slate-200 text-slate-800"
                      }`}
                    >
                      <span className="font-extrabold">
                        طلب مرتجع — خسارة الشحن:{" "}
                        <span className={hasLoss ? "text-rose-700" : "text-slate-700"}>
                          {hasLoss ? `-${formatEgp(lossMinor, "ar")}` : "0 ج.م"}
                        </span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-800">
                        {hasLoss ? "خسارة مرتجع" : "مرتجع — تم تحصيل الشحن"}
                      </span>
                    </div>
                  );
                }

                if (shipmentStatus === "CANCELLED") {
                  return (
                    <div
                      data-testid="order-drawer-profit-banner"
                      className="rounded-xl border border-slate-200 bg-slate-100 text-slate-800 p-4 text-sm flex flex-wrap items-center justify-between gap-2 tabular-nums"
                    >
                      <span className="font-extrabold">طلب ملغي — صافي الربح: 0 ج.م</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700">
                        ملغي
                      </span>
                    </div>
                  );
                }

                const orderRevenueMinor = Math.max(0, activeOrder.subtotalMinor - activeOrder.discountMinor);
                const orderCogsMinor = activeOrder.items.reduce(
                  (acc, it) => acc + it.unitCostMinor * it.quantity,
                  0
                );
                const orderNetMinor = orderRevenueMinor - orderCogsMinor;
                const statusBadge =
                  shipmentStatus === "DELIVERED"
                    ? "محقق (تم التسليم)"
                    : "متوقع عند التسليم";
                const positive = orderNetMinor >= 0;

                return (
                  <div
                    data-testid="order-drawer-profit-banner"
                    className={`rounded-xl border p-4 space-y-2.5 text-sm ${
                      positive
                        ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                        : "bg-rose-50 border-rose-200 text-rose-950"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold">صافي ربح الطلب</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-800">
                        {statusBadge}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-1 tabular-nums">
                      <div>
                        <p className="text-xs font-medium text-slate-600">قيمة البيع</p>
                        <p className="font-bold text-slate-900 mt-0.5">{formatEgp(orderRevenueMinor, "ar")}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-600">تكلفة البضاعة</p>
                        <p className="font-bold text-slate-900 mt-0.5">{formatEgp(orderCogsMinor, "ar")}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-600">صافي الربح</p>
                        <p className={`font-extrabold mt-0.5 ${positive ? "text-emerald-700" : "text-rose-700"}`}>
                          {positive ? "+" : ""}
                          {formatEgp(orderNetMinor, "ar")}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 4. Editable Logistics Fields */}
              <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900">تعديل بيانات الشحنة والتحصيل</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ord-wb" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      رقم البوليصة
                    </label>
                    <input
                      id="ord-wb"
                      value={waybillNumber}
                      onChange={(e) => setWaybillNumber(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="ord-mc" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      كود التاجر
                    </label>
                    <input
                      id="ord-mc"
                      value={merchantCode}
                      onChange={(e) => setMerchantCode(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="ord-pk" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      رقم سند بيك اب
                    </label>
                    <input
                      id="ord-pk"
                      value={pickupReceiptNumber}
                      onChange={(e) => setPickupReceiptNumber(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="ord-payer" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      شحن على
                    </label>
                    <div className="relative">
                      <select
                        id="ord-payer"
                        value={shippingPayer}
                        onChange={(e) => setShippingPayer(e.target.value as ShippingPayer)}
                        className="w-full appearance-none rounded-xl border border-slate-300 bg-white ps-3.5 pe-9 py-2.5 text-sm font-medium text-slate-900"
                      >
                        <option value="RECIPIENT">{SHIPPING_PAYER_LABELS_AR.RECIPIENT}</option>
                        <option value="SENDER">{SHIPPING_PAYER_LABELS_AR.SENDER}</option>
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 pointer-events-none absolute end-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="ord-status" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      حالة الشحنة
                    </label>
                    <div className="relative">
                      <select
                        id="ord-status"
                        value={shipmentStatus}
                        onChange={(e) => handleShipmentStatusChange(e.target.value as ShipmentStatus)}
                        className="w-full appearance-none rounded-xl border border-slate-300 bg-white ps-3.5 pe-9 py-2.5 text-sm font-semibold text-slate-900"
                      >
                        {ALL_SHIPMENT_STATUSES.map((st) => (
                          <option key={st} value={st}>{SHIPMENT_STATUS_LABELS_AR[st]}</option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 pointer-events-none absolute end-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="ord-entry" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      إجمالي الشحنة عند الإدخال (ج.م)
                    </label>
                    <input
                      id="ord-entry"
                      type="number"
                      step="0.01"
                      value={entryEgp}
                      onChange={(e) => setEntryEgp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="ord-col" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      الإجمالي المحصّل (ج.م)
                    </label>
                    <input
                      id="ord-col"
                      type="number"
                      step="0.01"
                      value={collectedEgp}
                      onChange={(e) => setCollectedEgp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="ord-ship" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      قيمة الشحن (ج.م)
                    </label>
                    <input
                      id="ord-ship"
                      type="number"
                      step="0.01"
                      value={shippingEgp}
                      onChange={(e) => setShippingEgp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 tabular-nums"
                    />
                  </div>

                  {/* Full-width Net Summary Bar inside scrollable body */}
                  <div
                    data-testid="order-drawer-net-bar"
                    className="sm:col-span-2 rounded-xl bg-slate-900 text-white px-4 py-3 flex items-center justify-between text-sm font-bold tabular-nums"
                  >
                    <span>الصافي (المحصّل − قيمة الشحن)</span>
                    <span className="text-base">
                      {(Number(collectedEgp || 0) - Number(shippingEgp || 0)).toFixed(2)} ج.م
                    </span>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="ord-notes" className="block text-sm font-semibold text-slate-800 mb-1.5">
                      ملاحظات الشحنة (تظهر في الفاتورة)
                    </label>
                    <textarea
                      id="ord-notes"
                      rows={3}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900"
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Fixed Footer */}
            <div
              data-testid="order-drawer-footer"
              className="shrink-0 border-t border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  إلغاء
                </button>
                <Link
                  href={`/admin/orders/${activeOrder.id}/slip`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#B2DFD5] bg-[#E6F4F1] text-[#0F5146] text-sm font-bold hover:bg-[#0F5146] hover:text-white transition-colors"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>طباعة بوليصة شحن</span>
                </Link>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={saveOrder}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? "جاري الحفظ…" : "حفظ التعديلات"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ManualOrderDrawer
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        products={products}
        governorates={governorates}
        customers={customers}
        onCreated={(newOrder, decremented) => {
          setOrders((prev) => [{ ...newOrder, createdAt: newOrder.createdAt }, ...prev]);
          window.dispatchEvent(new CustomEvent("bigstore:orders-updated"));
          if (decremented.length > 0) {
            const decMap = new Map<string, number>();
            for (const d of decremented) decMap.set(d.variantId, (decMap.get(d.variantId) ?? 0) + d.qty);
            setProducts((prev) =>
              prev.map((p) => ({
                ...p,
                variants: p.variants.map((v) =>
                  decMap.has(v.id) ? { ...v, stock: Math.max(0, v.stock - decMap.get(v.id)!) } : v
                ),
              }))
            );
          }
        }}
      />
    </div>
  );
}
