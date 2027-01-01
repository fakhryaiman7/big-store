"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ShoppingBag, X } from "lucide-react";
import { calcDiscountPercent, formatEgp, type Locale } from "@/lib/format";
import { UI_DICT } from "@/lib/dict";
import { useCart } from "./CartContext";
import type { PackTierInput } from "@/lib/pricing";

export interface StorefrontProductCardData {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  priceMinor: number;
  compareAtPriceMinor: number | null;
  images: Array<{ url: string; altAr: string; altEn: string }>;
  variants: Array<{
    id: string;
    size: string;
    colorNameAr: string;
    colorNameEn: string;
    colorHex: string;
    stock: number;
  }>;
  packTiers: PackTierInput[];
}

export default function ProductCard({
  product,
  locale,
}: {
  product: StorefrontProductCardData;
  locale: Locale;
}) {
  const { addItem } = useCart();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.variants.find((v) => v.stock > 0)?.id ?? product.variants[0]?.id ?? ""
  );
  const t = UI_DICT[locale];
  const discount = calcDiscountPercent(product.priceMinor, product.compareAtPriceMinor);
  const primaryImg = product.images[0]?.url || "/seed/cat-mens-warmers.webp";
  const title = locale === "ar" ? product.titleAr : product.titleEn;

  const uniqueColors = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ hex: string; name: string }> = [];
    for (const v of product.variants) {
      if (!seen.has(v.colorHex)) {
        seen.add(v.colorHex);
        out.push({ hex: v.colorHex, name: locale === "ar" ? v.colorNameAr : v.colorNameEn });
      }
    }
    return out;
  }, [product.variants, locale]);

  const sizeCount = useMemo(() => new Set(product.variants.map((v) => v.size)).size, [product.variants]);

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    if (product.variants.length > 1) {
      setPickerOpen(true);
      return;
    }
    const v = product.variants[0];
    addItem({
      productId: product.id,
      slug: product.slug,
      variantId: v?.id ?? null,
      titleAr: product.titleAr,
      titleEn: product.titleEn,
      size: v?.size ?? "ONE_SIZE",
      colorNameAr: v?.colorNameAr ?? "أساسي",
      colorNameEn: v?.colorNameEn ?? "Default",
      imageUrl: primaryImg,
      unitPriceMinor: product.priceMinor,
      compareAtPriceMinor: product.compareAtPriceMinor,
      quantity: 1,
      maxStock: v?.stock ?? 20,
      packTiers: product.packTiers,
    });
  }

  function confirmVariantAdd() {
    const v = product.variants.find((x) => x.id === selectedVariantId);
    if (!v || v.stock <= 0) return;
    addItem({
      productId: product.id,
      slug: product.slug,
      variantId: v.id,
      titleAr: product.titleAr,
      titleEn: product.titleEn,
      size: v.size,
      colorNameAr: v.colorNameAr,
      colorNameEn: v.colorNameEn,
      imageUrl: primaryImg,
      unitPriceMinor: product.priceMinor,
      compareAtPriceMinor: product.compareAtPriceMinor,
      quantity: 1,
      maxStock: v.stock,
      packTiers: product.packTiers,
    });
    setPickerOpen(false);
  }

  return (
    <>
      <article className="group rounded-2xl bg-white border border-[#F0E6E2] overflow-hidden flex flex-col transition-shadow duration-200 hover:shadow-md">
        <div className="relative aspect-square bg-[#FAF6F4] overflow-hidden">
          <Link href={`/product/${product.slug}`} className="block w-full h-full">
            <img
              src={primaryImg}
              alt={title}
              width={400}
              height={400}
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </Link>

          {discount > 0 && (
            <span className="absolute top-3 start-3 px-2.5 py-1 rounded-full bg-[#DC2626] text-white text-[11px] font-bold tabular-nums">
              {t.saveLabel} {discount}%
            </span>
          )}

          {product.packTiers.length > 0 && (
            <span className="absolute bottom-3 start-3 px-2.5 py-1 rounded-full bg-[#18181B] text-white text-[11px] font-semibold">
              {locale === "ar" ? "عرض باقات الجملة" : "Bundle Deals"}
            </span>
          )}
        </div>

        <div className="p-4 flex flex-col flex-1">
          {uniqueColors.length > 0 && (
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                {uniqueColors.slice(0, 4).map((c) => (
                  <span
                    key={c.hex}
                    title={c.name}
                    className="w-3.5 h-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <span className="text-[11px] text-[#6B6560] tabular-nums">
                {sizeCount} {locale === "ar" ? "مقاسات" : "sizes"}
              </span>
            </div>
          )}

          <Link
            href={`/product/${product.slug}`}
            className="text-sm sm:text-[15px] font-bold text-[#1C1917] line-clamp-2 hover:text-[#B86B77] transition-colors duration-200 mb-2 min-h-[2.6em]"
          >
            {title}
          </Link>

          <div className="mt-auto pt-2 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums min-w-0">
              <span className="text-sm sm:text-base font-extrabold text-[#1C1917] whitespace-nowrap">
                {formatEgp(product.priceMinor, locale)}
              </span>
              {product.compareAtPriceMinor && product.compareAtPriceMinor > product.priceMinor && (
                <span className="text-xs text-[#6B6560] line-through whitespace-nowrap">
                  {formatEgp(product.compareAtPriceMinor, locale)}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`${t.quickAdd}: ${title}`}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#18181B] text-white hover:bg-[#B86B77] transition-colors duration-200 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>

      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/45" onClick={() => setPickerOpen(false)} />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-2xl p-4 shadow-xl border border-[#F0E6E2] overscroll-contain">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#1C1917]">{title}</h3>
                <p className="text-xs text-[#6B6560] mt-0.5">
                  {locale === "ar" ? "اختر المقاس واللون" : "Select size & color"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-full hover:bg-[#FAF6F4]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto mb-4">
              {product.variants.map((v) => {
                const disabled = v.stock <= 0;
                const selected = v.id === selectedVariantId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-sm transition-colors duration-200 ${
                      selected
                        ? "border-[#18181B] bg-[#FAF6F4] font-bold"
                        : "border-[#F0E6E2] hover:border-[#B86B77]"
                    } ${disabled ? "opacity-45 cursor-not-allowed line-through" : ""}`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      <span>
                        {v.size} — {locale === "ar" ? v.colorNameAr : v.colorNameEn}
                      </span>
                    </span>
                    <span className="text-xs text-[#6B6560] tabular-nums">
                      {disabled ? t.outOfStock : `${v.stock}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={confirmVariantAdd}
              className="w-full py-3 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors duration-200"
            >
              {t.addToCart} — {formatEgp(product.priceMinor, locale)}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
