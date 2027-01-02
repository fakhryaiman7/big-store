import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth";
import { getTelegramConfig, sendTelegramMessage } from "@/lib/telegram";

const testSchema = z
  .object({
    botToken: z.string().trim().max(200).optional(),
    chatId: z.string().trim().max(80).optional(),
  })
  .optional();

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const parsed = testSchema.safeParse(body);
  const existing = await getTelegramConfig();
  const rawToken = parsed.success ? parsed.data?.botToken?.trim() ?? "" : "";
  const rawChat = parsed.success ? parsed.data?.chatId?.trim() ?? "" : "";

  const botToken = rawToken && !rawToken.includes("••") ? rawToken : existing.botToken;
  const chatId = rawChat || existing.chatId;

  const result = await sendTelegramMessage(
    botToken,
    chatId,
    "✅ رسالة تجريبية من لوحة إدارة BIG STORE — إشعارات الطلبات الفورية تعمل بنجاح!"
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error || "تعذر إرسال الرسالة التجريبية" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
