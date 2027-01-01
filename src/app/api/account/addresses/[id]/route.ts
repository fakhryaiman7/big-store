import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuthApi } from "@/lib/auth";

const patchSchema = z.object({
  label: z.string().trim().min(1).max(50).optional(),
  governorateId: z.string().min(1).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  street: z.string().trim().min(2).max(250).optional(),
  building: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(250).optional().nullable(),
  isDefault: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireAuthApi();
  if (error) return error;
  const { id } = await params;

  const existing = await prisma.address.findFirst({ where: { id, userId: session.userId } });
  if (!existing) {
    return NextResponse.json({ error: "العنوان غير موجود" }, { status: 404 });
  }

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

  if (parsed.data.governorateId) {
    const gov = await prisma.shippingGovernorate.findUnique({ where: { id: parsed.data.governorateId } });
    if (!gov) {
      return NextResponse.json({ error: "المحافظة غير موجودة" }, { status: 400 });
    }
  }

  const address = await prisma.$transaction(async (tx) => {
    if (parsed.data.isDefault) {
      await tx.address.updateMany({ where: { userId: session.userId }, data: { isDefault: false } });
    }
    return tx.address.update({
      where: { id },
      data: parsed.data,
      include: { governorate: true },
    });
  });

  return NextResponse.json({ address });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireAuthApi();
  if (error) return error;
  const { id } = await params;

  const existing = await prisma.address.findFirst({ where: { id, userId: session.userId } });
  if (!existing) {
    return NextResponse.json({ error: "العنوان غير موجود" }, { status: 404 });
  }
  await prisma.address.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
