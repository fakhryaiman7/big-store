import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";

const bulkSchema = z.object({
  rows: z.array(
    z.object({
      id: z.string().min(1),
      shippingFeeMinor: z.number().int().min(0),
      estimatedDaysAr: z.string().trim().optional().default(""),
      isActive: z.boolean(),
    })
  ),
  enableHighValueCodInsurance: z.boolean().optional(),
});

export async function PUT(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "بيانات غير صالحة" }, { status: 400 });

  await prisma.$transaction([
    ...parsed.data.rows.map((r) =>
      prisma.shippingGovernorate.update({
        where: { id: r.id },
        data: {
          shippingFeeMinor: r.shippingFeeMinor,
          estimatedDaysAr: r.estimatedDaysAr,
          isActive: r.isActive,
        },
      })
    ),
    ...(parsed.data.enableHighValueCodInsurance !== undefined
      ? [
          prisma.siteSetting.upsert({
            where: { key: "shipping" },
            update: {
              group: "INVOICE",
              valueJson: { enableHighValueCodInsurance: parsed.data.enableHighValueCodInsurance },
            },
            create: {
              key: "shipping",
              group: "INVOICE",
              valueJson: { enableHighValueCodInsurance: parsed.data.enableHighValueCodInsurance },
            },
          }),
        ]
      : []),
  ]);
  revalidateStorefront();
  return NextResponse.json({ ok: true, updated: parsed.data.rows.length });
}
