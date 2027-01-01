import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import type { Prisma, ShipmentStatus } from "@prisma/client";

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const status = searchParams.get("status") as ShipmentStatus | null;
  const governorateId = searchParams.get("governorateId") || undefined;

  const where: Prisma.OrderWhereInput = {
    ...(status ? { shipmentStatus: status } : {}),
    ...(governorateId ? { governorateId } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { waybillNumber: { contains: q, mode: "insensitive" } },
            { recipientName: { contains: q, mode: "insensitive" } },
            { recipientPhone: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orders = await prisma.order.findMany({
    where,
    include: {
      items: true,
      paymentRecord: { select: { id: true, code: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 250,
  });

  return NextResponse.json({ orders });
}
