import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  name: z
    .string({ error: "من فضلك أدخل الاسم بالكامل" })
    .trim()
    .min(2, "الاسم يجب أن يكون حرفين على الأقل")
    .max(100, "الاسم طويل جداً (الحد الأقصى 100 حرف)"),
  email: z
    .string({ error: "من فضلك أدخل البريد الإلكتروني" })
    .trim()
    .min(1, "من فضلك أدخل البريد الإلكتروني")
    .max(150, "البريد الإلكتروني طويل جداً")
    .email("البريد الإلكتروني غير صحيح")
    .toLowerCase(),
  phone: z
    .string({ error: "من فضلك أدخل رقم موبايل مصري صحيح (11 رقم)" })
    .trim()
    .transform((v) => v.replace(/[\s-]+/g, ""))
    .refine(
      (v) => /^(?:\+?20|0020)?0?1[0125]\d{8}$/.test(v),
      "من فضلك أدخل رقم موبايل مصري صحيح (11 رقم)"
    ),
  password: z
    .string({ error: "من فضلك أدخل كلمة المرور" })
    .min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل")
    .max(100, "كلمة المرور طويلة جداً (الحد الأقصى 100 حرف)"),
});

function formatLocalizedError(message?: string): string {
  if (!message || !/[\u0600-\u06FF]/.test(message)) {
    return "من فضلك راجع البيانات المدخلة وحاول مرة أخرى";
  }
  return message;
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`register:${ip}`, 10, 900);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم تجاوز الحد المسموح للمحاولات. حاول مرة أخرى بعد قليل." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatLocalizedError(parsed.error.issues[0]?.message) },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return NextResponse.json(
      { error: "هذا البريد الإلكتروني مسجل بالفعل" },
      { status: 409 }
    );
  }

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      passwordHash: hashPassword(parsed.data.password),
      role: "CUSTOMER",
    },
    select: { id: true, name: true, email: true, phone: true, role: true },
  });

  await createSession(user.id);
  return NextResponse.json({ user }, { status: 201 });
}
