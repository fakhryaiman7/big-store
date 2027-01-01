import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

const couponSchema = z.object({
  code: z.string().trim().min(2).max(40).toUpperCase(),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.number().int().min(1),
  minOrderMinor: z.number().int().min(0).optional().nullable(),
  maxUses: z.number().int().min(1).optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ coupons });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = couponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات الكوبون غير صالحة" }, { status: 400 });
  }
  const d = parsed.data;
  try {
    const coupon = await prisma.coupon.create({
      data: {
        code: d.code,
        discountType: d.discountType,
        discountValue: d.discountValue,
        minOrderMinor: d.minOrderMinor || null,
        maxUses: d.maxUses || null,
        expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
        isActive: d.isActive,
      },
    });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "هذا الكود موجود بالفعل" }, { status: 409 });
  }
}
