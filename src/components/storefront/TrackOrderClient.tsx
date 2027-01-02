"use client";

import { useState } from "react";
import { Search, Package, CheckCircle2, Truck, Clock, AlertCircle } from "lucide-react";
import type { ShipmentStatus } from "@prisma/client";
import {
  formatDateDDMMYYYY,
  formatEgp,
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS_AR,
  SHIPMENT_STATUS_LABELS_EN,
  type Locale,
} from "@/lib/format";

interface TrackedOrder {
  orderNumber: string;
  waybillNumber: string | null;
  governorateNameAr: string;
  areaCity: string;
  shipmentStatus: ShipmentStatus;
  subtotalMinor: number;
  discountMinor: number;
  shippingFeeMinor: number;
  entryTotalMinor: number;
  createdAt: string;
  items: Array<{
    titleAr: string;
    titleEn: string;
    size: string;
    colorNameAr: string;
    quantity: number;
    lineTotalMinor: number;
    imageUrl: string | null;
  }>;
}

const TIMELINE_STEPS: Array<{ status: ShipmentStatus; labelAr: string; labelEn: string }> = [
  { status: "PENDING", labelAr: "جديد", labelEn: "New" },
  { status: "CONFIRMED", labelAr: "مؤكد", labelEn: "Confirmed" },
  { status: "SHIPPED", labelAr: "تم الشحن", labelEn: "Shipped" },
  { status: "DELIVERED", labelAr: "تم التسليم", labelEn: "Delivered" },
];

const STATUS_INDEX: Record<ShipmentStatus, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  SHIPPED: 2,
  DELIVERED: 3,
  PARTIAL_RETURN: 3,
  RETURNED: -1,
  RETURNED_TO_SENDER: -1,
  CANCELLED: -1,
};

export default function TrackOrderClient({ locale }: { locale: Locale }) {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch("/api/track-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber: orderNumber.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (locale === "ar" ? "لم يتم العثور على الطلب" : "Order not found"));
        return;
      }
      setOrder(data.order);
    } catch {
      setError(locale === "ar" ? "تعذر الاتصال بالخادم" : "Connection error");
    } finally {
      setLoading(false);
    }
  }

  const activeIdx = order ? STATUS_INDEX[order.shipmentStatus] : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 lg:py-20 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1C1917]">
          {locale === "ar" ? "تتبع طلبك" : "Track Your Order"}
        </h1>
        <p className="text-sm sm:text-base text-[#6B6560]">
          {locale === "ar"
            ? "أدخل رقم الطلب ورقم الموبايل المسجل به الطلب لمتابعة حالة الشحنة لحظة بلحظة."
            : "Enter both your order number and phone number to check your live shipment status."}
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2] p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="trk-no" className="block text-sm font-bold text-[#1C1917] mb-1.5">
              {locale === "ar" ? "رقم الطلب" : "Order Number"}
            </label>
            <input
              id="trk-no"
              type="text"
              dir="ltr"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="BS-1001"
              className="w-full rounded-xl border border-[#E5D5CF] bg-white px-4 py-2.5 text-sm font-semibold focus:border-[#B86B77] focus-visible:outline-none"
            />
          </div>
          <div>
            <label htmlFor="trk-phone" className="block text-sm font-bold text-[#1C1917] mb-1.5">
              {locale === "ar" ? "رقم الموبايل" : "Phone Number"}
            </label>
            <input
              id="trk-phone"
              type="tel"
              dir="ltr"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="010xxxxxxxx"
              className="w-full rounded-xl border border-[#E5D5CF] bg-white px-4 py-2.5 text-sm font-semibold focus:border-[#B86B77] focus-visible:outline-none"
            />
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors duration-200 disabled:opacity-50"
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          <span>{loading ? (locale === "ar" ? "جاري البحث…" : "Searching…") : locale === "ar" ? "عرض حالة الطلب" : "Check Status"}</span>
        </button>
      </form>

      {order && (
        <div className="rounded-2xl bg-white border border-[#F0E6E2] p-6 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0E6E2] pb-4">
            <div className="space-y-1">
              <p className="text-lg font-extrabold text-[#1C1917] flex items-center gap-2">
                <Package className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />
                <span dir="ltr" className="tabular-nums">#{order.orderNumber}</span>
              </p>
              <p className="text-xs text-[#6B6560] tabular-nums">
                {formatDateDDMMYYYY(order.createdAt)} · {order.governorateNameAr} — {order.areaCity}
                {order.waybillNumber ? ` · بوليصة: ${order.waybillNumber}` : ""}
              </p>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${SHIPMENT_STATUS_COLORS[order.shipmentStatus]}`}>
              {locale === "ar"
                ? SHIPMENT_STATUS_LABELS_AR[order.shipmentStatus]
                : SHIPMENT_STATUS_LABELS_EN[order.shipmentStatus]}
            </span>
          </div>

          {activeIdx >= 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {TIMELINE_STEPS.map((step, idx) => {
                const done = idx <= activeIdx;
                const Icon =
                  step.status === "DELIVERED"
                    ? CheckCircle2
                    : step.status === "SHIPPED"
                    ? Truck
                    : Clock;
                return (
                  <div
                    key={step.status}
                    className={`rounded-xl border p-3.5 text-center space-y-1.5 ${
                      done
                        ? "bg-[#FDF3EE] border-[#E8C8CE] text-[#1C1917]"
                        : "bg-slate-50 border-slate-200 text-slate-400"
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 mx-auto ${done ? "text-[#B86B77]" : "text-slate-300"}`}
                      aria-hidden="true"
                    />
                    <p className="text-xs font-extrabold">
                      {locale === "ar" ? step.labelAr : step.labelEn}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm font-bold text-rose-800 text-center">
              {locale === "ar"
                ? `حالة الطلب الحالية: ${SHIPMENT_STATUS_LABELS_AR[order.shipmentStatus]}`
                : `Current order status: ${SHIPMENT_STATUS_LABELS_EN[order.shipmentStatus]}`}
            </div>
          )}

          <div className="divide-y divide-[#F0E6E2] rounded-xl border border-[#F0E6E2] overflow-hidden">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 p-3.5 text-sm">
                <img
                  src={item.imageUrl || "/seed/cat-mens-warmers.webp"}
                  alt={locale === "ar" ? item.titleAr : item.titleEn}
                  width={52}
                  height={52}
                  className="w-13 h-13 rounded-lg object-cover border border-[#F0E6E2] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#1C1917] truncate">
                    {locale === "ar" ? item.titleAr : item.titleEn}
                  </p>
                  <p className="text-xs text-[#6B6560]">
                    {item.quantity}× · {item.size} · {item.colorNameAr}
                  </p>
                </div>
                <span className="font-bold tabular-nums">{formatEgp(item.lineTotalMinor, locale)}</span>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#FAF6F4] p-4 space-y-1.5 text-sm tabular-nums">
            <div className="flex justify-between text-[#6B6560]">
              <span>{locale === "ar" ? "الإجمالي الفرعي" : "Subtotal"}</span>
              <span className="font-bold text-[#1C1917]">{formatEgp(order.subtotalMinor, locale)}</span>
            </div>
            {order.discountMinor > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>{locale === "ar" ? "الخصم" : "Discount"}</span>
                <span>-{formatEgp(order.discountMinor, locale)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#6B6560]">
              <span>{locale === "ar" ? "مصاريف الشحن" : "Shipping"}</span>
              <span className="font-bold text-[#1C1917]">{formatEgp(order.shippingFeeMinor, locale)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E5D5CF] font-extrabold text-[#1C1917]">
              <span>{locale === "ar" ? "الإجمالي عند الاستلام" : "Total on Delivery"}</span>
              <span className="text-[#B86B77]">{formatEgp(order.entryTotalMinor, locale)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
