import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

const createAdSpendSchema = z.object({
  spendDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ غير صحيح"),
  platform: z.enum(["FACEBOOK_ADS", "INSTAGRAM_ADS", "TIKTOK_ADS", "OTHER"]).default("FACEBOOK_ADS"),
  campaignName: z.string().trim().max(120).optional().nullable(),
  amountMinor: z.number().int().min(1, "المبلغ يجب أن يكون أكبر من صفر"),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const adSpends = await prisma.adSpend.findMany({
    orderBy: [{ spendDate: "desc" }, { createdAt: "desc" }],
    take: 250,
  });

  return NextResponse.json({ adSpends });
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

  const parsed = createAdSpendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات الإعلان غير صالحة" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const adSpend = await prisma.adSpend.create({
    data: {
      spendDate: new Date(`${d.spendDate}T12:00:00Z`),
      platform: d.platform,
      campaignName: d.campaignName || null,
      amountMinor: d.amountMinor,
      notes: d.notes || null,
    },
  });

  return NextResponse.json({ adSpend }, { status: 201 });
}
