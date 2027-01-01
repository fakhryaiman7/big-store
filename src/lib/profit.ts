import { prisma } from "./prisma";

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

export interface ProfitReport {
  range: ProfitDateRange;
  from: string | null;
  to: string | null;
  deliveredOrdersCount: number;
  returnedOrdersCount: number;
  deliveredRevenueMinor: number;
  cogsMinor: number;
  returnShippingLossMinor: number;
  netProfitMinor: number;
  netMarginPct: number;
  products: ProductProfitRow[];
}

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

  const orders = await prisma.order.findMany({
    where: {
      ...createdAtFilter,
      shipmentStatus: { in: ["DELIVERED", "RETURNED", "RETURNED_TO_SENDER"] },
    },
    select: {
      id: true,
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
  });

  let deliveredOrdersCount = 0;
  let returnedOrdersCount = 0;
  let deliveredRevenueMinor = 0;
  let cogsMinor = 0;
  let returnShippingLossMinor = 0;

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
    if (o.shipmentStatus === "DELIVERED") {
      deliveredOrdersCount += 1;
      const orderRevenue = Math.max(0, o.subtotalMinor - o.discountMinor);
      deliveredRevenueMinor += orderRevenue;

      const sumLineTotals = o.items.reduce((acc, it) => acc + it.lineTotalMinor, 0);
      let allocatedRemaining = orderRevenue;

      for (let i = 0; i < o.items.length; i++) {
        const it = o.items[i];
        const itemCogs = it.unitCostMinor * it.quantity;
        cogsMinor += itemCogs;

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
    } else if (
      (o.shipmentStatus === "RETURNED" || o.shipmentStatus === "RETURNED_TO_SENDER") &&
      o.collectedTotalMinor === 0
    ) {
      returnedOrdersCount += 1;
      returnShippingLossMinor += o.shippingFeeMinor;
    }
  }

  const netProfitMinor = deliveredRevenueMinor - cogsMinor - returnShippingLossMinor;
  const netMarginPct =
    deliveredRevenueMinor > 0
      ? Number(((netProfitMinor / deliveredRevenueMinor) * 100).toFixed(1))
      : 0;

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
    deliveredOrdersCount,
    returnedOrdersCount,
    deliveredRevenueMinor,
    cogsMinor,
    returnShippingLossMinor,
    netProfitMinor,
    netMarginPct,
    products,
  };
}
