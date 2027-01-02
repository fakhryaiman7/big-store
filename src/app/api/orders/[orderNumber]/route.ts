import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthApi } from "@/lib/auth";
import { PUBLIC_ORDER_SELECT } from "@/lib/public-selects";

export async function GET(_req: Request, { params }: { params: Promise<{ orderNumber: string }> }) {
  const { session, error } = await requireAuthApi();
  if (error) return error;
  const { orderNumber } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: {
      ...PUBLIC_ORDER_SELECT,
      governorate: {
        select: { id: true, nameAr: true, nameEn: true, shippingFeeMinor: true },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
  }
  if (order.userId !== session.userId && session.role !== "ADMIN") {
    return NextResponse.json({ error: "غير مصرح بالوصول لهذا الطلب" }, { status: 403 });
  }

  return NextResponse.json({ order });
}
