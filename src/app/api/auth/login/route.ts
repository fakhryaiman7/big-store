import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, verifyPassword } from "@/lib/auth";
import { clearRateLimit, getClientIp, isRateLimited, recordRateLimitHit } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z
    .string({ error: "من فضلك أدخل البريد الإلكتروني" })
    .trim()
    .min(1, "من فضلك أدخل البريد الإلكتروني")
    .max(150, "البريد الإلكتروني غير صحيح")
    .email("البريد الإلكتروني غير صحيح")
    .toLowerCase(),
  password: z
    .string({ error: "كلمة المرور مطلوبة" })
    .min(1, "كلمة المرور مطلوبة")
    .max(200, "كلمة المرور غير صالحة"),
});

function formatLocalizedError(message?: string): string {
  if (!message || !/[\u0600-\u06FF]/.test(message)) {
    return "من فضلك راجع البيانات المدخلة وحاول مرة أخرى";
  }
  return message;
}

const WINDOW_SECONDS = 15 * 60; // 15 minutes
const MAX_FAILS_PER_USER = 5;
const MAX_FAILS_PER_IP = 20;

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const ipKey = `login-ip:${ip}`;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatLocalizedError(parsed.error.issues[0]?.message) },
      { status: 400 }
    );
  }

  const userFailKey = `login-fail:${ip}:${parsed.data.email}`;
  if (
    (await isRateLimited(userFailKey, MAX_FAILS_PER_USER)) ||
    (await isRateLimited(ipKey, MAX_FAILS_PER_IP))
  ) {
    return NextResponse.json(
      { error: "تم تجاوز الحد المسموح للمحاولات (5 محاولات / 15 دقيقة). حاول لاحقاً." },
      { status: 429 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    await Promise.all([
      recordRateLimitHit(userFailKey, WINDOW_SECONDS),
      recordRateLimitHit(ipKey, WINDOW_SECONDS),
    ]);
    return NextResponse.json(
      { error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" },
      { status: 401 }
    );
  }

  await clearRateLimit(userFailKey);
  await createSession(user.id);
  const redirectTo = user.role === "ADMIN" ? "/admin" : "/account";
  return NextResponse.json({
    redirectTo,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    },
  });
}
