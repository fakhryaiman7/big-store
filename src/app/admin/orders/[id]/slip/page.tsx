import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminRedirect } from "@/lib/auth";
import { getSiteSettings } from "@/lib/cms";
import type { ParcelSlipOrder } from "@/components/admin/ShippingParcelSlip";
import ShippingSlipsPrintView from "@/components/admin/ShippingSlipsPrintView";

export const dynamic = "force-dynamic";

export default async function SingleOrderSlipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminRedirect();
  const { id } = await params;

  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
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
    }),
    getSiteSettings(),
  ]);

  if (!order) notFound();

  const slipOrder: ParcelSlipOrder = order;

  return (
    <ShippingSlipsPrintView
      orders={[slipOrder]}
      senderPhone={settings.invoice.senderPhone}
      docTitle={`بوليصة شحن - ${order.orderNumber}`}
    />
  );
}
