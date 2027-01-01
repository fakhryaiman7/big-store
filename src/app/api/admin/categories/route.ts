import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";
import { safeSlugify } from "@/lib/format";

const catSchema = z.object({
  nameAr: z.string().trim().min(2),
  nameEn: z.string().trim().optional().default(""),
  slug: z.string().trim().optional(),
  imageUrl: z.string().optional().nullable(),
  sortOrder: z.number().int().optional().default(0),
  isVisible: z.boolean().optional().default(true),
  isComingSoon: z.boolean().optional().default(false),
  comingSoonBadgeAr: z.string().optional().default("قريباً"),
  comingSoonBadgeEn: z.string().optional().default("Coming Soon"),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ categories });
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
  const parsed = catSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات القسم غير مكتملة" }, { status: 400 });
  }
  const d = parsed.data;
  const slug = safeSlugify(d.slug || d.nameEn || d.nameAr) || `cat-${Date.now()}`;
  const category = await prisma.category.create({
    data: {
      slug,
      nameAr: d.nameAr,
      nameEn: d.nameEn || d.nameAr,
      imageUrl: d.imageUrl || null,
      sortOrder: d.sortOrder,
      isVisible: d.isVisible,
      isComingSoon: d.isComingSoon,
      comingSoonBadgeAr: d.comingSoonBadgeAr,
      comingSoonBadgeEn: d.comingSoonBadgeEn,
    },
  });
  revalidateStorefront();
  return NextResponse.json({ category }, { status: 201 });
}
