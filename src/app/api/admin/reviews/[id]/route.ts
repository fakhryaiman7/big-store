import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";

const patchSchema = z.object({
  isApproved: z.boolean().optional(),
  comment: z.string().trim().min(1).max(800).optional(),
  rating: z.number().int().min(1).max(5).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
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

  try {
    const review = await prisma.review.update({
      where: { id },
      data: parsed.data,
      include: { product: { select: { id: true, titleAr: true, slug: true } } },
    });
    revalidateStorefront();
    return NextResponse.json({ review });
  } catch {
    return NextResponse.json({ error: "التقييم غير موجود" }, { status: 404 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  try {
    await prisma.review.delete({ where: { id } });
    revalidateStorefront();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "التقييم غير موجود" }, { status: 404 });
  }
}
