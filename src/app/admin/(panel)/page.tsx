import Link from "next/link";
import { TrendingUp, ShoppingCart, Truck, AlertTriangle, Users, ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  formatDateDDMMYYYY,
  formatEgp,
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS_AR,
} from "@/lib/format";
import LowStockList, { MiniRevenueChart } from "@/components/admin/OverviewWidgets";
import ProfitAnalyticsClient from "@/components/admin/ProfitAnalyticsClient";
import { getProfitReport } from "@/lib/profit";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [orders, customersCount, lowStockVariants, profitReport] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        recipientName: true,
        governorateNameAr: true,
        shipmentStatus: true,
        entryTotalMinor: true,
        collectedTotalMinor: true,
        createdAt: true,
      },
    }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.productVariant.findMany({
      where: { stock: { lte: 5 } },
      include: {
        product: {
          select: {
            titleAr: true,
            images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          },
        },
      },
      orderBy: { stock: "asc" },
      take: 10,
    }),
    getProfitReport({ range: "all" }),
  ]);

  const totalSalesMinor = orders
    .filter((o) => o.shipmentStatus !== "CANCELLED" && o.shipmentStatus !== "RETURNED" && o.shipmentStatus !== "RETURNED_TO_SENDER")
    .reduce((acc, o) => acc + o.collectedTotalMinor, 0);
  const newOrdersCount = orders.filter((o) => o.shipmentStatus === "PENDING").length;
  const shippedOrdersCount = orders.filter((o) => o.shipmentStatus === "SHIPPED" || o.shipmentStatus === "CONFIRMED").length;

  // 7-day chart buckets based on most recent 7 dates present (or today backwards)
  const dayMap = new Map<string, { label: string; revenueMinor: number; count: number }>();
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - i);
    const key = dt.toISOString().slice(0, 10);
    const label = `${dt.getDate()}/${dt.getMonth() + 1}`;
    dayMap.set(key, { label, revenueMinor: 0, count: 0 });
  }
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const b = dayMap.get(key);
    if (b) {
      b.revenueMinor += o.entryTotalMinor;
      b.count += 1;
    }
  }
  const chartData = Array.from(dayMap.values());

  const kpis = [
    { label: "إجمالي المبيعات", value: formatEgp(totalSalesMinor, "ar"), icon: TrendingUp, tone: "text-emerald-700 bg-emerald-50" },
    { label: "إجمالي الطلبات", value: `${orders.length} (${newOrdersCount} جديد)`, icon: ShoppingCart, tone: "text-blue-700 bg-blue-50" },
    { label: "طلبات قيد التجهيز/الشحن", value: String(shippedOrdersCount), icon: Truck, tone: "text-slate-700 bg-slate-100" },
    { label: "تنبيهات نفاذ المخزون", value: String(lowStockVariants.length), icon: AlertTriangle, tone: "text-rose-700 bg-rose-50" },
    { label: "إجمالي العملاء", value: String(customersCount), icon: Users, tone: "text-amber-700 bg-amber-50" },
  ];

  return (
    <div className="space-y-6">
      {/* 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{k.label}</span>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${k.tone}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-xl font-extrabold text-slate-900 tabular-nums">{k.value}</p>
            </div>
          );
        })}
      </div>

      {/* Real Net Profit Analytics (Admin-Only) */}
      <ProfitAnalyticsClient initialReport={profitReport} showFullPageLink />

      {/* Chart + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-base font-extrabold text-slate-900">الطلبات والمبيعات (آخر 7 أيام)</h2>
            <span className="text-xs text-slate-500">الأرقام أعلى الأعمدة = عدد الطلبات</span>
          </div>
          <MiniRevenueChart data={chartData} />
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-base font-extrabold text-slate-900">تنبيهات المخزون المنخفض (≤ 5)</h2>
            <Link href="/admin/products" className="text-xs font-bold text-[#B86B77] hover:underline">
              كل المنتجات
            </Link>
          </div>
          <LowStockList initialItems={lowStockVariants} />
        </div>
      </div>

      {/* Latest 5 Orders */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-extrabold text-slate-900">أحدث الطلبات</h2>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#B86B77] hover:underline"
          >
            <span>عرض كل الطلبات</span>
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-xs">
                <th className="py-2.5 px-3 text-start font-bold">رقم الطلب</th>
                <th className="py-2.5 px-3 text-start font-bold">العميل</th>
                <th className="py-2.5 px-3 text-start font-bold">المحافظة</th>
                <th className="py-2.5 px-3 text-start font-bold">التاريخ</th>
                <th className="py-2.5 px-3 text-start font-bold">الإجمالي</th>
                <th className="py-2.5 px-3 text-start font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.slice(0, 5).map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3 font-extrabold text-slate-900 tabular-nums">#{o.orderNumber}</td>
                  <td className="py-3 px-3 font-semibold">{o.recipientName}</td>
                  <td className="py-3 px-3 text-slate-600">{o.governorateNameAr}</td>
                  <td className="py-3 px-3 text-slate-500 tabular-nums">{formatDateDDMMYYYY(o.createdAt)}</td>
                  <td className="py-3 px-3 font-bold tabular-nums">{formatEgp(o.entryTotalMinor, "ar")}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${SHIPMENT_STATUS_COLORS[o.shipmentStatus]}`}>
                      {SHIPMENT_STATUS_LABELS_AR[o.shipmentStatus]}
                    </span>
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
