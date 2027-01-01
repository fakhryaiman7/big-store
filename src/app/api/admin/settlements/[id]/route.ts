import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

const patchSchema = z.object({
  recordDate: z.string().optional(),
  paidFrom: z.string().trim().min(1).optional(),
  paidTo: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(200).optional(),
  transferImageUrl: z.string().optional().nullable(),
  paymentMethodLabel: z.string().trim().min(1).optional(),
  clientDisplayName: z.string().trim().min(1).optional(),
  amountMinor: z.number().int().optional(),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  const record = await prisma.paymentRecord.findUnique({
    where: { id },
    include: { orders: { orderBy: { createdAt: "desc" } } },
  });
  if (!record) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  return NextResponse.json({ record });
}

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
  if (!parsed.success) return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });

  const d = parsed.data;
  const record = await prisma.paymentRecord.update({
    where: { id },
    data: {
      ...(d.recordDate !== undefined ? { recordDate: new Date(d.recordDate) } : {}),
      ...(d.paidFrom !== undefined ? { paidFrom: d.paidFrom } : {}),
      ...(d.paidTo !== undefined ? { paidTo: d.paidTo } : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
      ...(d.transferImageUrl !== undefined ? { transferImageUrl: d.transferImageUrl } : {}),
      ...(d.paymentMethodLabel !== undefined ? { paymentMethodLabel: d.paymentMethodLabel } : {}),
      ...(d.clientDisplayName !== undefined ? { clientDisplayName: d.clientDisplayName } : {}),
      ...(d.amountMinor !== undefined ? { amountMinor: d.amountMinor } : {}),
    },
    include: { _count: { select: { orders: true } } },
  });

  return NextResponse.json({ record });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  await prisma.$transaction(async (tx) => {
    await tx.order.updateMany({ where: { paymentRecordId: id }, data: { paymentRecordId: null } });
    await tx.paymentRecord.delete({ where: { id } });
  });
  return NextResponse.json({ ok: true });
}
