import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { RETURNED_STATUSES } from "@/lib/returns";

const bulkSchema = z.object({
  orderIds: z.array(z.string().min(1)).min(1).max(200),
  received: z.boolean(),
});

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  const { orderIds, received } = parsed.data;
  const now = new Date();

  try {
    const result = await prisma.order.updateMany({
      where: {
        id: { in: orderIds },
        shipmentStatus: { in: RETURNED_STATUSES },
      },
      data: {
        returnReceivedByMerchant: received,
        returnReceivedAt: received ? now : null,
      },
    });

    return NextResponse.json({
      ok: true,
      count: result.count,
      returnReceivedAt: received ? now.toISOString() : null,
    });
  } catch (err) {
    console.error("Bulk return receive error:", err);
    return NextResponse.json({ error: "تعذر تحديث الطلبات المحددة" }, { status: 500 });
  }
}
