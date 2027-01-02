"use client";

import { useState } from "react";
import { Search, Download, X, Save, Plus } from "lucide-react";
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
  governorateNameAr: string;
  areaCity: string;
  addressLine: string;
  shippingPayer: ShippingPayer;
  shipmentStatus: ShipmentStatus;
  subtotalMinor: number;
  discountMinor: number;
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
}: {
  initialOrders: OrderRow[];
  products: ManualOrderProduct[];
  governorates: ManualOrderGovernorate[];
  customers: ReturningCustomerHint[];
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [products, setProducts] = useState(initialProducts);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [manualOpen, setManualOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [saving, setSaving] = useState(false);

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

  function openDrawer(order: OrderRow) {
    setActiveOrder(order);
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
                <th className="py-3 px-3 text-start font-bold">رقم الطلب / البوليصة</th>
                <th className="py-3 px-3 text-start font-bold">المصدر</th>
                <th className="py-3 px-3 text-start font-bold">التاريخ</th>
                <th className="py-3 px-3 text-start font-bold">المستلم</th>
                <th className="py-3 px-3 text-start font-bold">العنوان</th>
                <th className="py-3 px-3 text-start font-bold">الحالة</th>
                <th className="py-3 px-3 text-start font-bold">المحصّل / الشحن</th>
                <th className="py-3 px-3 text-center font-bold">سجل سداد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((o) => (
                <tr key={o.id} onClick={() => openDrawer(o)} className="hover:bg-slate-50 cursor-pointer">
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Shipment Detail Drawer */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/45" onClick={() => setActiveOrder(null)} />
          <div className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl flex flex-col overscroll-contain">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900 tabular-nums">تفاصيل الشحنة #{activeOrder.orderNumber}</h2>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${ORDER_SOURCE_COLORS[activeOrder.orderSource]}`}>
                    {ORDER_SOURCE_LABELS_AR[activeOrder.orderSource]}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{activeOrder.recipientName} — {activeOrder.recipientPhone}</p>
              </div>
              <button type="button" onClick={() => setActiveOrder(null)} aria-label="إغلاق" className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
                  {activeOrder.addressLine}
                </span>
              </div>

              {/* Line Items */}
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                {activeOrder.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-3 text-sm">
                    <img
                      src={item.imageUrl || "/seed/cat-mens-warmers.webp"}
                      alt={item.titleAr}
                      width={44}
                      height={44}
                      className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-900 truncate">{item.titleAr}</p>
                      <p className="text-xs text-slate-500">{item.quantity}× · {item.size} · {item.colorNameAr}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        تكلفة القطعة: {formatEgp(item.unitCostMinor, "ar")}
                      </p>
                    </div>
                    <span className="font-bold tabular-nums">{formatEgp(item.lineTotalMinor, "ar")}</span>
                  </div>
                ))}
              </div>

              {/* Order Net Profit (Admin-Only) */}
              {(() => {
                const orderRevenueMinor = Math.max(0, activeOrder.subtotalMinor - activeOrder.discountMinor);
                const orderCogsMinor = activeOrder.items.reduce(
                  (acc, it) => acc + it.unitCostMinor * it.quantity,
                  0
                );
                const collectedMinorPreview = Math.round(Number(collectedEgp || 0) * 100);
                const shippingMinorPreview = Math.round(Number(shippingEgp || 0) * 100);
                const isUncollectedReturn =
                  (shipmentStatus === "RETURNED" || shipmentStatus === "RETURNED_TO_SENDER") &&
                  collectedMinorPreview === 0;
                const orderNetMinor = isUncollectedReturn
                  ? -shippingMinorPreview
                  : orderRevenueMinor - orderCogsMinor;
                const statusBadge = isUncollectedReturn
                  ? "خسارة مرتجع"
                  : activeOrder.shipmentStatus === "DELIVERED"
                  ? "محقق (تم التسليم)"
                  : "متوقع عند التسليم";
                const positive = orderNetMinor >= 0;

                return (
                  <div
                    className={`rounded-xl border p-4 space-y-2 text-xs ${
                      positive
                        ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                        : "bg-rose-50/70 border-rose-200 text-rose-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-sm">صافي ربح الطلب</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/80 border border-current/20 text-[11px] font-bold">
                        {statusBadge}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                      <div>
                        <p className="text-slate-600">قيمة البيع</p>
                        <p className="font-bold text-slate-900">{formatEgp(orderRevenueMinor, "ar")}</p>
                      </div>
                      <div>
                        <p className="text-slate-600">تكلفة البضاعة</p>
                        <p className="font-bold text-slate-900">{formatEgp(orderCogsMinor, "ar")}</p>
                      </div>
                      <div>
                        <p className="text-slate-600">صافي الربح</p>
                        <p className={`font-extrabold ${positive ? "text-emerald-700" : "text-rose-700"}`}>
                          {positive ? "+" : ""}
                          {formatEgp(orderNetMinor, "ar")}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Editable Logistics Fields */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-wb" className="block text-xs font-bold mb-1">رقم البوليصة</label>
                  <input id="ord-wb" value={waybillNumber} onChange={(e) => setWaybillNumber(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label htmlFor="ord-mc" className="block text-xs font-bold mb-1">كود التاجر</label>
                  <input id="ord-mc" value={merchantCode} onChange={(e) => setMerchantCode(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="ord-pk" className="block text-xs font-bold mb-1">رقم سند بيك اب</label>
                  <input id="ord-pk" value={pickupReceiptNumber} onChange={(e) => setPickupReceiptNumber(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="ord-payer" className="block text-xs font-bold mb-1">شحن على</label>
                  <select id="ord-payer" value={shippingPayer} onChange={(e) => setShippingPayer(e.target.value as ShippingPayer)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="RECIPIENT">{SHIPPING_PAYER_LABELS_AR.RECIPIENT}</option>
                    <option value="SENDER">{SHIPPING_PAYER_LABELS_AR.SENDER}</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label htmlFor="ord-status" className="block text-xs font-bold mb-1">حالة الشحنة</label>
                  <select
                    id="ord-status"
                    value={shipmentStatus}
                    onChange={(e) => {
                      const next = e.target.value as ShipmentStatus;
                      setShipmentStatus(next);
                      if (next === "CANCELLED" || next === "RETURNED_TO_SENDER") {
                        setCollectedEgp("0");
                        setShippingEgp("0");
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                  >
                    {ALL_SHIPMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>{SHIPMENT_STATUS_LABELS_AR[st]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ord-entry" className="block text-xs font-bold mb-1">إجمالي الشحنة عند الإدخال</label>
                  <input id="ord-entry" type="number" step="0.01" value={entryEgp} onChange={(e) => setEntryEgp(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label htmlFor="ord-col" className="block text-xs font-bold mb-1">الإجمالي المحصّل</label>
                  <input id="ord-col" type="number" step="0.01" value={collectedEgp} onChange={(e) => setCollectedEgp(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                </div>
                <div>
                  <label htmlFor="ord-ship" className="block text-xs font-bold mb-1">قيمة الشحن</label>
                  <input id="ord-ship" type="number" step="0.01" value={shippingEgp} onChange={(e) => setShippingEgp(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                </div>
                <div className="flex items-end">
                  <div className="w-full p-2 rounded-lg bg-slate-100 text-xs font-extrabold text-center tabular-nums">
                    الصافي: {(Number(collectedEgp || 0) - Number(shippingEgp || 0)).toFixed(2)} ج.م
                  </div>
                </div>
                <div className="col-span-2">
                  <label htmlFor="ord-notes" className="block text-xs font-bold mb-1">ملاحظات الشحنة (تظهر في الفاتورة)</label>
                  <textarea id="ord-notes" rows={2} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveOrder(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold">
                إلغاء
              </button>
              <button type="button" disabled={saving} onClick={saveOrder} className="inline-flex items-center gap-2 px-6 py-2 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] disabled:opacity-50">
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
