import { revalidatePath } from "next/cache";
import { prisma } from "./prisma";
import type { SettingGroup } from "@prisma/client";

export interface BrandSettings {
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  logoUrl: string;
  faviconUrl: string;
  accentColor: string;
}

export interface AnnouncementSettings {
  enabled: boolean;
  textAr: string;
  textEn: string;
  bgColor: string;
  textColor: string;
}

export interface TrustStripItem {
  icon: "sparkles" | "shield" | "truck" | "tag" | "package" | "clock";
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
}

export interface HeroSettings {
  eyebrowAr: string;
  eyebrowEn: string;
  headlineLine1Ar: string;
  headlineLine1En: string;
  headlineLine2Ar: string;
  headlineLine2En: string;
  subtitleAr: string;
  subtitleEn: string;
  primaryCtaTextAr: string;
  primaryCtaTextEn: string;
  primaryCtaHref: string;
  secondaryCtaTextAr: string;
  secondaryCtaTextEn: string;
  secondaryCtaHref: string;
  badgeTopAr: string;
  badgeTopEn: string;
  badgeBottomAr: string;
  badgeBottomEn: string;
  imageUrl: string;
  trustItems: TrustStripItem[];
}

export interface PromoBannerSettings {
  enabled: boolean;
  eyebrowAr: string;
  eyebrowEn: string;
  headlineLine1Ar: string;
  headlineLine1En: string;
  headlineLine2Ar: string;
  headlineLine2En: string;
  descriptionAr: string;
  descriptionEn: string;
  ctaTextAr: string;
  ctaTextEn: string;
  ctaHref: string;
  imageUrl: string;
  stat1Value: string;
  stat1LabelAr: string;
  stat1LabelEn: string;
  stat2Value: string;
  stat2LabelAr: string;
  stat2LabelEn: string;
}

export interface ContactSettings {
  messengerUrl: string;
  facebookUrl: string;
  metaPixelId: string;
  addressAr: string;
  addressEn: string;
  shippingPolicyAr: string;
  shippingPolicyEn: string;
  exchangePolicyAr: string;
  exchangePolicyEn: string;
}

export interface FooterSettings {
  copyrightAr: string;
  copyrightEn: string;
}

export interface InvoiceSettings {
  clientDisplayName: string;
  paymentMethodLabel: string;
  logoUrl: string;
  defaultPaidFrom: string;
  defaultPaidTo: string;
  senderPhone: string;
}

export interface ShippingSettings {
  enableHighValueCodInsurance: boolean;
}

export interface SizeGuideRow {
  size: string;
  weightAr: string;
  weightEn: string;
}

export interface SizeGuideSettings {
  rows: SizeGuideRow[];
}

export const DEFAULT_SIZE_GUIDE_ROWS: SizeGuideRow[] = [
  { size: "L", weightAr: "40 – 45 كجم", weightEn: "40 – 45 kg" },
  { size: "XL", weightAr: "45 – 55 كجم", weightEn: "45 – 55 kg" },
  { size: "2XL", weightAr: "55 – 65 كجم", weightEn: "55 – 65 kg" },
  { size: "3XL", weightAr: "65 – 75 كجم", weightEn: "65 – 75 kg" },
  { size: "4XL", weightAr: "75 – 85 كجم", weightEn: "75 – 85 kg" },
  { size: "5XL", weightAr: "85 – 100 كجم", weightEn: "85 – 100 kg" },
  { size: "7XL", weightAr: "100 – 115 كجم", weightEn: "100 – 115 kg" },
  { size: "مقاس خاص", weightAr: "من 115 كجم فأكثر", weightEn: "115+ kg" },
];

export interface AllSiteSettings {
  brand: BrandSettings;
  announcement: AnnouncementSettings;
  hero: HeroSettings;
  promoBanner: PromoBannerSettings;
  contact: ContactSettings;
  footer: FooterSettings;
  invoice: InvoiceSettings;
  shipping: ShippingSettings;
  sizeGuide: SizeGuideSettings;
}

export const DEFAULT_SITE_SETTINGS: AllSiteSettings = {
  brand: {
    nameAr: "بيج ستور",
    nameEn: "BIG STORE",
    taglineAr:
      "كل ماهو جديد في مجال الملابس ومستحضرات التجميل والعطور والمنظفات بسعر الجملة من أول قطعة",
    taglineEn:
      "Everything new in apparel, cosmetics, perfumes & home essentials at wholesale prices from the very first piece",
    logoUrl: "",
    faviconUrl: "",
    accentColor: "#B86B77",
  },
  announcement: {
    enabled: true,
    textAr: "بسعر الجملة من أول قطعة · معاينة قبل الاستلام · شحن لجميع محافظات مصر",
    textEn: "Wholesale prices from 1 piece · Inspect before payment · Delivery to all 27 Egyptian governorates",
    bgColor: "#18181B",
    textColor: "#FFFFFF",
  },
  hero: {
    eyebrowAr: "",
    eyebrowEn: "",
    headlineLine1Ar: "دفايات وملابس شتوي رجالي وحريمي",
    headlineLine1En: "Men's & Women's Winter Warmers & Apparel",
    headlineLine2Ar: "بسعر الجملة من أول قطعة",
    headlineLine2En: "Wholesale Prices From Piece One",
    subtitleAr:
      "دفايات موناليزا مبطنة، هوديز فرو، بناطيل قطيفة، وأطقم شتوي بخامات أصلية — اطلب قطعة واحدة أو أكثر بسعر الجملة مع حق المعاينة قبل الدفع وشحن لكل محافظات مصر.",
    subtitleEn:
      "Fleece-lined Monaliza warmers, plush hoodies, velvet pants, and winter sets — order even one piece at wholesale price with inspection before payment across Egypt.",
    primaryCtaTextAr: "تسوق الآن",
    primaryCtaTextEn: "Shop Now",
    primaryCtaHref: "/shop",
    secondaryCtaTextAr: "تصفح العروض",
    secondaryCtaTextEn: "View Offers",
    secondaryCtaHref: "/offers",
    badgeTopAr: "سعر الجملة",
    badgeTopEn: "Wholesale",
    badgeBottomAr: "من أول قطعة",
    badgeBottomEn: "From 1 pc",
    imageUrl: "/seed/hero-editorial.webp",
    trustItems: [
      {
        icon: "sparkles",
        titleAr: "خامات قطن وفرو أصلية",
        titleEn: "Original Cotton & Fleece",
        subtitleAr: "جودة مضمونة وتقفيل فاخر",
        subtitleEn: "Guaranteed quality & finish",
      },
      {
        icon: "shield",
        titleAr: "معاينة قبل الدفع",
        titleEn: "Inspect Before Payment",
        subtitleAr: "الدفع عند الاستلام بأمان",
        subtitleEn: "Safe cash on delivery",
      },
      {
        icon: "truck",
        titleAr: "شحن لكل المحافظات",
        titleEn: "All 27 Governorates",
        subtitleAr: "توصيل لحد باب البيت في كل مصر",
        subtitleEn: "Doorstep delivery across Egypt",
      },
    ],
  },
  promoBanner: {
    enabled: true,
    eyebrowAr: "",
    eyebrowEn: "",
    headlineLine1Ar: "عرض دفاية موناليزا الرجالي المبطنة",
    headlineLine1En: "Monaliza Men's Warmer Bundle",
    headlineLine2Ar: "3 قطع بـ 700 ج.م أو 4 قطع بـ 900 ج.م",
    headlineLine2En: "3 pcs for 700 EGP or 4 pcs for 900 EGP",
    descriptionAr:
      "سعر القطعة 250 ج.م — اطلب 3 قطع بـ 700 ج.م (وفر 50 ج.م) أو 4 قطع بـ 900 ج.م (وفر 100 ج.م) مع معاينة قبل الاستلام.",
    descriptionEn:
      "Single piece 250 EGP — order 3 pcs for 700 EGP (save 50 EGP) or 4 pcs for 900 EGP (save 100 EGP) with inspection before payment.",
    ctaTextAr: "اكتشف العرض الآن",
    ctaTextEn: "Explore Bundle",
    ctaHref: "/product/monaliza-mens-warmer",
    imageUrl: "/seed/promo-bundle.webp",
    stat1Value: "27",
    stat1LabelAr: "محافظة شحن في مصر",
    stat1LabelEn: "Egyptian Governorates",
    stat2Value: "100 ج.م",
    stat2LabelAr: "توفير على باقة الـ 4 قطع",
    stat2LabelEn: "Saved on 4-Piece Bundle",
  },
  contact: {
    messengerUrl: "https://m.me/61569628134296",
    facebookUrl: "https://www.facebook.com/profile.php?id=61569628134296",
    metaPixelId: "",
    addressAr: "الشرقية — مصر · شحن لجميع المحافظات",
    addressEn: "Sharqia, Egypt · Nationwide Delivery",
    shippingPolicyAr:
      "شحن متاح لجميع محافظات مصر مع حق فتح ومعاينة الطلب بالكامل أمام المندوب قبل الدفع (لا يوجد استرجاع أو استبدال بعد الاستلام).",
    shippingPolicyEn:
      "Shipping available across Egypt with full inspection in front of the courier before payment (no returns or exchanges after acceptance).",
    exchangePolicyAr:
      "المعاينة قبل الاستلام: يمكنك فتح ومعاينة الطلب بالكامل أمام المندوب قبل الدفع. في حالة عدم القبول يتم إرجاع الطلب مع المندوب فوراً، ولا يوجد استرجاع أو استبدال بعد الاستلام ومغادرة المندوب.",
    exchangePolicyEn:
      "Inspect before paying: You may open and inspect your full order in front of the courier before payment. If declined, return it immediately with the courier. No returns or exchanges after acceptance.",
  },
  footer: {
    copyrightAr: "جميع الحقوق محفوظة © بيج ستور BIG STORE",
    copyrightEn: "All rights reserved © BIG STORE",
  },
  invoice: {
    clientDisplayName: "هاني عشم الله ( BIG STORE )",
    paymentMethodLabel: "إنستا باي — هاني عشم الله",
    logoUrl: "",
    defaultPaidFrom: "من الشركة",
    defaultPaidTo: "للعميل",
    senderPhone: "01050602695",
  },
  shipping: {
    enableHighValueCodInsurance: false,
  },
  sizeGuide: {
    rows: DEFAULT_SIZE_GUIDE_ROWS,
  },
};

export const SETTING_KEY_META: Record<keyof AllSiteSettings, { key: string; group: SettingGroup }> = {
  brand: { key: "brand", group: "BRAND" },
  announcement: { key: "announcement", group: "ANNOUNCEMENT" },
  hero: { key: "hero", group: "HERO" },
  promoBanner: { key: "promoBanner", group: "PROMO_BANNER" },
  contact: { key: "contact", group: "CONTACT" },
  footer: { key: "footer", group: "FOOTER" },
  invoice: { key: "invoice", group: "INVOICE" },
  shipping: { key: "shipping", group: "INVOICE" },
  sizeGuide: { key: "sizeGuide", group: "BRAND" },
};

export const CONTACT_SETTING_KEYS: ReadonlyArray<keyof ContactSettings> = [
  "messengerUrl",
  "facebookUrl",
  "metaPixelId",
  "addressAr",
  "addressEn",
  "shippingPolicyAr",
  "shippingPolicyEn",
  "exchangePolicyAr",
  "exchangePolicyEn",
];

function mergeSection<T extends object>(defaults: T, incoming: unknown): T {
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
    return defaults;
  }
  return { ...defaults, ...(incoming as Partial<T>) };
}

function mergeContactSection(defaults: ContactSettings, incoming: unknown): ContactSettings {
  const obj =
    incoming && typeof incoming === "object" && !Array.isArray(incoming)
      ? (incoming as Record<string, unknown>)
      : {};
  return {
    messengerUrl: typeof obj.messengerUrl === "string" ? obj.messengerUrl : defaults.messengerUrl,
    facebookUrl: typeof obj.facebookUrl === "string" ? obj.facebookUrl : defaults.facebookUrl,
    metaPixelId: typeof obj.metaPixelId === "string" ? obj.metaPixelId : defaults.metaPixelId,
    addressAr: typeof obj.addressAr === "string" ? obj.addressAr : defaults.addressAr,
    addressEn: typeof obj.addressEn === "string" ? obj.addressEn : defaults.addressEn,
    shippingPolicyAr: typeof obj.shippingPolicyAr === "string" ? obj.shippingPolicyAr : defaults.shippingPolicyAr,
    shippingPolicyEn: typeof obj.shippingPolicyEn === "string" ? obj.shippingPolicyEn : defaults.shippingPolicyEn,
    exchangePolicyAr: typeof obj.exchangePolicyAr === "string" ? obj.exchangePolicyAr : defaults.exchangePolicyAr,
    exchangePolicyEn: typeof obj.exchangePolicyEn === "string" ? obj.exchangePolicyEn : defaults.exchangePolicyEn,
  };
}

export async function getSiteSettings(): Promise<AllSiteSettings> {
  try {
    const rows = await prisma.siteSetting.findMany();
    const map = new Map<string, unknown>();
    for (const row of rows) {
      map.set(row.key, row.valueJson);
    }
    return {
      brand: mergeSection(DEFAULT_SITE_SETTINGS.brand, map.get("brand")),
      announcement: mergeSection(DEFAULT_SITE_SETTINGS.announcement, map.get("announcement")),
      hero: mergeSection(DEFAULT_SITE_SETTINGS.hero, map.get("hero")),
      promoBanner: mergeSection(DEFAULT_SITE_SETTINGS.promoBanner, map.get("promoBanner")),
      contact: mergeContactSection(DEFAULT_SITE_SETTINGS.contact, map.get("contact")),
      footer: mergeSection(DEFAULT_SITE_SETTINGS.footer, map.get("footer")),
      invoice: mergeSection(DEFAULT_SITE_SETTINGS.invoice, map.get("invoice")),
      shipping: mergeSection(DEFAULT_SITE_SETTINGS.shipping, map.get("shipping")),
      sizeGuide: (() => {
        const raw = map.get("sizeGuide") as { rows?: unknown } | undefined;
        if (raw && Array.isArray(raw.rows) && raw.rows.length > 0) {
          const validRows = raw.rows
            .filter(
              (r): r is SizeGuideRow =>
                Boolean(r) &&
                typeof r === "object" &&
                typeof (r as SizeGuideRow).size === "string" &&
                typeof (r as SizeGuideRow).weightAr === "string"
            )
            .map((r) => ({
              size: r.size,
              weightAr: r.weightAr,
              weightEn: typeof r.weightEn === "string" ? r.weightEn : r.weightAr,
            }));
          if (validRows.length > 0) return { rows: validRows };
        }
        return DEFAULT_SITE_SETTINGS.sizeGuide;
      })(),
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function revalidateStorefront(): void {
  revalidatePath("/", "layout");
  revalidatePath("/(storefront)", "layout");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/offers");
}
