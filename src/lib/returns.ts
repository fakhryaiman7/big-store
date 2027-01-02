import type { Prisma, ShipmentStatus } from "@prisma/client";

export const RETURNED_STATUSES: ShipmentStatus[] = [
  "RETURNED",
  "RETURNED_TO_SENDER",
  "PARTIAL_RETURN",
];

/**
 * Matches all actual returned/partial-return parcels while excluding
 * courier pickup-fee adjustment rows (no waybill, has pickupReceiptNumber, entry=0).
 */
export const RETURNED_PARCEL_WHERE: Prisma.OrderWhereInput = {
  shipmentStatus: { in: RETURNED_STATUSES },
  NOT: {
    AND: [
      { waybillNumber: null },
      { pickupReceiptNumber: { not: null } },
      { entryTotalMinor: 0 },
    ],
  },
};

export function isReturnedStatus(status: ShipmentStatus): boolean {
  return RETURNED_STATUSES.includes(status);
}

/**
 * Computes the returned goods value (minor units) for a single returned/partial-return
 * order using the exact same formula as src/lib/profit.ts so totals reconcile 1:1.
 */
export function calcOrderReturnedValueMinor(order: {
  shipmentStatus: ShipmentStatus;
  subtotalMinor: number;
  discountMinor: number;
  entryTotalMinor: number;
  collectedTotalMinor: number;
  shippingFeeMinor: number;
}): number {
  const entryNetMinor = Math.max(0, order.entryTotalMinor - order.shippingFeeMinor);
  const collectedNetMinor = Math.max(0, order.collectedTotalMinor - order.shippingFeeMinor);
  const subtotalNetMinor = Math.max(0, order.subtotalMinor - order.discountMinor);

  if (order.shipmentStatus === "PARTIAL_RETURN") {
    const grossOrderMinor = Math.max(entryNetMinor, subtotalNetMinor);
    const netOrderMinor = Math.min(grossOrderMinor, collectedNetMinor);
    return Math.max(0, grossOrderMinor - netOrderMinor);
  }

  if (order.shipmentStatus === "RETURNED" || order.shipmentStatus === "RETURNED_TO_SENDER") {
    if (collectedNetMinor > 0) {
      const grossOrderMinor = Math.max(entryNetMinor, subtotalNetMinor);
      const netOrderMinor = Math.min(grossOrderMinor, collectedNetMinor);
      return Math.max(0, grossOrderMinor - netOrderMinor);
    }
    return subtotalNetMinor > 0 ? subtotalNetMinor : entryNetMinor;
  }

  return 0;
}
