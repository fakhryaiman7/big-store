"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { formatSizeLabel, type Locale } from "@/lib/format";
import { UI_DICT } from "@/lib/dict";
import ProductCard, { type StorefrontProductCardData } from "./ProductCard";

interface CategoryOption {
  slug: string;
  nameAr: string;
  nameEn: string;
}

export default function CatalogClient({
  products,
  categories,
  sizes,
  locale,
  offersOnlyPage = false,
}: {
  products: StorefrontProductCardData[];
  categories: CategoryOption[];
  sizes: string[];
  locale: Locale;
  offersOnlyPage?: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const t = UI_DICT[locale];

  const activeCategory = params.get("category") || "";
  const activeSize = params.get("size") || "";
  const activeSort = params.get("sort") || "featured";
  const offersOnly = offersOnlyPage || params.get("offersOnly") === "true";

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (!value) next.delete(key);
    else next.set(key, value);
    const base = offersOnlyPage ? "/offers" : "/shop";
    const qs = next.toString();
    router.push(qs ? `${base}?${qs}` : base);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#F0E6E2] mb-8">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-extrabold text-[#1C1917]">
            {offersOnlyPage ? t.offersHeading : t.allProducts}
          </h1>
          <p className="text-sm text-[#6B6560] mt-1.5 tabular-nums">
            {products.length} {t.productCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B6560] me-1">
            <SlidersHorizontal className="w-4 h-4 text-[#B86B77]" aria-hidden="true" />
          </div>

          <label htmlFor="filter-cat" className="sr-only">
            {t.filterCategory}
          </label>
          <select
            id="filter-cat"
            value={activeCategory}
            onChange={(e) => updateFilter("category", e.target.value)}
            className="rounded-full border border-[#E5D5CF] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
          >
            <option value="">{locale === "ar" ? "كل الأقسام" : "All Categories"}</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {locale === "ar" ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>

          <label htmlFor="filter-size" className="sr-only">
            {t.filterSize}
          </label>
          <select
            id="filter-size"
            value={activeSize}
            onChange={(e) => updateFilter("size", e.target.value)}
            className="rounded-full border border-[#E5D5CF] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
          >
            <option value="">{locale === "ar" ? "كل المقاسات" : "All Sizes"}</option>
            {sizes.map((s) => (
              <option key={s} value={s}>
                {formatSizeLabel(s, locale)}
              </option>
            ))}
          </select>

          {!offersOnlyPage && (
            <button
              type="button"
              onClick={() => updateFilter("offersOnly", offersOnly ? "" : "true")}
              className={`rounded-full px-4 py-2 text-xs sm:text-sm font-bold border transition-colors ${
                offersOnly
                  ? "bg-[#DC2626] border-[#DC2626] text-white"
                  : "bg-white border-[#E5D5CF] text-[#1C1917] hover:border-[#B86B77]"
              }`}
            >
              {t.filterOffersOnly}
            </button>
          )}

          <label htmlFor="filter-sort" className="sr-only">
            {t.sortBy}
          </label>
          <select
            id="filter-sort"
            value={activeSort}
            onChange={(e) => updateFilter("sort", e.target.value)}
            className="rounded-full border border-[#E5D5CF] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
          >
            <option value="featured">{t.sortFeatured}</option>
            <option value="price_asc">{t.sortPriceAsc}</option>
            <option value="price_desc">{t.sortPriceDesc}</option>
            <option value="discount">{t.sortDiscount}</option>
            <option value="newest">{t.sortNewest}</option>
          </select>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2]">
          <p className="text-lg font-bold text-[#1C1917] mb-2">
            {locale === "ar" ? "لا توجد منتجات مطابقة للفلاتر الحالية" : "No products match your filters"}
          </p>
          <button
            type="button"
            onClick={() => router.push(offersOnlyPage ? "/offers" : "/shop")}
            className="mt-3 px-6 py-2.5 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
          >
            {locale === "ar" ? "إعادة ضبط الفلاتر" : "Reset Filters"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}
