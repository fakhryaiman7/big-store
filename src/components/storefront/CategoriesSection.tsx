"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { sanitizeSafeHref, type Locale } from "@/lib/format";
import { UI_DICT } from "@/lib/dict";

export interface StorefrontCategoryItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  imageUrl: string | null;
  isComingSoon: boolean;
  comingSoonBadgeAr: string;
  comingSoonBadgeEn: string;
  productCount: number;
}

export default function CategoriesSection({
  categories,
  locale,
  messengerUrl,
}: {
  categories: StorefrontCategoryItem[];
  locale: Locale;
  messengerUrl: string;
}) {
  const [comingSoonCat, setComingSoonCat] = useState<StorefrontCategoryItem | null>(null);
  const t = UI_DICT[locale];
  const safeMessengerUrl = sanitizeSafeHref(messengerUrl, "");
  const hasMessenger = Boolean(safeMessengerUrl && /^https?:\/\//.test(safeMessengerUrl));

  return (
    <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
      <div className="text-center mb-10">
        <h2 className="text-2xl sm:text-4xl font-extrabold text-[#1C1917] text-balance">
          {t.categoriesHeading}
        </h2>
        <p className="text-sm sm:text-base text-[#6B6560] mt-2 max-w-xl mx-auto">
          {t.categoriesSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {categories.map((cat) => {
          const name = locale === "ar" ? cat.nameAr : cat.nameEn;
          const badge = locale === "ar" ? cat.comingSoonBadgeAr : cat.comingSoonBadgeEn;
          const cardContent = (
            <div className="group rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2] p-4 text-center transition-colors duration-200 hover:border-[#B86B77] h-full flex flex-col">
              <div className="relative aspect-square rounded-2xl overflow-hidden bg-white mb-3.5">
                <img
                  src={cat.imageUrl || "/seed/cat-mens-warmers.webp"}
                  alt={name}
                  width={360}
                  height={360}
                  loading="lazy"
                  className={`w-full h-full object-cover ${cat.isComingSoon ? "opacity-90" : ""}`}
                />
                {cat.isComingSoon && (
                  <span className="absolute top-3 start-3 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#B86B77] text-white text-xs font-bold">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    {badge}
                  </span>
                )}
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#1C1917] group-hover:text-[#B86B77] transition-colors duration-200">
                {name}
              </h3>
              <p className="text-xs text-[#6B6560] mt-1 tabular-nums">
                {cat.isComingSoon
                  ? locale === "ar"
                    ? "الإطلاق قريباً"
                    : "Launching soon"
                  : `${cat.productCount} ${t.productCount}`}
              </p>
            </div>
          );

          if (cat.isComingSoon) {
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setComingSoonCat(cat)}
                className="text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77] rounded-2xl"
              >
                {cardContent}
              </button>
            );
          }

          return (
            <Link
              key={cat.id}
              href={`/shop?category=${encodeURIComponent(cat.slug)}`}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77] rounded-2xl"
            >
              {cardContent}
            </Link>
          );
        })}
      </div>

      {comingSoonCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/45" onClick={() => setComingSoonCat(null)} />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl p-6 shadow-xl border border-[#F0E6E2] text-center">
            <button
              type="button"
              onClick={() => setComingSoonCat(null)}
              aria-label="Close"
              className="absolute top-3 end-3 p-1.5 rounded-full hover:bg-[#FAF6F4]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF4F1] text-[#B86B77] text-xs font-bold mb-3">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {locale === "ar" ? comingSoonCat.comingSoonBadgeAr : comingSoonCat.comingSoonBadgeEn}
            </span>
            <h3 className="text-xl font-extrabold text-[#1C1917] mb-2">
              {locale === "ar" ? comingSoonCat.nameAr : comingSoonCat.nameEn}
            </h3>
            <p className="text-sm text-[#6B6560] leading-relaxed mb-6">
              {t.comingSoonModalDesc}
            </p>
            {hasMessenger ? (
              <a
                href={safeMessengerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full py-3 px-6 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors duration-200"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>{t.comingSoonNotify}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setComingSoonCat(null)}
                className="w-full py-3 px-6 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors duration-200"
              >
                {locale === "ar" ? "حسناً" : "Got it"}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
