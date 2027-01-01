import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

const schema = z.object({
  delta: z.number().int().optional(),
  stock: z.number().int().min(0).optional(),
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
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid stock value" }, { status: 400 });
  }

  const variant =
    parsed.data.stock !== undefined
      ? await prisma.productVariant.update({ where: { id }, data: { stock: parsed.data.stock } })
      : await prisma.productVariant.update({
          where: { id },
          data: { stock: { increment: parsed.data.delta ?? 10 } },
        });

  return NextResponse.json({ variant });
}
