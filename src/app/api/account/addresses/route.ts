import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuthApi } from "@/lib/auth";

const addressSchema = z.object({
  label: z.string().trim().min(1).max(50),
  governorateId: z.string().min(1),
  city: z.string().trim().min(1).max(100),
  street: z.string().trim().min(2).max(250),
  building: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(250).optional().nullable(),
  isDefault: z.boolean().optional(),
});

export async function GET() {
  const { session, error } = await requireAuthApi();
  if (error) return error;

  const addresses = await prisma.address.findMany({
    where: { userId: session.userId },
    include: { governorate: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ addresses });
}

export async function POST(req: Request) {
  const { session, error } = await requireAuthApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات العنوان غير مكتملة" }, { status: 400 });
  }

  const gov = await prisma.shippingGovernorate.findUnique({ where: { id: parsed.data.governorateId } });
  if (!gov) {
    return NextResponse.json({ error: "المحافظة غير موجودة" }, { status: 400 });
  }

  const address = await prisma.$transaction(async (tx) => {
    if (parsed.data.isDefault) {
      await tx.address.updateMany({ where: { userId: session.userId }, data: { isDefault: false } });
    }
    return tx.address.create({
      data: {
        userId: session.userId,
        label: parsed.data.label,
        governorateId: parsed.data.governorateId,
        city: parsed.data.city,
        street: parsed.data.street,
        building: parsed.data.building || null,
        notes: parsed.data.notes || null,
        isDefault: Boolean(parsed.data.isDefault),
      },
      include: { governorate: true },
    });
  });

  return NextResponse.json({ address }, { status: 201 });
}
