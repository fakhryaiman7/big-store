import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const orders = await prisma.order.findMany({
    where: { paymentRecordId: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      waybillNumber: true,
      recipientName: true,
      recipientPhone: true,
      governorateNameAr: true,
      areaCity: true,
      shipmentStatus: true,
      entryTotalMinor: true,
      collectedTotalMinor: true,
      shippingFeeMinor: true,
      adminNotes: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ orders });
}
