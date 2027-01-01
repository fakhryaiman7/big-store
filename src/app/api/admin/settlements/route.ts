import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import type { Prisma } from "@prisma/client";

const createSchema = z.object({
  code: z.number().int().min(1).optional(),
  recordDate: z.string().optional(),
  paidFrom: z.string().trim().min(1).default("من الشركة"),
  paidTo: z.string().trim().min(1).default("للعميل"),
  notes: z.string().trim().max(200).optional().default(""),
  transferImageUrl: z.string().optional().nullable(),
  paymentMethodLabel: z.string().trim().min(1).default("إنستا باي — هاني عشم الله"),
  clientDisplayName: z.string().trim().min(1).default("هاني عشم الله ( BIG STORE )"),
  orderIds: z.array(z.string().min(1)).default([]),
  manualAmountMinor: z.number().int().optional(),
});

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();

  const where: Prisma.PaymentRecordWhereInput = {};
  if (q) {
    const asNum = Number(q);
    where.OR = [
      ...(Number.isInteger(asNum) && asNum > 0 ? [{ code: asNum }] : []),
      { notes: { contains: q, mode: "insensitive" } },
      { paymentMethodLabel: { contains: q, mode: "insensitive" } },
      { orders: { some: { waybillNumber: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const records = await prisma.paymentRecord.findMany({
    where,
    include: {
      _count: { select: { orders: true } },
    },
    orderBy: [{ recordDate: "desc" }, { code: "desc" }],
  });

  return NextResponse.json({ records });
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
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات سجل السداد غير مكتملة" }, { status: 400 });
  }
  const d = parsed.data;

  try {
    const record = await prisma.$transaction(async (tx) => {
      let nextCode = d.code;
      if (!nextCode) {
        const last = await tx.paymentRecord.findFirst({ orderBy: { code: "desc" }, select: { code: true } });
        nextCode = (last?.code ?? 4494) + 1;
      }

      let amountMinor = d.manualAmountMinor ?? 0;
      let orderCount = d.orderIds.length;
      if (d.orderIds.length > 0) {
        const orders = await tx.order.findMany({
          where: { id: { in: d.orderIds } },
          select: { id: true, collectedTotalMinor: true, shippingFeeMinor: true },
        });
        orderCount = orders.length;
        amountMinor = orders.reduce((acc, o) => acc + (o.collectedTotalMinor - o.shippingFeeMinor), 0);
      }

      const created = await tx.paymentRecord.create({
        data: {
          code: nextCode,
          recordDate: d.recordDate ? new Date(d.recordDate) : new Date(),
          paidFrom: d.paidFrom,
          paidTo: d.paidTo,
          amountMinor,
          notes: d.notes || `تم - ${orderCount}`,
          transferImageUrl: d.transferImageUrl || null,
          paymentMethodLabel: d.paymentMethodLabel,
          clientDisplayName: d.clientDisplayName,
        },
        include: { _count: { select: { orders: true } } },
      });

      if (d.orderIds.length > 0) {
        await tx.order.updateMany({
          where: { id: { in: d.orderIds } },
          data: { paymentRecordId: created.id },
        });
      }

      return created;
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (e) {
    console.error("Create settlement error:", e);
    return NextResponse.json({ error: "كود السداد مستخدم بالفعل أو تعذر الحفظ" }, { status: 400 });
  }
}
