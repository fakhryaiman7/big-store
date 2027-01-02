import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { RETURNED_PARCEL_WHERE } from "@/lib/returns";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const [pendingCount, unreceivedReturnsCount, recentPending] = await Promise.all([
    prisma.order.count({
      where: { shipmentStatus: "PENDING" },
    }),
    prisma.order.count({
      where: {
        ...RETURNED_PARCEL_WHERE,
        returnReceivedByMerchant: false,
      },
    }),
    prisma.order.findMany({
      where: { shipmentStatus: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        orderNumber: true,
        recipientName: true,
        governorateNameAr: true,
        entryTotalMinor: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json(
    { pendingCount, unreceivedReturnsCount, recentPending },
    { headers: { "Cache-Control": "no-store" } }
  );
}
