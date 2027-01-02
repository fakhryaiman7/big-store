import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAuthApi, verifyPassword } from "@/lib/auth";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).max(100).optional(),
});

export async function PATCH(req: Request) {
  const { session, error } = await requireAuthApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات الحساب غير صحيحة" }, { status: 400 });
  }

  const data: { name: string; phone: string; passwordHash?: string } = {
    name: parsed.data.name,
    phone: parsed.data.phone,
  };

  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json({ error: "أدخل كلمة المرور الحالية لتغييرها" }, { status: 400 });
    }
    const dbUser = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!dbUser || !verifyPassword(parsed.data.currentPassword, dbUser.passwordHash)) {
      return NextResponse.json({ error: "كلمة المرور الحالية غير صحيحة" }, { status: 400 });
    }
    data.passwordHash = hashPassword(parsed.data.newPassword);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: session.userId },
      data,
      select: { id: true, name: true, email: true, phone: true, role: true },
    });
    if (data.passwordHash) {
      await tx.session.deleteMany({
        where: { userId: session.userId, id: { not: session.sessionId } },
      });
    }
    return user;
  });

  return NextResponse.json({ user: updated });
}
