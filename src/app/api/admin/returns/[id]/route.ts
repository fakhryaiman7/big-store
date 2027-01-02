import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { isReturnedStatus } from "@/lib/returns";

const patchSchema = z.object({
  received: z.boolean().optional(),
  note: z.string().trim().max(300).optional().nullable(),
  restockItems: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  const { received, note, restockItems } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        select: {
          id: true,
          shipmentStatus: true,
          returnReceivedByMerchant: true,
          returnReceivedAt: true,
          returnReceiptNote: true,
          returnRestockedAt: true,
          items: {
            select: {
              variantId: true,
              quantity: true,
            },
          },
        },
      });

      if (!existing) {
        return { kind: "not_found" as const };
      }

      if (!isReturnedStatus(existing.shipmentStatus)) {
        return { kind: "invalid_status" as const };
      }

      let restockedNow = false;
      const now = new Date();
      const data: {
        returnReceivedByMerchant?: boolean;
        returnReceivedAt?: Date | null;
        returnReceiptNote?: string | null;
        returnRestockedAt?: Date;
      } = {};

      if (received === true) {
        data.returnReceivedByMerchant = true;
        data.returnReceivedAt = existing.returnReceivedAt ?? now;

        if (restockItems === true && existing.returnRestockedAt === null) {
          const restockable = existing.items.filter(
            (item): item is { variantId: string; quantity: number } =>
              Boolean(item.variantId) && item.quantity > 0
          );
          if (restockable.length > 0) {
            for (const item of restockable) {
              await tx.productVariant.update({
                where: { id: item.variantId },
                data: { stock: { increment: item.quantity } },
              });
            }
            data.returnRestockedAt = now;
            restockedNow = true;
          }
        }
      } else if (received === false) {
        data.returnReceivedByMerchant = false;
        data.returnReceivedAt = null;
      }

      if (note !== undefined) {
        data.returnReceiptNote = note ? note : null;
      }

      const updated = await tx.order.update({
        where: { id },
        data,
        select: {
          id: true,
          returnReceivedByMerchant: true,
          returnReceivedAt: true,
          returnReceiptNote: true,
          returnRestockedAt: true,
        },
      });

      return { kind: "ok" as const, order: updated, restockedNow };
    });

    if (result.kind === "not_found") {
      return NextResponse.json({ error: "الطلب غير موجود" }, { status: 404 });
    }
    if (result.kind === "invalid_status") {
      return NextResponse.json(
        { error: "هذا الطلب ليس ضمن المرتجعات" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      order: {
        ...result.order,
        returnReceivedAt: result.order.returnReceivedAt?.toISOString() ?? null,
        returnRestockedAt: result.order.returnRestockedAt?.toISOString() ?? null,
      },
      restockedNow: result.restockedNow,
    });
  } catch (err) {
    console.error("Update return receipt error:", err);
    return NextResponse.json({ error: "تعذر تحديث حالة الاستلام" }, { status: 500 });
  }
}
