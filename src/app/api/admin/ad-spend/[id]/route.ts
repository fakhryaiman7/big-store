import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

const patchAdSpendSchema = z.object({
  spendDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ غير صحيح").optional(),
  platform: z.enum(["FACEBOOK_ADS", "INSTAGRAM_ADS", "TIKTOK_ADS", "OTHER"]).optional(),
  campaignName: z.string().trim().max(120).optional().nullable(),
  amountMinor: z.number().int().min(1, "المبلغ يجب أن يكون أكبر من صفر").optional(),
  notes: z.string().trim().max(500).optional().nullable(),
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

  const parsed = patchAdSpendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات غير صالحة" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  try {
    const adSpend = await prisma.adSpend.update({
      where: { id },
      data: {
        ...(d.spendDate !== undefined ? { spendDate: new Date(`${d.spendDate}T12:00:00Z`) } : {}),
        ...(d.platform !== undefined ? { platform: d.platform } : {}),
        ...(d.campaignName !== undefined ? { campaignName: d.campaignName || null } : {}),
        ...(d.amountMinor !== undefined ? { amountMinor: d.amountMinor } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
    });
    return NextResponse.json({ adSpend });
  } catch {
    return NextResponse.json({ error: "سجل الإعلان غير موجود" }, { status: 404 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  try {
    await prisma.adSpend.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "سجل الإعلان غير موجود" }, { status: 404 });
  }
}
