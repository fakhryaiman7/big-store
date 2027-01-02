import { prisma } from "@/lib/prisma";
import { calcOrderReturnedValueMinor, RETURNED_PARCEL_WHERE } from "@/lib/returns";
import ReturnsTrackerClient, {
  type ReturnOrderRow,
} from "@/components/admin/ReturnsTrackerClient";

export const dynamic = "force-dynamic";

export default async function AdminReturnsPage() {
  const orders = await prisma.order.findMany({
    where: RETURNED_PARCEL_WHERE,
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      orderNumber: true,
      waybillNumber: true,
      recipientName: true,
      recipientPhone: true,
      governorateNameAr: true,
      shipmentStatus: true,
      subtotalMinor: true,
      discountMinor: true,
      entryTotalMinor: true,
      collectedTotalMinor: true,
      shippingFeeMinor: true,
      adminNotes: true,
      returnReceivedByMerchant: true,
      returnReceivedAt: true,
      returnReceiptNote: true,
      returnRestockedAt: true,
      createdAt: true,
      paymentRecord: {
        select: {
          id: true,
          code: true,
        },
      },
      governorate: {
        select: {
          shippingFeeMinor: true,
        },
      },
      items: {
        select: {
          id: true,
          variantId: true,
          quantity: true,
        },
      },
    },
  });

  const rows: ReturnOrderRow[] = orders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    waybillNumber: o.waybillNumber,
    recipientName: o.recipientName,
    recipientPhone: o.recipientPhone,
    governorateNameAr: o.governorateNameAr,
    shipmentStatus: o.shipmentStatus,
    returnedValueMinor: calcOrderReturnedValueMinor({
      ...o,
      governorateShippingFeeMinor: o.governorate?.shippingFeeMinor ?? 0,
      hasLineItems: o.items.length > 0,
    }),
    shippingFeeMinor: o.shippingFeeMinor,
    collectedTotalMinor: o.collectedTotalMinor,
    adminNotes: o.adminNotes,
    returnReceivedByMerchant: o.returnReceivedByMerchant,
    returnReceivedAt: o.returnReceivedAt ? o.returnReceivedAt.toISOString() : null,
    returnReceiptNote: o.returnReceiptNote,
    returnRestockedAt: o.returnRestockedAt ? o.returnRestockedAt.toISOString() : null,
    createdAt: o.createdAt.toISOString(),
    paymentRecord: o.paymentRecord,
    hasRestockableItems: o.items.some((it) => Boolean(it.variantId) && it.quantity > 0),
  }));

  return <ReturnsTrackerClient initialOrders={rows} />;
}
