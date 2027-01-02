import { prisma } from "./prisma";
import { formatEgp } from "./format";

export interface TelegramConfig {
  botToken: string;
  chatId: string;
}

const TELEGRAM_KEY = "telegram";

export function maskBotToken(token: string): string {
  const t = token.trim();
  if (!t) return "";
  if (t.length <= 10) return "••••••";
  return `${t.slice(0, 6)}••••••${t.slice(-4)}`;
}

export async function getTelegramConfig(): Promise<TelegramConfig> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: TELEGRAM_KEY } });
    const raw = row?.valueJson;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { botToken: "", chatId: "" };
    }
    const obj = raw as Record<string, unknown>;
    return {
      botToken: typeof obj.botToken === "string" ? obj.botToken.trim() : "",
      chatId: typeof obj.chatId === "string" ? obj.chatId.trim() : "",
    };
  } catch {
    return { botToken: "", chatId: "" };
  }
}

export async function saveTelegramConfig(config: TelegramConfig): Promise<void> {
  await prisma.siteSetting.upsert({
    where: { key: TELEGRAM_KEY },
    update: {
      group: "CONTACT",
      valueJson: {
        botToken: config.botToken.trim(),
        chatId: config.chatId.trim(),
      },
    },
    create: {
      key: TELEGRAM_KEY,
      group: "CONTACT",
      valueJson: {
        botToken: config.botToken.trim(),
        chatId: config.chatId.trim(),
      },
    },
  });
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  if (!botToken || !chatId) {
    return { ok: false, error: "يرجى إدخال Bot Token و Chat ID أولاً" };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      return { ok: false, error: `Telegram API error (${res.status}): ${errBody.slice(0, 140)}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "فشل الاتصال بخادم تيليجرام",
    };
  }
}

export async function sendNewOrderTelegramAlert(order: {
  orderNumber: string;
  recipientName: string;
  recipientPhone: string;
  governorateNameAr: string;
  areaCity: string;
  addressLine: string;
  shippingFeeMinor: number;
  entryTotalMinor: number;
  items: Array<{
    titleAr: string;
    size: string;
    colorNameAr: string;
    quantity: number;
    lineTotalMinor: number;
  }>;
}): Promise<void> {
  try {
    const config = await getTelegramConfig();
    if (!config.botToken || !config.chatId) return;

    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://big-store-alpha.vercel.app").replace(/\/$/, "");
    const itemLines = order.items
      .map(
        (it) =>
          `• ${it.quantity}× ${it.titleAr} (${it.size} - ${it.colorNameAr}) — ${formatEgp(it.lineTotalMinor, "ar")}`
      )
      .join("\n");

    const text = [
      `طلب جديد على BIG STORE!`,
      `رقم الطلب: #${order.orderNumber}`,
      `العميل: ${order.recipientName}`,
      `الموبايل: ${order.recipientPhone}`,
      `العنوان: ${order.governorateNameAr} — ${order.areaCity} (${order.addressLine})`,
      ``,
      `المنتجات:`,
      itemLines,
      ``,
      `الشحن: ${formatEgp(order.shippingFeeMinor, "ar")}`,
      `الإجمالي عند الاستلام: ${formatEgp(order.entryTotalMinor, "ar")}`,
      ``,
      `إدارة الطلبات: ${siteUrl}/admin/orders`,
    ].join("\n");

    await sendTelegramMessage(config.botToken, config.chatId, text);
  } catch (err) {
    console.error("Telegram alert failed (non-blocking):", err);
  }
}
