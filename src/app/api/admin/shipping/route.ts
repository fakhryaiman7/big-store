import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";

const createSchema = z.object({
  code: z.string().trim().min(2).max(16).toUpperCase(),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().optional().default(""),
  shippingFeeMinor: z.number().int().min(0),
  estimatedDaysAr: z.string().trim().min(1).max(60),
  estimatedDaysEn: z.string().trim().optional().default(""),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;
  const governorates = await prisma.shippingGovernorate.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }],
  });
  return NextResponse.json({ governorates });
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
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "بيانات المنطقة غير مكتملة" }, { status: 400 });
  const count = await prisma.shippingGovernorate.count();
  try {
    const gov = await prisma.shippingGovernorate.create({
      data: {
        code: parsed.data.code,
        nameAr: parsed.data.nameAr,
        nameEn: parsed.data.nameEn || parsed.data.nameAr,
        shippingFeeMinor: parsed.data.shippingFeeMinor,
        estimatedDaysAr: parsed.data.estimatedDaysAr,
        estimatedDaysEn: parsed.data.estimatedDaysEn || parsed.data.estimatedDaysAr,
        isActive: parsed.data.isActive,
        sortOrder: count + 1,
      },
    });
    revalidateStorefront();
    return NextResponse.json({ governorate: gov }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "كود المنطقة موجود بالفعل" }, { status: 409 });
  }
}
