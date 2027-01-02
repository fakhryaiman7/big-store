import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuthApi } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const createReviewSchema = z.object({
  productId: z.string().min(1, "المنتج غير محدد"),
  rating: z.number().int().min(1, "التقييم من 1 إلى 5").max(5, "التقييم من 1 إلى 5"),
  comment: z.string().trim().min(5, "اكتب تعليقك (5 أحرف على الأقل)").max(800),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId") || undefined;

  const reviews = await prisma.review.findMany({
    where: {
      isApproved: true,
      ...(productId ? { productId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      productId: true,
      customerName: true,
      rating: true,
      comment: true,
      screenshotUrl: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ reviews });
}

export async function POST(req: Request) {
  const { session, error } = await requireAuthApi();
  if (error) return error;

  const rl = await checkRateLimit(`review:${session.userId}`, 10, 300);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم إرسال عدة تقييمات متتالية. يرجى الانتظار قليلاً." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  const parsed = createReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات التقييم غير مكتملة" },
      { status: 400 }
    );
  }

  const { productId, rating, comment } = parsed.data;

  // Verify the customer actually has a DELIVERED order containing this product
  const deliveredOrder = await prisma.order.findFirst({
    where: {
      userId: session.userId,
      shipmentStatus: "DELIVERED",
      items: { some: { productId } },
    },
    select: { id: true },
  });
  if (!deliveredOrder) {
    return NextResponse.json(
      { error: "يمكن إضافة التقييم فقط بعد استلام طلب يحتوي على هذا المنتج." },
      { status: 403 }
    );
  }

  const duplicate = await prisma.review.findFirst({
    where: { userId: session.userId, productId },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json(
      { error: "لقد قمت بإرسال تقييم لهذا المنتج من قبل." },
      { status: 409 }
    );
  }

  const review = await prisma.review.create({
    data: {
      productId,
      userId: session.userId,
      customerName: session.name,
      rating,
      comment,
      isApproved: false,
    },
    select: {
      id: true,
      rating: true,
      comment: true,
      isApproved: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ review }, { status: 201 });
}
