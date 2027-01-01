import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthApi } from "@/lib/auth";
import { PUBLIC_ORDER_ITEM_SELECT } from "@/lib/public-selects";

export async function GET() {
  const { session, error } = await requireAuthApi();
  if (error) return error;

  const orders = await prisma.order.findMany({
    where: { userId: session.userId },
    include: { items: { select: PUBLIC_ORDER_ITEM_SELECT } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ orders });
}
