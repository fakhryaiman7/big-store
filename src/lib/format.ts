import type { AdPlatform, OrderSource, ShipmentStatus, ShippingPayer } from "@prisma/client";

export type Locale = "ar" | "en";

export const SHIPMENT_STATUS_LABELS_AR: Record<ShipmentStatus, string> = {
  PENDING: "جديد",
  CONFIRMED: "مؤكد",
  SHIPPED: "تم الشحن",
  DELIVERED: "تم التسليم",
  PARTIAL_RETURN: "مرتجع جزئي",
  RETURNED: "مرتجع",
  RETURNED_TO_SENDER: "تم التسليم المرتجع للراسل",
  CANCELLED: "ملغي",
};

export const SHIPMENT_STATUS_LABELS_EN: Record<ShipmentStatus, string> = {
  PENDING: "New",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  PARTIAL_RETURN: "Partial Return",
  RETURNED: "Returned",
  RETURNED_TO_SENDER: "Returned to Sender",
  CANCELLED: "Cancelled",
};

export const SHIPMENT_STATUS_COLORS: Record<ShipmentStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CONFIRMED: "bg-blue-50 text-blue-800 border-blue-200",
  SHIPPED: "bg-stone-100 text-stone-800 border-stone-300",
  DELIVERED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PARTIAL_RETURN: "bg-orange-50 text-orange-800 border-orange-200",
  RETURNED: "bg-rose-50 text-rose-800 border-rose-200",
  RETURNED_TO_SENDER: "bg-slate-100 text-slate-700 border-slate-300",
  CANCELLED: "bg-zinc-100 text-zinc-600 border-zinc-300",
};

export const SHIPPING_PAYER_LABELS_AR: Record<ShippingPayer, string> = {
  RECIPIENT: "على المستلم",
  SENDER: "على الراسل",
};

export const ALL_SHIPMENT_STATUSES: ShipmentStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "PARTIAL_RETURN",
  "RETURNED",
  "RETURNED_TO_SENDER",
  "CANCELLED",
];

export const ALL_ORDER_SOURCES: OrderSource[] = ["WEBSITE", "MESSENGER", "FACEBOOK", "PHONE"];

export const ORDER_SOURCE_LABELS_AR: Record<OrderSource, string> = {
  WEBSITE: "الموقع",
  MESSENGER: "ماسنجر",
  FACEBOOK: "فيسبوك",
  PHONE: "تليفون",
};

export const ORDER_SOURCE_COLORS: Record<OrderSource, string> = {
  WEBSITE: "bg-stone-100 text-stone-800 border-stone-300",
  MESSENGER: "bg-[#FDF3EE] text-[#B86B77] border-[#E8C8CE]",
  FACEBOOK: "bg-blue-50 text-blue-800 border-blue-200",
  PHONE: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export const ALL_AD_PLATFORMS: AdPlatform[] = [
  "FACEBOOK_ADS",
  "INSTAGRAM_ADS",
  "TIKTOK_ADS",
  "OTHER",
];

export const AD_PLATFORM_LABELS_AR: Record<AdPlatform, string> = {
  FACEBOOK_ADS: "إعلانات فيسبوك",
  INSTAGRAM_ADS: "إعلانات إنستجرام",
  TIKTOK_ADS: "إعلانات تيك توك",
  OTHER: "منصة أخرى",
};

export function formatEgp(minor: number, locale: Locale = "ar"): string {
  const amount = minor / 100;
  const isWhole = minor % 100 === 0;
  const formatted = new Intl.NumberFormat("en-EG", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return locale === "ar" ? `${formatted} ج.م` : `${formatted} EGP`;
}

export function formatInvoiceAmount(minor: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function formatDateDDMMYYYY(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function calcDiscountPercent(priceMinor: number, compareAtPriceMinor?: number | null): number {
  if (!compareAtPriceMinor || compareAtPriceMinor <= priceMinor) return 0;
  return Math.round(((compareAtPriceMinor - priceMinor) / compareAtPriceMinor) * 100);
}

export function safeSlugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function sanitizeSafeHref(url: string | null | undefined, fallback = "/"): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/")) {
    // Reject protocol-relative URLs like //evil.com
    return trimmed.startsWith("//") ? fallback : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export const OFFICIAL_SIZE_PRESETS = [
  "L",
  "XL",
  "2XL",
  "3XL",
  "4XL",
  "5XL",
  "7XL",
  "مقاس خاص",
  "ONE_SIZE",
] as const;

export function formatSizeLabel(size: string, locale: Locale): string {
  if (size === "مقاس خاص") {
    return locale === "en" ? "Special Size" : "مقاس خاص";
  }
  if (size === "ONE_SIZE") {
    return locale === "en" ? "One Size" : "مقاس موحد";
  }
  return size;
}

export function mergeOrderedSizes(dbSizes: string[]): string[] {
  const presetSet = new Set<string>(OFFICIAL_SIZE_PRESETS);
  const extras = Array.from(new Set(dbSizes.filter((s) => s && !presetSet.has(s))));
  return [...OFFICIAL_SIZE_PRESETS, ...extras];
}
