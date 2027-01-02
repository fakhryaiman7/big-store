import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth";
import { getTelegramConfig, maskBotToken, saveTelegramConfig } from "@/lib/telegram";

const updateSchema = z.object({
  botToken: z.string().trim().max(200).optional(),
  chatId: z.string().trim().max(80),
  lowStockThreshold: z.number().int().min(0).max(500).optional(),
});

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const config = await getTelegramConfig();
  return NextResponse.json({
    configured: Boolean(config.botToken && config.chatId),
    hasBotToken: Boolean(config.botToken),
    maskedBotToken: maskBotToken(config.botToken),
    chatId: config.chatId,
    lowStockThreshold: config.lowStockThreshold,
  });
}

export async function PUT(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات تيليجرام غير صالحة" }, { status: 400 });
  }

  const existing = await getTelegramConfig();
  // Keep existing token if user left the token input empty or unchanged masked value
  const incomingToken = parsed.data.botToken?.trim() ?? "";
  const botToken =
    incomingToken && !incomingToken.includes("••") ? incomingToken : existing.botToken;

  const lowStockThreshold = parsed.data.lowStockThreshold ?? existing.lowStockThreshold;
  await saveTelegramConfig({
    botToken,
    chatId: parsed.data.chatId.trim(),
    lowStockThreshold,
  });

  return NextResponse.json({
    ok: true,
    configured: Boolean(botToken && parsed.data.chatId.trim()),
    hasBotToken: Boolean(botToken),
    maskedBotToken: maskBotToken(botToken),
    chatId: parsed.data.chatId.trim(),
    lowStockThreshold,
  });
}
