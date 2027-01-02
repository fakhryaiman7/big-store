import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

const patchSchema = z.object({
  merchantCode: z.string().trim().max(50).optional().nullable(),
  waybillNumber: z.string().trim().max(50).optional().nullable(),
  pickupReceiptNumber: z.string().trim().max(50).optional().nullable(),
  orderSource: z.enum(["WEBSITE", "MESSENGER", "FACEBOOK", "PHONE"]).optional(),
  shippingPayer: z.enum(["RECIPIENT", "SENDER"]).optional(),
  shipmentStatus: z
    .enum([
      "PENDING",
      "CONFIRMED",
      "SHIPPED",
      "DELIVERED",
      "PARTIAL_RETURN",
      "RETURNED",
      "RETURNED_TO_SENDER",
      "CANCELLED",
    ])
    .optional(),
  entryTotalMinor: z.number().int().min(0).optional(),
  collectedTotalMinor: z.number().int().min(0).optional(),
  shippingFeeMinor: z.number().int().min(0).optional(),
  adminNotes: z.string().max(500).optional().nullable(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات الشحنة غير صالحة" }, { status: 400 });
  }

  const order = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.update({
      where: { id },
      data: parsed.data,
      include: { items: true, paymentRecord: { select: { id: true, code: true } } },
    });

    // If order is linked to a PaymentRecord, keep its net amount in sync
    if (updated.paymentRecordId) {
      const linked = await tx.order.findMany({
        where: { paymentRecordId: updated.paymentRecordId },
        select: { collectedTotalMinor: true, shippingFeeMinor: true },
      });
      const newSum = linked.reduce((acc, o) => acc + (o.collectedTotalMinor - o.shippingFeeMinor), 0);
      await tx.paymentRecord.update({
        where: { id: updated.paymentRecordId },
        data: { amountMinor: newSum },
      });
    }

    return updated;
  });

  return NextResponse.json({ order });
}
