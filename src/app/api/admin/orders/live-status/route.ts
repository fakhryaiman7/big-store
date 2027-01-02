import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const [pendingCount, recentPending] = await Promise.all([
    prisma.order.count({
      where: { shipmentStatus: "PENDING" },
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
    { pendingCount, recentPending },
    { headers: { "Cache-Control": "no-store" } }
  );
}
