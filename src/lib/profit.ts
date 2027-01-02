import { prisma } from "./prisma";
import type { OrderSource } from "@prisma/client";

export type ProfitDateRange = "today" | "7d" | "month" | "all" | "custom";

export interface ProductProfitRow {
  key: string;
  productId: string | null;
  titleAr: string;
  titleEn: string;
  quantitySold: number;
  revenueMinor: number;
  cogsMinor: number;
  netProfitMinor: number;
  marginPct: number;
}

export interface ChannelBreakdownRow {
  source: OrderSource;
  ordersCount: number;
  deliveredOrdersCount: number;
  deliveredRevenueMinor: number;
  cogsMinor: number;
  netProfitMinor: number;
}

export interface ProfitReport {
  range: ProfitDateRange;
  from: string | null;
  to: string | null;
  totalOrdersCount: number;
  deliveredOrdersCount: number;
  returnedOrdersCount: number;
  deliveredRevenueMinor: number;
  cogsMinor: number;
  returnShippingLossMinor: number;
  operatingProfitBeforeAdsMinor: number;
  totalAdSpendMinor: number;
  cpaMinor: number | null;
  roas: number | null;
  finalNetProfitMinor: number;
  finalNetMarginPct: number;
  netProfitMinor: number;
  netMarginPct: number;
  channels: ChannelBreakdownRow[];
  products: ProductProfitRow[];
}

const CHANNEL_ORDER: OrderSource[] = ["WEBSITE", "MESSENGER", "FACEBOOK", "PHONE"];

export function normalizeProfitRange(value: string | null | undefined): ProfitDateRange {
  if (value === "today" || value === "7d" || value === "month" || value === "custom") {
    return value;
  }
  return "all";
}

function parseDateInput(value: string | null | undefined, endOfDay: boolean): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const suffix = endOfDay ? "T23:59:59.999" : "T00:00:00.000";
  const d = new Date(`${value}${suffix}`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function resolveDateBounds(
  range: ProfitDateRange,
  from?: string | null,
  to?: string | null
): { gte?: Date; lte?: Date; fromLabel: string | null; toLabel: string | null } {
  const now = new Date();
  if (range === "all") {
    return { fromLabel: null, toLabel: null };
  }
  if (range === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const label = formatDateInput(start);
    return { gte: start, lte: end, fromLabel: label, toLabel: label };
  }
  if (range === "7d") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { gte: start, lte: end, fromLabel: formatDateInput(start), toLabel: formatDateInput(end) };
  }
  if (range === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { gte: start, lte: end, fromLabel: formatDateInput(start), toLabel: formatDateInput(end) };
  }
  const gte = parseDateInput(from, false);
  const lte = parseDateInput(to, true);
  return {
    ...(gte ? { gte } : {}),
    ...(lte ? { lte } : {}),
    fromLabel: gte ? formatDateInput(gte) : null,
    toLabel: lte ? formatDateInput(lte) : null,
  };
}

export async function getProfitReport({
  range,
  from,
  to,
}: {
  range: ProfitDateRange;
  from?: string | null;
  to?: string | null;
}): Promise<ProfitReport> {
  const bounds = resolveDateBounds(range, from, to);
  const createdAtFilter =
    bounds.gte || bounds.lte
      ? {
          createdAt: {
            ...(bounds.gte ? { gte: bounds.gte } : {}),
            ...(bounds.lte ? { lte: bounds.lte } : {}),
          },
        }
      : {};
  const spendDateFilter =
    bounds.gte || bounds.lte
      ? {
          spendDate: {
            ...(bounds.gte ? { gte: bounds.gte } : {}),
            ...(bounds.lte ? { lte: bounds.lte } : {}),
          },
        }
      : {};

  const [orders, adSpends] = await Promise.all([
    prisma.order.findMany({
      where: {
        ...createdAtFilter,
        shipmentStatus: { not: "CANCELLED" },
      },
      select: {
        id: true,
        orderSource: true,
        shipmentStatus: true,
        subtotalMinor: true,
        discountMinor: true,
        shippingFeeMinor: true,
        collectedTotalMinor: true,
        createdAt: true,
        items: {
          select: {
            productId: true,
            titleAr: true,
            titleEn: true,
            quantity: true,
            lineTotalMinor: true,
            unitCostMinor: true,
          },
        },
      },
    }),
    prisma.adSpend.findMany({
      where: spendDateFilter,
      select: { amountMinor: true },
    }),
  ]);

  const totalOrdersCount = orders.length;
  let deliveredOrdersCount = 0;
  let returnedOrdersCount = 0;
  let deliveredRevenueMinor = 0;
  let cogsMinor = 0;
  let returnShippingLossMinor = 0;

  const channelMap = new Map<OrderSource, ChannelBreakdownRow>();
  for (const src of CHANNEL_ORDER) {
    channelMap.set(src, {
      source: src,
      ordersCount: 0,
      deliveredOrdersCount: 0,
      deliveredRevenueMinor: 0,
      cogsMinor: 0,
      netProfitMinor: 0,
    });
  }

  const productMap = new Map<
    string,
    {
      key: string;
      productId: string | null;
      titleAr: string;
      titleEn: string;
      quantitySold: number;
      revenueMinor: number;
      cogsMinor: number;
    }
  >();

  for (const o of orders) {
    const ch = channelMap.get(o.orderSource) ?? channelMap.get("WEBSITE")!;
    ch.ordersCount += 1;

    if (o.shipmentStatus === "DELIVERED") {
      deliveredOrdersCount += 1;
      ch.deliveredOrdersCount += 1;

      const orderRevenue = Math.max(0, o.subtotalMinor - o.discountMinor);
      deliveredRevenueMinor += orderRevenue;
      ch.deliveredRevenueMinor += orderRevenue;

      const sumLineTotals = o.items.reduce((acc, it) => acc + it.lineTotalMinor, 0);
      let allocatedRemaining = orderRevenue;
      let orderCogs = 0;

      for (let i = 0; i < o.items.length; i++) {
        const it = o.items[i];
        const itemCogs = it.unitCostMinor * it.quantity;
        cogsMinor += itemCogs;
        orderCogs += itemCogs;

        let itemRevenue = it.lineTotalMinor;
        if (i === o.items.length - 1) {
          itemRevenue = allocatedRemaining;
        } else if (sumLineTotals > 0) {
          itemRevenue = Math.round((orderRevenue * it.lineTotalMinor) / sumLineTotals);
          allocatedRemaining -= itemRevenue;
        } else {
          itemRevenue = 0;
        }

        const key = it.productId ?? it.titleAr;
        const existing = productMap.get(key);
        if (existing) {
          existing.quantitySold += it.quantity;
          existing.revenueMinor += itemRevenue;
          existing.cogsMinor += itemCogs;
        } else {
          productMap.set(key, {
            key,
            productId: it.productId,
            titleAr: it.titleAr,
            titleEn: it.titleEn,
            quantitySold: it.quantity,
            revenueMinor: itemRevenue,
            cogsMinor: itemCogs,
          });
        }
      }

      ch.cogsMinor += orderCogs;
      ch.netProfitMinor += orderRevenue - orderCogs;
    } else if (
      (o.shipmentStatus === "RETURNED" || o.shipmentStatus === "RETURNED_TO_SENDER") &&
      o.collectedTotalMinor === 0
    ) {
      returnedOrdersCount += 1;
      returnShippingLossMinor += o.shippingFeeMinor;
      ch.netProfitMinor -= o.shippingFeeMinor;
    }
  }

  const totalAdSpendMinor = adSpends.reduce((acc, s) => acc + s.amountMinor, 0);
  const operatingProfitBeforeAdsMinor =
    deliveredRevenueMinor - cogsMinor - returnShippingLossMinor;
  const finalNetProfitMinor = operatingProfitBeforeAdsMinor - totalAdSpendMinor;
  const finalNetMarginPct =
    deliveredRevenueMinor > 0
      ? Number(((finalNetProfitMinor / deliveredRevenueMinor) * 100).toFixed(1))
      : 0;

  const cpaMinor =
    totalOrdersCount > 0 && totalAdSpendMinor > 0
      ? Math.round(totalAdSpendMinor / totalOrdersCount)
      : null;
  const roas =
    totalAdSpendMinor > 0
      ? Number((deliveredRevenueMinor / totalAdSpendMinor).toFixed(2))
      : null;

  const products: ProductProfitRow[] = Array.from(productMap.values())
    .map((p) => {
      const rowNet = p.revenueMinor - p.cogsMinor;
      return {
        ...p,
        netProfitMinor: rowNet,
        marginPct: p.revenueMinor > 0 ? Number(((rowNet / p.revenueMinor) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.netProfitMinor - a.netProfitMinor);

  return {
    range,
    from: bounds.fromLabel,
    to: bounds.toLabel,
    totalOrdersCount,
    deliveredOrdersCount,
    returnedOrdersCount,
    deliveredRevenueMinor,
    cogsMinor,
    returnShippingLossMinor,
    operatingProfitBeforeAdsMinor,
    totalAdSpendMinor,
    cpaMinor,
    roas,
    finalNetProfitMinor,
    finalNetMarginPct,
    netProfitMinor: finalNetProfitMinor,
    netMarginPct: finalNetMarginPct,
    channels: CHANNEL_ORDER.map((s) => channelMap.get(s)!),
    products,
  };
}
