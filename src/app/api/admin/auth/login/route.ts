import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, verifyPassword } from "@/lib/auth";
import { clearRateLimit, getClientIp, isRateLimited, recordRateLimitHit } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const WINDOW_SECONDS = 15 * 60;
const MAX_FAILS_PER_USER = 5;
const MAX_FAILS_PER_IP = 20;

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const ipKey = `admin-login-ip:${ip}`;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "أدخل بريد وكلمة مرور صحيحة" }, { status: 400 });
  }

  const userFailKey = `admin-login-fail:${ip}:${parsed.data.email}`;
  if (
    (await isRateLimited(userFailKey, MAX_FAILS_PER_USER)) ||
    (await isRateLimited(ipKey, MAX_FAILS_PER_IP))
  ) {
    return NextResponse.json(
      { error: "تم تجاوز الحد المسموح للمحاولات (5 محاولات / 15 دقيقة). انتظر قليلاً." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || user.role !== "ADMIN" || !verifyPassword(parsed.data.password, user.passwordHash)) {
    await Promise.all([
      recordRateLimitHit(userFailKey, WINDOW_SECONDS),
      recordRateLimitHit(ipKey, WINDOW_SECONDS),
    ]);
    return NextResponse.json(
      { error: "بيانات الدخول غير صحيحة أو ليس لديك صلاحية مدير" },
      { status: 401 }
    );
  }

  await clearRateLimit(userFailKey);
  await createSession(user.id);
  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}
