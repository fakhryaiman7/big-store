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
  ChevronDown,
} from "lucide-react";
import { calcDiscountPercent, formatEgp, formatSizeLabel, OFFICIAL_SIZE_PRESETS, sanitizeSafeHref, type Locale } from "@/lib/format";
import { calculateProductLinesTotal, type PackTierInput } from "@/lib/pricing";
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
      priceMinor?: number | null;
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
  const { addItem, closeCart } = useCart();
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
  const availableSizes = useMemo(() => {
    const map = new Map<
      string,
      { size: string; hasStock: boolean; priceMinor: number | null }
    >();
    for (const v of product.variants) {
      const existing = map.get(v.size);
      if (existing) {
        if (v.stock > 0) existing.hasStock = true;
      } else {
        map.set(v.size, {
          size: v.size,
          hasStock: v.stock > 0,
          priceMinor: v.priceMinor ?? null,
        });
      }
    }
    const order = new Map<string, number>(
      OFFICIAL_SIZE_PRESETS.map((sz, i) => [sz, i])
    );
    return Array.from(map.values()).sort((a, b) => {
      const oa = order.get(a.size) ?? 999;
      const ob = order.get(b.size) ?? 999;
      if (oa !== ob) return oa - ob;
      return a.size.localeCompare(b.size);
    });
  }, [product.variants]);

  const initialVariant = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [selectedSize, setSelectedSize] = useState<string>(initialVariant?.size ?? "");
  const [selectedColor, setSelectedColor] = useState<string>(initialVariant?.colorNameAr ?? "");
  const [quantity, setQuantity] = useState<number>(1);
  const [selectedPackTierId, setSelectedPackTierId] = useState<string | null>(null);
  const [packSelections, setPackSelections] = useState<Array<{ colorNameAr: string; size: string }>>([]);

  const availableColorsForSize = useMemo(() => {
    const list = product.variants.filter((v) => !selectedSize || v.size === selectedSize);
    const seen = new Set<string>();
    return list.filter((v) => {
      if (seen.has(v.colorNameAr)) return false;
      seen.add(v.colorNameAr);
      return true;
    });
  }, [product.variants, selectedSize]);

  const activeVariant = useMemo(() => {
    return (
      product.variants.find((v) => v.size === selectedSize && v.colorNameAr === selectedColor) ??
      availableColorsForSize.find((v) => v.stock > 0) ??
      availableColorsForSize[0] ??
      null
    );
  }, [product.variants, selectedSize, selectedColor, availableColorsForSize]);

  const activePackTier = useMemo(() => {
    if (!selectedPackTierId) return null;
    return product.packTiers.find((tier) => tier.id === selectedPackTierId) ?? null;
  }, [product.packTiers, selectedPackTierId]);

  const isMultiPackMode = Boolean(
    activePackTier && activePackTier.minQuantity > 1 && product.variants.length > 0
  );

  const effectiveQuantity = isMultiPackMode && activePackTier ? activePackTier.minQuantity : quantity;
  const activeUnitPriceMinor = activeVariant?.priceMinor ?? product.priceMinor;

  const packCalc = useMemo(() => {
    const tiers: PackTierInput[] = product.packTiers;
    if (isMultiPackMode && packSelections.length > 0) {
      const lines = packSelections.map((row) => {
        const matched = product.variants.find(
          (v) => v.colorNameAr === row.colorNameAr && v.size === row.size
        );
        return {
          unitPriceMinor: matched?.priceMinor ?? product.priceMinor,
          quantity: 1,
        };
      });
      return calculateProductLinesTotal(product.priceMinor, lines, tiers);
    }
    return calculateProductLinesTotal(
      product.priceMinor,
      [{ unitPriceMinor: activeUnitPriceMinor, quantity: effectiveQuantity }],
      tiers
    );
  }, [product.priceMinor, product.variants, product.packTiers, isMultiPackMode, packSelections, activeUnitPriceMinor, effectiveQuantity]);

  const packStockError = useMemo(() => {
    if (!isMultiPackMode || !activePackTier) return "";
    if (packSelections.length !== activePackTier.minQuantity) {
      return locale === "ar"
        ? "يرجى اختيار المقاس واللون لكل قطعة في العرض"
        : "Please choose a color and size for every piece in the bundle";
    }
    const counts = new Map<string, number>();
    for (const row of packSelections) {
      const matched = product.variants.find(
        (v) => v.colorNameAr === row.colorNameAr && v.size === row.size
      );
      if (!matched) {
        return locale === "ar"
          ? "أحد المقاسات أو الألوان المختارة غير متاح"
          : "One of the selected color/size combinations is unavailable";
      }
      if (matched.stock <= 0) {
        return locale === "ar"
          ? `المخزون المتاح من ${matched.colorNameAr} (${matched.size}) هو 0 فقط — اختر لون أو مقاس آخر لإحدى القطع`
          : `Only 0 left for ${matched.colorNameEn} (${matched.size}) — choose another color or size for one of the pieces`;
      }
      counts.set(matched.id, (counts.get(matched.id) ?? 0) + 1);
    }
    for (const [variantId, requested] of counts.entries()) {
      const v = product.variants.find((item) => item.id === variantId);
      if (v && requested > v.stock) {
        return locale === "ar"
          ? `المخزون المتاح من ${v.colorNameAr} (${v.size}) هو ${v.stock} فقط — اختر لون أو مقاس آخر لإحدى القطع`
          : `Only ${v.stock} left for ${v.colorNameEn} (${v.size}) — choose another color or size for one of the pieces`;
      }
    }
    return "";
  }, [isMultiPackMode, activePackTier, packSelections, product.variants, locale]);

  const discount = calcDiscountPercent(activeUnitPriceMinor, product.compareAtPriceMinor);
  const title = locale === "ar" ? product.titleAr : product.titleEn;
  const description = locale === "ar" ? product.descriptionAr : product.descriptionEn;
  const fabricCare = locale === "ar" ? product.fabricCareAr : product.fabricCareEn;
  const images = product.images.length > 0 ? product.images : [{ id: "fb", url: "/seed/cat-mens-warmers.webp", altAr: title, altEn: title }];
  const currentImg = images[activeImageIdx] ?? images[0];
  const isOutOfStock = activeVariant ? activeVariant.stock <= 0 : false;
  const canSubmit = isMultiPackMode
    ? !packStockError && Boolean(activePackTier && packSelections.length === activePackTier.minQuantity)
    : !isOutOfStock;

  function handleSelectSize(size: string) {
    setSelectedSize(size);
    const matches = product.variants.filter((v) => v.size === size);
    const sameColor = matches.find((v) => v.colorNameAr === selectedColor && v.stock > 0);
    if (sameColor) return;
    const firstAvail = matches.find((v) => v.stock > 0) ?? matches[0];
    if (firstAvail) setSelectedColor(firstAvail.colorNameAr);
  }

  function handleSelectColor(colorAr: string) {
    setSelectedColor(colorAr);
  }

  function handleSelectSingleMode() {
    setSelectedPackTierId(null);
    setPackSelections([]);
    setQuantity(1);
  }

  function handleSelectPackTier(tier: ProductDetailProps["product"]["packTiers"][number]) {
    setSelectedPackTierId(tier.id);
    setQuantity(tier.minQuantity);
    if (product.variants.length === 0) {
      setPackSelections([]);
      return;
    }

    const count = tier.minQuantity;
    const rows: Array<{ colorNameAr: string; size: string }> = [];

    if (activeVariant && activeVariant.stock >= count) {
      for (let i = 0; i < count; i++) {
        rows.push({ colorNameAr: activeVariant.colorNameAr, size: activeVariant.size });
      }
    } else {
      const remaining = new Map<string, number>();
      for (const v of product.variants) {
        remaining.set(v.id, Math.max(0, v.stock));
      }

      if (activeVariant && (remaining.get(activeVariant.id) ?? 0) > 0) {
        const take = Math.min(count, remaining.get(activeVariant.id) ?? 0);
        for (let i = 0; i < take; i++) {
          rows.push({ colorNameAr: activeVariant.colorNameAr, size: activeVariant.size });
        }
        remaining.set(activeVariant.id, (remaining.get(activeVariant.id) ?? 0) - take);
      }

      for (const v of product.variants) {
        while (rows.length < count && (remaining.get(v.id) ?? 0) > 0) {
          rows.push({ colorNameAr: v.colorNameAr, size: v.size });
          remaining.set(v.id, (remaining.get(v.id) ?? 0) - 1);
        }
        if (rows.length >= count) break;
      }

      const fallbackColor = activeVariant?.colorNameAr ?? initialVariant?.colorNameAr ?? "";
      const fallbackSize = activeVariant?.size ?? initialVariant?.size ?? "";
      while (rows.length < count) {
        rows.push({ colorNameAr: fallbackColor, size: fallbackSize });
      }
    }

    setPackSelections(rows);
  }

  function handlePackRowSizeChange(index: number, size: string) {
    setPackSelections((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const matches = product.variants.filter((v) => v.size === size);
        const sameColor = matches.find((v) => v.colorNameAr === row.colorNameAr && v.stock > 0);
        if (sameColor) {
          return { size, colorNameAr: sameColor.colorNameAr };
        }
        const firstAvail = matches.find((v) => v.stock > 0) ?? matches[0];
        return { size, colorNameAr: firstAvail?.colorNameAr ?? "" };
      })
    );
  }

  function handlePackRowColorChange(index: number, colorNameAr: string) {
    setPackSelections((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, colorNameAr } : row))
    );
  }

  function handleApplyFirstToAll() {
    setPackSelections((prev) => {
      if (prev.length === 0) return prev;
      const first = prev[0];
      return prev.map(() => ({ colorNameAr: first.colorNameAr, size: first.size }));
    });
  }

  function doAdd(goCheckout = false) {
    if (isMultiPackMode) {
      if (!canSubmit) return;
      const grouped = new Map<
        string,
        { variant: ProductDetailProps["product"]["variants"][number]; count: number }
      >();
      for (const row of packSelections) {
        const matched = product.variants.find(
          (v) => v.colorNameAr === row.colorNameAr && v.size === row.size
        );
        if (!matched) continue;
        const existing = grouped.get(matched.id);
        if (existing) {
          existing.count += 1;
        } else {
          grouped.set(matched.id, { variant: matched, count: 1 });
        }
      }
      for (const { variant, count } of grouped.values()) {
        addItem({
          productId: product.id,
          slug: product.slug,
          variantId: variant.id,
          titleAr: product.titleAr,
          titleEn: product.titleEn,
          size: variant.size,
          colorNameAr: variant.colorNameAr,
          colorNameEn: variant.colorNameEn,
          imageUrl: images[0].url,
          unitPriceMinor: variant.priceMinor ?? product.priceMinor,
          basePriceMinor: product.priceMinor,
          compareAtPriceMinor: product.compareAtPriceMinor,
          quantity: count,
          maxStock: variant.stock,
          packTiers: product.packTiers,
        });
      }
      if (goCheckout) {
        closeCart();
        router.push("/checkout");
      }
      return;
    }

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
      unitPriceMinor: activeUnitPriceMinor,
      basePriceMinor: product.priceMinor,
      compareAtPriceMinor: product.compareAtPriceMinor,
      quantity,
      maxStock: activeVariant?.stock ?? 50,
      packTiers: product.packTiers,
    });
    if (goCheckout) {
      closeCart();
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
            <span className="text-3xl font-extrabold text-[#1C1917]" data-testid="product-active-price">
              {formatEgp(activeUnitPriceMinor, locale)}
            </span>
            {product.compareAtPriceMinor && product.compareAtPriceMinor > activeUnitPriceMinor && (
              <>
                <span className="text-lg text-[#6B6560] line-through">
                  {formatEgp(product.compareAtPriceMinor, locale)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FDF4F1] text-[#DC2626] text-xs font-bold">
                  {t.saveLabel} {formatEgp(product.compareAtPriceMinor - activeUnitPriceMinor, locale)}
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
                  onClick={handleSelectSingleMode}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm transition-colors ${
                    selectedPackTierId === null
                      ? "bg-white border-[#18181B] font-bold shadow-xs"
                      : "bg-white/70 border-[#E5D5CF] hover:border-[#B86B77]"
                  }`}
                >
                  <span>{locale === "ar" ? "قطعة واحدة" : "Single Piece (1 pc)"}</span>
                  <span className="tabular-nums font-bold">{formatEgp(product.priceMinor, locale)}</span>
                </button>
                {product.packTiers.map((tier) => {
                  const savings = Math.max(0, product.priceMinor * tier.minQuantity - tier.packPriceMinor);
                  const active = selectedPackTierId === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => handleSelectPackTier(tier)}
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

          {isMultiPackMode && activePackTier ? (
            <div className="rounded-2xl bg-white border border-[#E5D5CF] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-[#1C1917]">
                  {locale === "ar"
                    ? `اختر المقاس واللون لكل قطعة (${activePackTier.minQuantity} قطع)`
                    : `Choose color & size for each piece (${activePackTier.minQuantity} pcs)`}
                </p>
                <div className="flex flex-wrap items-center gap-3">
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
                  <button
                    type="button"
                    onClick={handleApplyFirstToAll}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FAF6F4] border border-[#E5D5CF] text-xs font-bold text-[#1C1917] hover:border-[#B86B77] hover:text-[#B86B77] transition-colors"
                  >
                    <span>{locale === "ar" ? "نفس المقاس واللون للكل" : "Same color & size for all"}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {packSelections.map((row, idx) => {
                  const rowColorVariants = product.variants.filter((v) => v.size === row.size);
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 p-2.5 rounded-xl bg-[#FAF6F4] border border-[#F0E6E2]"
                    >
                      <span className="sm:col-span-3 text-xs font-extrabold text-[#1C1917] px-1">
                        {locale === "ar" ? `القطعة ${idx + 1}` : `Piece ${idx + 1}`}
                      </span>

                      <div className="sm:col-span-4 relative">
                        <select
                          aria-label={locale === "ar" ? `مقاس القطعة ${idx + 1}` : `Piece ${idx + 1} size`}
                          value={row.size}
                          onChange={(e) => handlePackRowSizeChange(idx, e.target.value)}
                          className="w-full appearance-none rounded-lg border border-[#E5D5CF] bg-white ps-3 pe-8 py-2 text-xs font-bold text-[#1C1917] focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/20"
                        >
                          {availableSizes.map((sz) => (
                            <option key={sz.size} value={sz.size} disabled={!sz.hasStock}>
                              {formatSizeLabel(sz.size, locale)}
                              {sz.priceMinor && sz.priceMinor !== product.priceMinor
                                ? ` (${formatEgp(sz.priceMinor, locale)})`
                                : ""}
                              {!sz.hasStock ? (locale === "ar" ? " (نفد)" : " (Out)") : ""}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-3.5 h-3.5 text-[#6B6560] pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="sm:col-span-5 relative">
                        <select
                          aria-label={locale === "ar" ? `لون القطعة ${idx + 1}` : `Piece ${idx + 1} color`}
                          value={row.colorNameAr}
                          onChange={(e) => handlePackRowColorChange(idx, e.target.value)}
                          className="w-full appearance-none rounded-lg border border-[#E5D5CF] bg-white ps-3 pe-8 py-2 text-xs font-bold text-[#1C1917] focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/20"
                        >
                          {rowColorVariants.map((v) => (
                            <option key={v.id} value={v.colorNameAr} disabled={v.stock <= 0}>
                              {locale === "ar" ? v.colorNameAr : v.colorNameEn}
                              {v.stock <= 0
                                ? locale === "ar"
                                  ? " (نفد)"
                                  : " (Out)"
                                : ` (${v.stock})`}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-3.5 h-3.5 text-[#6B6560] pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {packStockError && (
                <p
                  role="alert"
                  className="text-xs font-bold text-[#DC2626] bg-red-50 border border-red-200 rounded-xl px-3 py-2"
                >
                  {packStockError}
                </p>
              )}
            </div>
          ) : (
            <>
              {/* Sizes (First — filters colors below and updates variant price) */}
              {availableSizes.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#1C1917]">
                      {locale === "ar" ? "المقاس:" : "Size:"}{" "}
                      <span className="text-[#6B6560] font-semibold">
                        {formatSizeLabel(selectedSize, locale)}
                      </span>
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
                    {availableSizes.map((sz) => {
                      const selected = sz.size === selectedSize;
                      const disabled = !sz.hasStock;
                      return (
                        <button
                          key={sz.size}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleSelectSize(sz.size)}
                          className={`min-w-[54px] px-4 py-2.5 rounded-full border text-sm font-bold transition-colors ${
                            selected
                              ? "bg-[#18181B] text-white border-[#18181B]"
                              : "bg-white text-[#1C1917] border-[#E5D5CF] hover:border-[#B86B77]"
                          } ${disabled ? "opacity-40 line-through cursor-not-allowed" : ""}`}
                        >
                          {formatSizeLabel(sz.size, locale)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Colors (Dynamically filtered to selected size) */}
              {availableColorsForSize.length > 0 && (
                <div className="space-y-2.5" data-testid="colors-for-size">
                  <p className="text-sm font-bold text-[#1C1917]">
                    {locale === "ar" ? "اللون:" : "Color:"}{" "}
                    <span className="text-[#6B6560] font-semibold">
                      {locale === "ar"
                        ? selectedColor
                        : availableColorsForSize.find((c) => c.colorNameAr === selectedColor)?.colorNameEn || selectedColor}
                    </span>
                    {activeVariant && (
                      <span className={`text-xs font-semibold ms-2 ${activeVariant.stock > 0 ? "text-emerald-700" : "text-[#DC2626]"}`}>
                        {activeVariant.stock > 0
                          ? `${t.inStock} (${activeVariant.stock})`
                          : t.outOfStock}
                      </span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {availableColorsForSize.map((v) => {
                      const selected = v.colorNameAr === selectedColor;
                      const disabled = v.stock <= 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleSelectColor(v.colorNameAr)}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold transition-colors ${
                            selected
                              ? "border-[#18181B] bg-[#FAF6F4] ring-1 ring-[#18181B]"
                              : "border-[#E5D5CF] bg-white hover:border-[#B86B77]"
                          } ${disabled ? "opacity-40 line-through cursor-not-allowed" : ""}`}
                        >
                          <span
                            className="w-4 h-4 rounded-full border border-black/15"
                            style={{ backgroundColor: v.colorHex }}
                          />
                          <span>{locale === "ar" ? v.colorNameAr : v.colorNameEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Quantity + Total */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            {!isMultiPackMode && (
              <div className="inline-flex items-center rounded-full border border-[#E5D5CF] bg-[#FAF6F4]">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(1, quantity - 1);
                    setQuantity(next);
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
                  }}
                  aria-label={locale === "ar" ? "زيادة الكمية" : "Increase quantity"}
                  className="p-3 hover:text-[#B86B77]"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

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
              disabled={!canSubmit}
              onClick={() => doAdd(false)}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-45"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>
                {!canSubmit && !isMultiPackMode
                  ? t.outOfStock
                  : isMultiPackMode
                    ? locale === "ar"
                      ? "أضف العرض للسلة"
                      : "Add Bundle to Cart"
                    : t.addToCart}
              </span>
            </button>

            <button
              type="button"
              disabled={!canSubmit}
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
              <span>{locale === "ar" ? "شحن لجميع محافظات مصر" : "Shipping across Egypt"}</span>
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
                      <td className="py-2.5 px-4 font-extrabold text-[#B86B77]">
                        {formatSizeLabel(row.size, locale)}
                      </td>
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
