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
 * Computes the pure returned goods value (minor units, strictly excluding shipping)
 * for a single returned/partial-return order.
 *
 * For historical courier-imported orders without SKU line items (`hasLineItems = false`),
 * `entryTotalMinor` always includes the governorate's shipping fee even when the courier
 * recorded `shippingFeeMinor = 0` (e.g. cancelled before shipping). In that case we subtract
 * `governorateShippingFeeMinor` so the displayed value is pure goods without shipping.
 */
export function calcOrderReturnedValueMinor(order: {
  shipmentStatus: ShipmentStatus;
  subtotalMinor: number;
  discountMinor: number;
  entryTotalMinor: number;
  collectedTotalMinor: number;
  shippingFeeMinor: number;
  governorateShippingFeeMinor?: number | null;
  hasLineItems?: boolean;
}): number {
  const effectiveShipMinor =
    order.hasLineItems
      ? order.shippingFeeMinor
      : order.shippingFeeMinor > 0
        ? order.shippingFeeMinor
        : Math.max(0, order.governorateShippingFeeMinor ?? 0);

  const entryGoodsMinor = Math.max(0, order.entryTotalMinor - effectiveShipMinor);
  const collectedGoodsMinor =
    order.collectedTotalMinor > 0
      ? Math.max(0, order.collectedTotalMinor - effectiveShipMinor)
      : 0;
  const subtotalNetMinor = Math.max(0, order.subtotalMinor - order.discountMinor);

  if (order.hasLineItems) {
    if (order.shipmentStatus === "PARTIAL_RETURN") {
      const grossOrderMinor = Math.max(entryGoodsMinor, subtotalNetMinor);
      const netOrderMinor = Math.min(grossOrderMinor, collectedGoodsMinor);
      return Math.max(0, grossOrderMinor - netOrderMinor);
    }

    if (order.shipmentStatus === "RETURNED" || order.shipmentStatus === "RETURNED_TO_SENDER") {
      if (collectedGoodsMinor > 0) {
        const grossOrderMinor = Math.max(entryGoodsMinor, subtotalNetMinor);
        const netOrderMinor = Math.min(grossOrderMinor, collectedGoodsMinor);
        return Math.max(0, grossOrderMinor - netOrderMinor);
      }
      return subtotalNetMinor > 0 ? subtotalNetMinor : entryGoodsMinor;
    }

    return 0;
  }

  if (
    order.shipmentStatus === "PARTIAL_RETURN" ||
    order.shipmentStatus === "RETURNED" ||
    order.shipmentStatus === "RETURNED_TO_SENDER"
  ) {
    if (collectedGoodsMinor > 0) {
      return Math.max(0, entryGoodsMinor - Math.min(entryGoodsMinor, collectedGoodsMinor));
    }
    return entryGoodsMinor;
  }

  return 0;
}
