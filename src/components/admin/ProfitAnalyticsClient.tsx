"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import {
  TrendingUp,
  PackageCheck,
  RotateCcw,
  Wallet,
  ArrowLeft,
  Megaphone,
  Target,
  Gauge,
  CheckCircle2,
  Minus,
  Equal,
  Truck,
  Banknote,
  Receipt,
  FileMinus,
  Landmark,
} from "lucide-react";
import {
  formatDateDDMMYYYY,
  formatEgp,
  ORDER_SOURCE_COLORS,
  ORDER_SOURCE_LABELS_AR,
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS_AR,
} from "@/lib/format";
import type { ProfitDateRange, ProfitReport } from "@/lib/profit";
import AdSpendManagerClient, { type AdSpendItem } from "./AdSpendManagerClient";

const RANGE_OPTIONS: Array<{ id: ProfitDateRange; label: string }> = [
  { id: "today", label: "اليوم" },
  { id: "7d", label: "آخر 7 أيام" },
  { id: "month", label: "هذا الشهر" },
  { id: "all", label: "الكل" },
  { id: "custom", label: "فترة مخصصة" },
];

export default function ProfitAnalyticsClient({
  initialReport,
  showFullPageLink = false,
  initialAdSpends,
  showAdSpendManager = false,
  showReturnedOrdersTable = false,
}: {
  initialReport: ProfitReport;
  showFullPageLink?: boolean;
  initialAdSpends?: AdSpendItem[];
  showAdSpendManager?: boolean;
  showReturnedOrdersTable?: boolean;
}) {
  const [report, setReport] = useState<ProfitReport>(initialReport);
  const [range, setRange] = useState<ProfitDateRange>(initialReport.range);
  const [customFrom, setCustomFrom] = useState(initialReport.from ?? "");
  const [customTo, setCustomTo] = useState(initialReport.to ?? "");
  const [loading, setLoading] = useState(false);

  const fetchReport = useCallback(
    async (nextRange: ProfitDateRange, fromVal?: string, toVal?: string) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ range: nextRange });
        if (nextRange === "custom") {
          if (fromVal) qs.set("from", fromVal);
          if (toVal) qs.set("to", toVal);
        }
        const res = await fetch(`/api/admin/profit?${qs.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setReport(data.report);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  function handleRangeClick(nextRange: ProfitDateRange) {
    setRange(nextRange);
    if (nextRange !== "custom") {
      void fetchReport(nextRange);
    }
  }

  const netPositive = report.finalNetProfitMinor >= 0;
  const formatNum = (minor: number) =>
    new Intl.NumberFormat("en-EG", {
      minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(minor / 100);
  const returnedOrdersShippingLossSum = report.returnedOrders.reduce(
    (acc, r) => acc + r.shippingLossMinor,
    0
  );

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
            تحليل صافي الربح ومصاريف الإعلانات (خاص بالإدارة)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            المُسلّم ({report.deliveredOrdersCount}) · المرتجع ({report.returnedOrdersAllCount}) · إجمالي الطلبات المشحونة والمنتهية ({report.finalizedOrdersCount}) · إجمالي الطلبات غير الملغية ({report.totalOrdersCount}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleRangeClick(opt.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors duration-200 ${
                range === opt.id
                  ? "bg-[#111827] text-white border-[#111827]"
                  : "bg-white text-slate-700 border-slate-200 hover:border-[#B86B77]"
              }`}
            >
              {opt.label}
            </button>
          ))}
          {showFullPageLink && (
            <Link
              href="/admin/profit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#B86B77] hover:underline"
            >
              <span>تقرير الأرباح والإعلانات</span>
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {range === "custom" && (
        <div className="flex flex-wrap items-end gap-3 bg-white rounded-2xl border border-slate-200 p-4">
          <div>
            <label htmlFor="profit-from" className="block text-xs font-bold text-slate-700 mb-1">
              من تاريخ
            </label>
            <input
              id="profit-from"
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="profit-to" className="block text-xs font-bold text-slate-700 mb-1">
              إلى تاريخ
            </label>
            <input
              id="profit-to"
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchReport("custom", customFrom, customTo)}
            className="px-5 py-2 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors duration-200 disabled:opacity-50"
          >
            {loading ? "جاري الحساب…" : "تطبيق الفترة"}
          </button>
        </div>
      )}

      {/* Top Row: Sales & Returns Waterfall (Gross Sales - Returned Value = Net Actual Sales) */}
      <div className={`space-y-2.5 ${loading ? "opacity-70" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-xs font-bold text-slate-600">
            إجمالي المبيعات (قبل المرتجعات) − قيمة المرتجعات = صافي المبيعات الفعلية
          </p>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 tabular-nums">
            <span>{formatEgp(report.grossSalesMinor, "ar")}</span>
            <span aria-hidden="true">−</span>
            <span className="text-rose-700">{formatEgp(report.returnedValueMinor, "ar")}</span>
            <span aria-hidden="true">=</span>
            <span className="text-emerald-700">{formatEgp(report.netSalesMinor, "ar")}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {/* Gross Sales */}
          <div className="relative bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-700">إجمالي المبيعات (قبل المرتجعات)</span>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 text-slate-700 shrink-0">
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatEgp(report.grossSalesMinor, "ar")}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {report.finalizedOrdersCount} طلب مشحون ومنتهي
              </p>
            </div>
            <span
              aria-hidden="true"
              className="hidden lg:flex absolute top-1/2 -left-4 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-white border border-slate-300 text-slate-600 items-center justify-center shadow-xs"
            >
              <Minus className="w-3.5 h-3.5" />
            </span>
          </div>

          {/* Returned Orders Value */}
          <div className="relative bg-rose-50/70 rounded-2xl border border-rose-200 p-5 shadow-xs flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-rose-900">قيمة المرتجعات</span>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-rose-100 text-rose-700 shrink-0">
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-rose-700 tabular-nums">
                {formatEgp(report.returnedValueMinor, "ar")}
              </p>
              <p className="text-xs font-bold text-rose-800 mt-1 tabular-nums">
                {report.returnedOrdersAllCount} طلب مرتجع · نسبة المرتجع: {report.returnRatePct.toFixed(1)}%
              </p>
            </div>
            <span
              aria-hidden="true"
              className="hidden lg:flex absolute top-1/2 -left-4 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-white border border-slate-300 text-slate-600 items-center justify-center shadow-xs"
            >
              <Equal className="w-3.5 h-3.5" />
            </span>
          </div>

          {/* Net Actual Sales */}
          <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5 shadow-xs flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-emerald-900">صافي المبيعات الفعلية (بعد خصم المرتجعات)</span>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-100 text-emerald-700 shrink-0">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-emerald-800 tabular-nums">
                {formatEgp(report.netSalesMinor, "ar")}
              </p>
              <p className="text-xs font-bold text-emerald-800 mt-1 tabular-nums">
                {report.deliveredOrdersCount} طلب مُسلّم
                {report.partialDeliveredCount > 0
                  ? ` · +${report.partialDeliveredCount} تسليم جزئي`
                  : ""}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Profit & Expenses */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${loading ? "opacity-70" : ""}`}>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">إجمالي تكلفة البضاعة (COGS)</span>
            <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-amber-50 text-amber-700">
              <PackageCheck className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-xl font-extrabold text-slate-900 tabular-nums">
            {formatEgp(report.cogsMinor, "ar")}
          </p>
          <p className="text-[11px] text-slate-500">تكلفة الشراء الفعلية للقطع المُسلّمة</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">خسارة شحن المرتجعات</span>
            <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-rose-50 text-rose-700">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-xl font-extrabold text-rose-700 tabular-nums">
            {formatEgp(report.returnShippingLossMinor, "ar")}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {report.returnedOrdersCount} عملية مرتجع/بيك اب غير محصّلة
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">إجمالي مصاريف الإعلانات (Ad Spend)</span>
            <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#FDF3EE] text-[#B86B77]">
              <Megaphone className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-xl font-extrabold text-slate-900 tabular-nums">
            {formatEgp(report.totalAdSpendMinor, "ar")}
          </p>
          <p className="text-[11px] text-slate-500">المصروف المسجّل ضمن الفترة المختارة</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">صافي الربح النهائي في الجيب</span>
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                netPositive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
              }`}
            >
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p
              className={`text-xl font-extrabold tabular-nums ${
                netPositive ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {netPositive ? "+" : ""}
              {formatEgp(report.finalNetProfitMinor, "ar")}
            </p>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums border ${
                netPositive
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              هامش {report.finalNetMarginPct.toFixed(1)}%
            </span>
          </div>
          <p className="text-[11px] text-slate-500">صافي المبيعات − التكلفة − خسارة الشحن − الإعلانات</p>
        </div>
      </div>

      {/* Courier & Shipping Reconciliation Strip */}
      <div
        className={`bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4 ${
          loading ? "opacity-70" : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              تفاصيل الشحن والتحصيل (مطابق لفواتير PDF)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ملخص الشحن والتحصيل — مطابق لفواتير شركة الشحن
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
            <span>{report.courierShipmentCount} شحنة</span>
            <span aria-hidden="true">·</span>
            <span>{report.courierPickupCount} سند بيك أب</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-stretch">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 leading-snug">
                إجمالي الشحنات عند الإدخال (شامل الشحن)
              </span>
              <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-white border border-slate-200 text-slate-700 shrink-0">
                <Truck className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                {formatEgp(report.courierEntryTotalMinor, "ar")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {report.courierShipmentCount} شحنة
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 leading-snug">
                إجمالي المحصّل من العملاء
              </span>
              <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-white border border-slate-200 text-emerald-700 shrink-0">
                <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                {formatEgp(report.courierCollectedTotalMinor, "ar")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">إجمالي التحصيل من المندوبين</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 leading-snug">
                إجمالي مصاريف الشحن المخصومة
              </span>
              <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-white border border-slate-200 text-amber-700 shrink-0">
                <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                {formatEgp(report.courierTotalShippingMinor, "ar")}
              </p>
              <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 tabular-nums">
                <p>شحن المسلّم والجزئي: {formatEgp(report.courierDeliveredAndPartialShippingMinor, "ar")}</p>
                <p>شحن مرتجع دفعه العميل: {formatEgp(report.courierCustomerPaidReturnShippingMinor, "ar")}</p>
                <p className="text-rose-700 font-semibold">
                  خسارة شحن مرتجعات عليك: {formatEgp(report.courierMerchantReturnShippingLossMinor, "ar")}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-slate-600 leading-snug">
                خصم سندات البيك أب
              </span>
              <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-white border border-slate-200 text-rose-700 shrink-0">
                <FileMinus className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-lg font-extrabold text-rose-700 tabular-nums">
                {formatEgp(report.courierPickupFeesMinor, "ar")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {report.courierPickupCount} سند بيك أب
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900 leading-snug">
                صافي السداد من شركة الشحن
              </span>
              <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-100 text-emerald-700 shrink-0">
                <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
            <div>
              <p className="text-lg font-extrabold text-emerald-800 tabular-nums">
                {formatEgp(report.courierNetSettlementMinor, "ar")}
              </p>
              <p className="mt-1 inline-flex flex-wrap items-center gap-1 text-[11px] font-bold text-emerald-800 tabular-nums">
                <span>{formatNum(report.courierCollectedTotalMinor)}</span>
                <span aria-hidden="true">−</span>
                <span>{formatNum(report.courierTotalShippingMinor)}</span>
                <span aria-hidden="true">−</span>
                <span>{formatNum(report.courierPickupFeesMinor)}</span>
                <span aria-hidden="true">=</span>
                <span>{formatEgp(report.courierNetSettlementMinor, "ar")}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Marketing Efficiency (CPA, ROAS) */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${loading ? "opacity-70" : ""}`}>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-500">تكلفة الطلب الإعلانية (CPA)</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1 tabular-nums">
              {report.cpaMinor !== null ? formatEgp(report.cpaMinor, "ar") : "—"}
            </p>
          </div>
          <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 text-slate-700 shrink-0">
            <Target className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-500">العائد على الإعلان (ROAS)</p>
            <p className="text-lg font-extrabold text-slate-900 mt-1 tabular-nums">
              {report.roas !== null ? `${report.roas.toFixed(2)}x` : "—"}
            </p>
          </div>
          <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-700 shrink-0">
            <Gauge className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>
      </div>

      {/* Channel Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
          توزيع الطلبات والمبيعات حسب المصدر
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {report.channels.map((ch) => (
            <div key={ch.source} className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70 space-y-1.5">
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${ORDER_SOURCE_COLORS[ch.source]}`}>
                {ORDER_SOURCE_LABELS_AR[ch.source]}
              </span>
              <p className="text-base font-extrabold text-slate-900 tabular-nums">
                {formatEgp(ch.deliveredRevenueMinor, "ar")}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {ch.ordersCount} طلب ({ch.deliveredOrdersCount} مُسلّم)
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Returned Orders Detail Table (shown on /admin/profit) */}
      {showReturnedOrdersTable && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              تفاصيل الطلبات المرتجعة
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 tabular-nums">
              {report.returnedOrders.length} طلب مرتجع
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-900 text-white text-xs">
                <tr>
                  <th className="py-3 px-4 text-start font-bold">رقم البوليصة / الطلب</th>
                  <th className="py-3 px-4 text-start font-bold">التاريخ</th>
                  <th className="py-3 px-4 text-start font-bold">المستلم والمحافظة</th>
                  <th className="py-3 px-4 text-start font-bold">الحالة</th>
                  <th className="py-3 px-4 text-start font-bold">قيمة الطلب المرتجع (ج.م)</th>
                  <th className="py-3 px-4 text-start font-bold">خسارة الشحن (ج.م)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.returnedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500">
                      لا توجد طلبات مرتجعة ضمن الفترة الزمنية المختارة.
                    </td>
                  </tr>
                ) : (
                  report.returnedOrders.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/orders?open=${row.id}`}
                          className="font-extrabold text-[#B86B77] hover:underline tabular-nums inline-block"
                          dir="ltr"
                        >
                          #{row.waybillNumber || row.orderNumber}
                        </Link>
                        {row.waybillNumber && (
                          <p className="text-[11px] text-slate-500 tabular-nums" dir="ltr">
                            {row.orderNumber}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {formatDateDDMMYYYY(row.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{row.recipientName}</p>
                        <p className="text-xs text-slate-500">{row.governorateNameAr || "—"}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${SHIPMENT_STATUS_COLORS[row.shipmentStatus]}`}
                        >
                          {SHIPMENT_STATUS_LABELS_AR[row.shipmentStatus]}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-extrabold text-rose-700 tabular-nums">
                        {formatEgp(row.returnedValueMinor, "ar")}
                      </td>
                      <td
                        className={`py-3 px-4 font-bold tabular-nums ${
                          row.shippingLossMinor > 0 ? "text-rose-700" : "text-slate-500"
                        }`}
                      >
                        {formatEgp(row.shippingLossMinor, "ar")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {report.returnedOrders.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-sm">
                  <tr>
                    <td colSpan={4} className="py-3.5 px-4 font-extrabold text-slate-900">
                      <span>الإجمالي ({report.returnedOrders.length} طلب مرتجع)</span>
                      {report.pickupFeeLossMinor > 0 && (
                        <span className="block text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                          + {formatEgp(report.pickupFeeLossMinor, "ar")} رسوم سندات بيك اب → إجمالي خسارة الشحن: {formatEgp(report.returnShippingLossMinor, "ar")}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-rose-700 tabular-nums">
                      {formatEgp(report.returnedValueMinor, "ar")}
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-rose-700 tabular-nums">
                      {formatEgp(returnedOrdersShippingLossSum, "ar")}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* Per-Product Profit Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            ربحية كل منتج (مرتب من الأعلى صافي ربح)
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">{report.products.length} منتج</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-900 text-white text-xs">
              <tr>
                <th className="py-3 px-4 text-start font-bold">المنتج</th>
                <th className="py-3 px-4 text-start font-bold">الكمية المباعة</th>
                <th className="py-3 px-4 text-start font-bold">إجمالي البيع</th>
                <th className="py-3 px-4 text-start font-bold">إجمالي التكلفة</th>
                <th className="py-3 px-4 text-start font-bold">صافي الربح</th>
                <th className="py-3 px-4 text-start font-bold">نسبة الربح %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500">
                    {report.deliveredOrdersCount > 0
                      ? "الطلبات المسلّمة في هذه الفترة مستوردة من فواتير شركة الشحن بدون تفصيل أصناف منتجات"
                      : "لا توجد طلبات مُسلّمة ضمن الفترة الزمنية المختارة."}
                  </td>
                </tr>
              ) : (
                report.products.map((row) => {
                  const positive = row.netProfitMinor >= 0;
                  return (
                    <tr key={row.key} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{row.titleAr}</p>
                        <p className="text-xs text-slate-500">{row.titleEn}</p>
                      </td>
                      <td className="py-3 px-4 font-bold tabular-nums">{row.quantitySold} قطعة</td>
                      <td className="py-3 px-4 font-semibold tabular-nums">
                        {formatEgp(row.revenueMinor, "ar")}
                      </td>
                      <td className="py-3 px-4 text-slate-600 tabular-nums">
                        {formatEgp(row.cogsMinor, "ar")}
                      </td>
                      <td
                        className={`py-3 px-4 font-extrabold tabular-nums ${
                          positive ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {positive ? "+" : ""}
                        {formatEgp(row.netProfitMinor, "ar")}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            positive
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-rose-50 border-rose-200 text-rose-700"
                          }`}
                        >
                          {row.marginPct.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ad Spend Log Manager (shown on /admin/profit) */}
      {showAdSpendManager && (
        <AdSpendManagerClient
          initialAdSpends={initialAdSpends ?? []}
          onChanged={() => void fetchReport(range, customFrom, customTo)}
        />
      )}
    </section>
  );
}
