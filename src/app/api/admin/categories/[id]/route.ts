import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";

const patchSchema = z.object({
  nameAr: z.string().trim().min(2).optional(),
  nameEn: z.string().trim().optional(),
  imageUrl: z.string().optional().nullable(),
  sortOrder: z.number().int().optional(),
  isVisible: z.boolean().optional(),
  isComingSoon: z.boolean().optional(),
  comingSoonBadgeAr: z.string().optional(),
  comingSoonBadgeEn: z.string().optional(),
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
    return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });
  }

  const category = await prisma.category.update({
    where: { id },
    data: parsed.data,
  });
  revalidateStorefront();
  return NextResponse.json({ category });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  const prodCount = await prisma.product.count({ where: { categoryId: id } });
  if (prodCount > 0) {
    return NextResponse.json(
      { error: "لا يمكن حذف قسم يحتوي على منتجات — انقل المنتجات أولاً" },
      { status: 409 }
    );
  }
  await prisma.category.delete({ where: { id } });
  revalidateStorefront();
  return NextResponse.json({ ok: true });
}
