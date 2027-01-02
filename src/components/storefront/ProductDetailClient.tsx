"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  MessageCircle,
  ShieldCheck,
  Truck,
  Check,
  Minus,
  Plus,
  Sparkles,
  Ruler,
  X,
} from "lucide-react";
import { calcDiscountPercent, formatEgp, sanitizeSafeHref, type Locale } from "@/lib/format";
import { calculateProductPackTotal, type PackTierInput } from "@/lib/pricing";
import { trackMetaEvent } from "@/lib/meta-pixel";
import { UI_DICT } from "@/lib/dict";
import { useCart } from "./CartContext";

interface ProductDetailProps {
  product: {
    id: string;
    slug: string;
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    fabricCareAr: string | null;
    fabricCareEn: string | null;
    priceMinor: number;
    compareAtPriceMinor: number | null;
    category: { slug: string; nameAr: string; nameEn: string };
    images: Array<{ id: string; url: string; altAr: string; altEn: string }>;
    variants: Array<{
      id: string;
      sku: string;
      size: string;
      colorNameAr: string;
      colorNameEn: string;
      colorHex: string;
      stock: number;
    }>;
    packTiers: Array<{
      id: string;
      minQuantity: number;
      packPriceMinor: number;
      labelAr: string;
      labelEn: string;
      isActive: boolean;
    }>;
  };
  locale: Locale;
  messengerUrl: string;
  sizeGuideRows?: Array<{ size: string; weightAr: string; weightEn: string }>;
}

export default function ProductDetailClient({
  product,
  locale,
  messengerUrl,
  sizeGuideRows = [],
}: ProductDetailProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const t = UI_DICT[locale];

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const isClothingCategory = product.category.slug !== "cosmetics";

  useEffect(() => {
    trackMetaEvent("ViewContent", {
      content_ids: [product.id],
      content_name: product.titleEn || product.titleAr,
      content_type: "product",
      value: Number((product.priceMinor / 100).toFixed(2)),
      currency: "EGP",
    });
  }, [product.id, product.titleAr, product.titleEn, product.priceMinor]);
  const colors = useMemo(() => {
    const map = new Map<string, { ar: string; en: string; hex: string }>();
    for (const v of product.variants) {
      if (!map.has(v.colorNameAr)) {
        map.set(v.colorNameAr, { ar: v.colorNameAr, en: v.colorNameEn, hex: v.colorHex });
      }
    }
    return Array.from(map.values());
  }, [product.variants]);

  const initialVariant = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [selectedColor, setSelectedColor] = useState<string>(initialVariant?.colorNameAr ?? "");
  const [selectedSize, setSelectedSize] = useState<string>(initialVariant?.size ?? "");
  const [quantity, setQuantity] = useState<number>(1);
  const [selectedPackQty, setSelectedPackQty] = useState<number | null>(1);

  const availableSizesForColor = useMemo(() => {
    return product.variants.filter((v) => !selectedColor || v.colorNameAr === selectedColor);
  }, [product.variants, selectedColor]);

  const activeVariant = useMemo(() => {
    return (
      product.variants.find((v) => v.colorNameAr === selectedColor && v.size === selectedSize) ??
      availableSizesForColor[0] ??
      null
    );
  }, [product.variants, selectedColor, selectedSize, availableSizesForColor]);

  const packCalc = useMemo(() => {
    const tiers: PackTierInput[] = product.packTiers;
    return calculateProductPackTotal(product.priceMinor, quantity, tiers);
  }, [product.priceMinor, quantity, product.packTiers]);

  const discount = calcDiscountPercent(product.priceMinor, product.compareAtPriceMinor);
  const title = locale === "ar" ? product.titleAr : product.titleEn;
  const description = locale === "ar" ? product.descriptionAr : product.descriptionEn;
  const fabricCare = locale === "ar" ? product.fabricCareAr : product.fabricCareEn;
  const images = product.images.length > 0 ? product.images : [{ id: "fb", url: "/seed/cat-mens-warmers.webp", altAr: title, altEn: title }];
  const currentImg = images[activeImageIdx] ?? images[0];
  const isOutOfStock = activeVariant ? activeVariant.stock <= 0 : false;

  function handleSelectColor(colorAr: string) {
    setSelectedColor(colorAr);
    const matches = product.variants.filter((v) => v.colorNameAr === colorAr);
    const sameSize = matches.find((v) => v.size === selectedSize && v.stock > 0);
    if (sameSize) return;
    const firstAvail = matches.find((v) => v.stock > 0) ?? matches[0];
    if (firstAvail) setSelectedSize(firstAvail.size);
  }

  function handleSelectPack(qty: number) {
    setSelectedPackQty(qty);
    setQuantity(activeVariant ? Math.min(Math.max(1, activeVariant.stock), qty) : qty);
  }

  function doAdd(goCheckout = false) {
    if (isOutOfStock) return;
    addItem({
      productId: product.id,
      slug: product.slug,
      variantId: activeVariant?.id ?? null,
      titleAr: product.titleAr,
      titleEn: product.titleEn,
      size: activeVariant?.size ?? "ONE_SIZE",
      colorNameAr: activeVariant?.colorNameAr ?? "أساسي",
      colorNameEn: activeVariant?.colorNameEn ?? "Default",
      imageUrl: images[0].url,
      unitPriceMinor: product.priceMinor,
      compareAtPriceMinor: product.compareAtPriceMinor,
      quantity,
      maxStock: activeVariant?.stock ?? 50,
      packTiers: product.packTiers,
    });
    if (goCheckout) {
      router.push("/checkout");
    }
  }

  const safeMessengerUrl = sanitizeSafeHref(messengerUrl, "");
  const hasMessenger = Boolean(safeMessengerUrl && /^https?:\/\//.test(safeMessengerUrl));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-[#FAF6F4] border border-[#F0E6E2]">
            <img
              src={currentImg.url}
              alt={locale === "ar" ? currentImg.altAr || title : currentImg.altEn || title}
              width={700}
              height={700}
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
            {discount > 0 && (
              <span className="absolute top-4 start-4 px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-bold tabular-nums">
                {t.saveLabel} {discount}%
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-colors ${
                    idx === activeImageIdx ? "border-[#18181B]" : "border-[#F0E6E2] hover:border-[#B86B77]"
                  }`}
                >
                  <img
                    src={img.url}
                    alt={title}
                    width={80}
                    height={80}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Buy Box */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <span className="inline-block text-xs font-bold text-[#B86B77] mb-2">
              {locale === "ar" ? product.category.nameAr : product.category.nameEn}
            </span>
            <h1 className="font-editorial text-2xl sm:text-4xl font-extrabold text-[#1C1917] leading-tight">
              {title}
            </h1>
          </div>

          <div className="flex items-baseline gap-3 tabular-nums">
            <span className="text-3xl font-extrabold text-[#1C1917]">
              {formatEgp(product.priceMinor, locale)}
            </span>
            {product.compareAtPriceMinor && product.compareAtPriceMinor > product.priceMinor && (
              <>
                <span className="text-lg text-[#6B6560] line-through">
                  {formatEgp(product.compareAtPriceMinor, locale)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FDF4F1] text-[#DC2626] text-xs font-bold">
                  {t.saveLabel} {formatEgp(product.compareAtPriceMinor - product.priceMinor, locale)}
                </span>
              </>
            )}
          </div>

          <p className="text-sm sm:text-base text-[#6B6560] leading-relaxed">{description}</p>

          {/* Wholesale Multi-Pack Tiers Selector */}
          {product.packTiers.length > 0 && (
            <div className="space-y-2.5 p-4 rounded-2xl bg-[#FDF4F1] border border-[#F0E6E2]">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#1C1917]">
                <Sparkles className="w-4 h-4 text-[#B86B77]" aria-hidden="true" />
                {locale === "ar" ? "عروض باقات الجملة (اختر العرض)" : "Wholesale Multi-Pack Deals"}
              </p>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectPack(1)}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm transition-colors ${
                    selectedPackQty === 1 && quantity === 1
                      ? "bg-white border-[#18181B] font-bold shadow-xs"
                      : "bg-white/70 border-[#E5D5CF] hover:border-[#B86B77]"
                  }`}
                >
                  <span>{locale === "ar" ? "قطعة واحدة" : "Single Piece (1 pc)"}</span>
                  <span className="tabular-nums font-bold">{formatEgp(product.priceMinor, locale)}</span>
                </button>
                {product.packTiers.map((tier) => {
                  const savings = Math.max(0, product.priceMinor * tier.minQuantity - tier.packPriceMinor);
                  const active = quantity === tier.minQuantity;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => handleSelectPack(tier.minQuantity)}
                      className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm transition-colors ${
                        active
                          ? "bg-white border-[#B86B77] ring-1 ring-[#B86B77] font-bold shadow-xs"
                          : "bg-white/70 border-[#E5D5CF] hover:border-[#B86B77]"
                      }`}
                    >
                      <span className="flex items-center gap-2 text-start">
                        {active && <Check className="w-4 h-4 text-[#B86B77]" aria-hidden="true" />}
                        <span>{locale === "ar" ? tier.labelAr : tier.labelEn}</span>
                      </span>
                      {savings > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold tabular-nums shrink-0">
                          {t.saveLabel} {formatEgp(savings, locale)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Colors */}
          {colors.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-sm font-bold text-[#1C1917]">
                {locale === "ar" ? "اللون:" : "Color:"}{" "}
                <span className="text-[#6B6560] font-semibold">
                  {locale === "ar"
                    ? selectedColor
                    : colors.find((c) => c.ar === selectedColor)?.en || selectedColor}
                </span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {colors.map((c) => {
                  const selected = c.ar === selectedColor;
                  return (
                    <button
                      key={c.ar}
                      type="button"
                      onClick={() => handleSelectColor(c.ar)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold transition-colors ${
                        selected
                          ? "border-[#18181B] bg-[#FAF6F4]"
                          : "border-[#E5D5CF] bg-white hover:border-[#B86B77]"
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{locale === "ar" ? c.ar : c.en}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sizes */}
          {availableSizesForColor.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#1C1917]">
                  {locale === "ar" ? "المقاس:" : "Size:"}{" "}
                  {activeVariant && (
                    <span className={`text-xs font-semibold ms-2 ${activeVariant.stock > 0 ? "text-emerald-700" : "text-[#DC2626]"}`}>
                      {activeVariant.stock > 0
                        ? `${t.inStock} (${activeVariant.stock})`
                        : t.outOfStock}
                    </span>
                  )}
                </p>
                {isClothingCategory && sizeGuideRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B86B77] hover:underline"
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{locale === "ar" ? "دليل المقاسات بالوزن" : "Size Guide by Weight"}</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {availableSizesForColor.map((v) => {
                  const selected = v.size === selectedSize;
                  const disabled = v.stock <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedSize(v.size)}
                      className={`min-w-[54px] px-4 py-2.5 rounded-full border text-sm font-bold transition-colors ${
                        selected
                          ? "bg-[#18181B] text-white border-[#18181B]"
                          : "bg-white text-[#1C1917] border-[#E5D5CF] hover:border-[#B86B77]"
                      } ${disabled ? "opacity-40 line-through cursor-not-allowed" : ""}`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity + Total */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="inline-flex items-center rounded-full border border-[#E5D5CF] bg-[#FAF6F4]">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(1, quantity - 1);
                  setQuantity(next);
                  setSelectedPackQty(next);
                }}
                aria-label={locale === "ar" ? "إنقاص الكمية" : "Decrease quantity"}
                className="p-3 hover:text-[#B86B77]"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-4 text-base font-extrabold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(activeVariant?.stock || 50, quantity + 1);
                  setQuantity(next);
                  setSelectedPackQty(next);
                }}
                aria-label={locale === "ar" ? "زيادة الكمية" : "Increase quantity"}
                className="p-3 hover:text-[#B86B77]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="text-sm">
              <span className="text-[#6B6560]">{locale === "ar" ? "الإجمالي: " : "Total: "}</span>
              <span className="text-xl font-extrabold text-[#1C1917] tabular-nums">
                {formatEgp(packCalc.totalMinor, locale)}
              </span>
              {packCalc.savingsMinor > 0 && (
                <span className="ms-2 text-xs font-bold text-emerald-700 tabular-nums">
                  ({t.saveLabel} {formatEgp(packCalc.savingsMinor, locale)})
                </span>
              )}
            </div>
          </div>

          {/* Action CTAs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => doAdd(false)}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-45"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>{isOutOfStock ? t.outOfStock : t.addToCart}</span>
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => doAdd(true)}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#B86B77] text-white text-sm font-bold hover:bg-[#9B5460] transition-colors disabled:opacity-45"
            >
              <span>{t.buyNow}</span>
            </button>
          </div>

          {hasMessenger && (
            <a
              href={safeMessengerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full border border-[#18181B] text-[#18181B] text-sm font-bold hover:bg-[#18181B] hover:text-white transition-colors duration-200"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span>{locale === "ar" ? "تواصل معنا على ماسنجر" : "Message Us on Messenger"}</span>
            </a>
          )}

          {/* Trust & Care */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#F0E6E2] text-xs text-[#6B6560]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B86B77] shrink-0" aria-hidden="true" />
              <span>{locale === "ar" ? "معاينة قبل الدفع عند الاستلام" : "Inspect before payment (COD)"}</span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#B86B77] shrink-0" aria-hidden="true" />
              <span>{locale === "ar" ? "شحن سريع لجميع الـ 27 محافظة" : "Fast shipping across 27 governorates"}</span>
            </div>
          </div>

          {fabricCare && (
            <div className="p-4 rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2]">
              <h2 className="text-sm font-extrabold text-[#1C1917] mb-1">
                {locale === "ar" ? "تفاصيل الخامة والعناية" : "Fabric & Care"}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B6560] leading-relaxed">{fabricCare}</p>
            </div>
          )}
        </div>
      </div>

      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={locale === "ar" ? "دليل المقاسات بالوزن" : "Size Guide"}>
          <div className="fixed inset-0 bg-black/45" onClick={() => setSizeGuideOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-[#F0E6E2] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#1C1917]">
                {locale === "ar" ? "دليل المقاسات بالوزن" : "Size Guide by Weight"}
              </h3>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg hover:bg-[#FAF6F4]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#F0E6E2]">
              <table className="w-full text-sm text-start">
                <thead className="bg-[#FAF6F4] text-[#1C1917] text-xs font-extrabold">
                  <tr>
                    <th className="py-2.5 px-4 text-start">{locale === "ar" ? "المقاس" : "Size"}</th>
                    <th className="py-2.5 px-4 text-start">{locale === "ar" ? "الوزن المناسب" : "Recommended Weight"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E6E2]">
                  {sizeGuideRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-4 font-extrabold text-[#B86B77]">{row.size}</td>
                      <td className="py-2.5 px-4 font-semibold text-[#1C1917]">
                        {locale === "ar" ? row.weightAr : row.weightEn || row.weightAr}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[#6B6560]">
              {locale === "ar"
                ? "الأوزان تقريبية — لو وزنك بين مقاسين ننصح باختيار المقاس الأكبر لراحة أكثر."
                : "Weights are approximate — if between sizes, we recommend sizing up."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
