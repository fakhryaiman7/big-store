import { prisma } from "./prisma";
import { formatEgp } from "./format";

export const DEFAULT_LOW_STOCK_THRESHOLD = 4;

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  lowStockThreshold: number;
}

export interface StockTransitionInput {
  productId: string;
  productTitleAr: string;
  variantId: string;
  sku: string;
  size: string;
  colorNameAr: string;
  previousStock: number;
  newStock: number;
}

export interface StockAlertItem extends StockTransitionInput {
  kind: "OUT_OF_STOCK" | "LOW_STOCK";
}

const TELEGRAM_KEY = "telegram";

function normalizeThreshold(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    const intVal = Math.round(value);
    if (intVal >= 0 && intVal <= 500) return intVal;
  }
  return DEFAULT_LOW_STOCK_THRESHOLD;
}

export function maskBotToken(token: string): string {
  const t = token.trim();
  if (!t) return "";
  if (t.length <= 10) return "••••••";
  return `${t.slice(0, 6)}••••••${t.slice(-4)}`;
}

export async function getTelegramConfig(): Promise<TelegramConfig> {
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
  const envChatId = process.env.TELEGRAM_CHAT_ID?.trim() || "";
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: TELEGRAM_KEY } });
    const raw = row?.valueJson;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        botToken: envToken,
        chatId: envChatId,
        lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
      };
    }
    const obj = raw as Record<string, unknown>;
    const dbToken = typeof obj.botToken === "string" ? obj.botToken.trim() : "";
    const dbChatId = typeof obj.chatId === "string" ? obj.chatId.trim() : "";
    return {
      botToken: dbToken || envToken,
      chatId: dbChatId || envChatId,
      lowStockThreshold: normalizeThreshold(obj.lowStockThreshold),
    };
  } catch {
    return {
      botToken: envToken,
      chatId: envChatId,
      lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
    };
  }
}

export async function saveTelegramConfig(config: TelegramConfig): Promise<void> {
  const threshold = normalizeThreshold(config.lowStockThreshold);
  await prisma.siteSetting.upsert({
    where: { key: TELEGRAM_KEY },
    update: {
      group: "CONTACT",
      valueJson: {
        botToken: config.botToken.trim(),
        chatId: config.chatId.trim(),
        lowStockThreshold: threshold,
      },
    },
    create: {
      key: TELEGRAM_KEY,
      group: "CONTACT",
      valueJson: {
        botToken: config.botToken.trim(),
        chatId: config.chatId.trim(),
        lowStockThreshold: threshold,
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

export function filterStockAlertTransitions(
  transitions: StockTransitionInput[],
  threshold: number
): StockAlertItem[] {
  const safeThreshold = normalizeThreshold(threshold);
  const alerts: StockAlertItem[] = [];

  for (const t of transitions) {
    if (t.previousStock > 0 && t.newStock === 0) {
      alerts.push({ ...t, kind: "OUT_OF_STOCK" });
    } else if (t.previousStock > safeThreshold && t.newStock <= safeThreshold && t.newStock > 0) {
      alerts.push({ ...t, kind: "LOW_STOCK" });
    }
  }

  return alerts;
}

export function formatLowStockTelegramMessage(
  orderNumber: string,
  alerts: StockAlertItem[],
  siteUrl: string
): string {
  const cleanSiteUrl = siteUrl.replace(/\/$/, "");
  const hasOutOfStock = alerts.some((a) => a.kind === "OUT_OF_STOCK");
  const header = hasOutOfStock
    ? "🔴 تنبيه نفاد مخزون — BIG STORE"
    : "⚠️ تنبيه قرب نفاد المخزون — BIG STORE";

  const blocks = alerts.map((a) => {
    const remaining =
      a.newStock === 0 ? "نفد بالكامل (0) 🔴" : `${a.newStock} قطعة`;
    return [
      `المنتج: ${a.productTitleAr}`,
      `المقاس / اللون: ${a.size} — ${a.colorNameAr} (${a.sku})`,
      `المتبقي الآن: ${remaining}`,
      `رابط التعديل: ${cleanSiteUrl}/admin/products/${a.productId}/edit`,
    ].join("\n");
  });

  return [
    header,
    "",
    blocks.join("\n\n"),
    "",
    `بسبب الطلب #${orderNumber}`,
  ].join("\n");
}

export async function sendLowStockTelegramAlerts({
  orderNumber,
  transitions,
}: {
  orderNumber: string;
  transitions: StockTransitionInput[];
}): Promise<void> {
  if (transitions.length === 0) return;
  try {
    const config = await getTelegramConfig();
    if (!config.botToken || !config.chatId) return;

    const alerts = filterStockAlertTransitions(transitions, config.lowStockThreshold);
    if (alerts.length === 0) return;

    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || "https://big-store-alpha.vercel.app";
    const text = formatLowStockTelegramMessage(orderNumber, alerts, siteUrl);
    await sendTelegramMessage(config.botToken, config.chatId, text);
  } catch (err) {
    console.error("Telegram low-stock alert failed (non-blocking):", err);
  }
}
