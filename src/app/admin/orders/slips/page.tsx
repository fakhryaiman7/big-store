import type { OrderSource, Prisma, ShipmentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminRedirect } from "@/lib/auth";
import { getSiteSettings } from "@/lib/cms";
import { ALL_ORDER_SOURCES, ALL_SHIPMENT_STATUSES } from "@/lib/format";
import type { ParcelSlipOrder } from "@/components/admin/ShippingParcelSlip";
import ShippingSlipsPrintView from "@/components/admin/ShippingSlipsPrintView";

export const dynamic = "force-dynamic";

export default async function BulkOrderSlipsPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string; status?: string; source?: string; q?: string }>;
}) {
  await requireAdminRedirect();
  const sp = await searchParams;

  const where: Prisma.OrderWhereInput = {};

  const parsedIds = (sp.ids ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);

  if (parsedIds.length > 0) {
    where.id = { in: parsedIds };
  } else {
    const validStatus =
      sp.status && ALL_SHIPMENT_STATUSES.includes(sp.status as ShipmentStatus)
        ? (sp.status as ShipmentStatus)
        : null;
    const validSource =
      sp.source && ALL_ORDER_SOURCES.includes(sp.source as OrderSource)
        ? (sp.source as OrderSource)
        : null;
    const q = (sp.q ?? "").trim();

    if (validStatus || validSource || q) {
      if (validStatus) where.shipmentStatus = validStatus;
      if (validSource) where.orderSource = validSource;
      if (q) {
        where.OR = [
          { orderNumber: { contains: q, mode: "insensitive" } },
          { waybillNumber: { contains: q, mode: "insensitive" } },
          { recipientName: { contains: q, mode: "insensitive" } },
          { recipientPhone: { contains: q } },
        ];
      }
    } else {
      where.shipmentStatus = "CONFIRMED";
    }
  }

  const [orders, settings] = await Promise.all([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        orderNumber: true,
        waybillNumber: true,
        recipientName: true,
        recipientPhone: true,
        recipientPhoneAlt: true,
        governorateNameAr: true,
        areaCity: true,
        addressLine: true,
        shippingPayer: true,
        subtotalMinor: true,
        discountMinor: true,
        shippingFeeMinor: true,
        entryTotalMinor: true,
        items: {
          select: {
            id: true,
            titleAr: true,
            size: true,
            colorNameAr: true,
            quantity: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    getSiteSettings(),
  ]);

  const slipOrders: ParcelSlipOrder[] = orders;

  return (
    <ShippingSlipsPrintView
      orders={slipOrders}
      senderPhone={settings.invoice.senderPhone}
      docTitle={`بوالص الشحن (${slipOrders.length})`}
      isBulk
    />
  );
}
