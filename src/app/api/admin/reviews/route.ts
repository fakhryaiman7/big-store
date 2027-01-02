import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";
import { sanitizeSafeHref } from "@/lib/format";

const adminCreateSchema = z.object({
  productId: z.string().trim().optional().nullable(),
  customerName: z.string().trim().min(2, "اسم العميل مطلوب").max(80),
  rating: z.number().int().min(1).max(5).default(5),
  comment: z.string().trim().min(1, "اكتب نص التقييم أو وصف الصورة").max(800),
  screenshotUrl: z.string().trim().optional().nullable(),
  isApproved: z.boolean().optional().default(true),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const reviews = await prisma.review.findMany({
    orderBy: [{ isApproved: "asc" }, { createdAt: "desc" }],
    include: {
      product: { select: { id: true, titleAr: true, slug: true } },
    },
    take: 200,
  });

  return NextResponse.json({ reviews });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  const parsed = adminCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات التقييم غير مكتملة" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const safeScreenshot = d.screenshotUrl ? sanitizeSafeHref(d.screenshotUrl, "") : null;

  const review = await prisma.review.create({
    data: {
      productId: d.productId || null,
      customerName: d.customerName,
      rating: d.rating,
      comment: d.comment,
      screenshotUrl: safeScreenshot || null,
      isApproved: d.isApproved,
    },
    include: {
      product: { select: { id: true, titleAr: true, slug: true } },
    },
  });

  revalidateStorefront();
  return NextResponse.json({ review }, { status: 201 });
}
