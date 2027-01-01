import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { calculateCouponDiscount } from "@/lib/pricing";

const schema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotalMinor: z.number().int().min(0),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "أدخل كود خصم صحيح" }, { status: 400 });
  }

  const normalized = parsed.data.code.toUpperCase();
  const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });
  const result = calculateCouponDiscount(parsed.data.subtotalMinor, coupon);

  if (!result.valid || !coupon) {
    return NextResponse.json(
      { valid: false, error: result.reasonAr || "كود غير صالح", errorEn: result.reasonEn || "Invalid coupon" },
      { status: 400 }
    );
  }

  const session = await getCurrentSession();
  if (session) {
    const priorUse = await prisma.order.findFirst({
      where: {
        userId: session.userId,
        couponCode: coupon.code,
        shipmentStatus: { not: "CANCELLED" },
      },
      select: { id: true },
    });
    if (priorUse) {
      return NextResponse.json(
        {
          valid: false,
          error: "لقد استخدمت كود الخصم هذا من قبل",
          errorEn: "You have already used this coupon code",
        },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({
    valid: true,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountMinor: result.discountMinor,
  });
}
