import Link from "next/link";
import { ArrowLeft, ArrowRight, Sparkles, ShieldCheck, Truck, Tag, Package, Clock, Star } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSiteSettings, type TrustStripItem } from "@/lib/cms";
import { getLocale, UI_DICT } from "@/lib/i18n";
import { sanitizeSafeHref } from "@/lib/format";
import { PUBLIC_PRODUCT_SELECT, PUBLIC_VARIANT_SELECT } from "@/lib/public-selects";
import CategoriesSection from "@/components/storefront/CategoriesSection";
import ProductCard from "@/components/storefront/ProductCard";

export const dynamic = "force-dynamic";

function TrustIcon({ name }: { name: TrustStripItem["icon"] }) {
  switch (name) {
    case "shield":
      return <ShieldCheck className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />;
    case "truck":
      return <Truck className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />;
    case "tag":
      return <Tag className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />;
    case "package":
      return <Package className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />;
    case "clock":
      return <Clock className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />;
    default:
      return <Sparkles className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />;
  }
}

export default async function HomePage() {
  const [locale, settings, categories, bestsellers, approvedReviews] = await Promise.all([
    getLocale(),
    getSiteSettings(),
    prisma.category.findMany({
      where: { isVisible: true },
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        category: { isVisible: true, isComingSoon: false },
      },
      orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }],
      take: 8,
      select: {
        ...PUBLIC_PRODUCT_SELECT,
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        variants: { orderBy: { sku: "asc" }, select: PUBLIC_VARIANT_SELECT },
        packTiers: { where: { isActive: true }, orderBy: { minQuantity: "asc" } },
      },
    }),
    prisma.review.findMany({
      where: { isApproved: true },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        customerName: true,
        rating: true,
        comment: true,
        screenshotUrl: true,
      },
    }),
  ]);

  const t = UI_DICT[locale];
  const ArrowIcon = locale === "ar" ? ArrowLeft : ArrowRight;
  const hero = settings.hero;
  const promo = settings.promoBanner;

  return (
    <div>
      {/* 1. Full-Bleed Desktop Hero + Clean Stacked Mobile Hero */}
      <section className="relative w-full lg:min-h-[640px] overflow-hidden bg-[#FDF3EE] border-b border-[#F0E6E2] flex flex-col lg:flex-row lg:items-center">
        {/* Desktop Full-Bleed Background Image */}
        <img
          src={hero.imageUrl || "/seed/hero-editorial.webp"}
          alt={locale === "ar" ? hero.headlineLine1Ar : hero.headlineLine1En}
          width={1600}
          height={900}
          fetchPriority="high"
          className={`hidden lg:block absolute inset-0 w-full h-full object-cover ${
            locale === "ar" ? "object-left" : "object-right"
          }`}
        />

        {/* Mobile Top Framed Image (zero text over face) */}
        <div className="lg:hidden relative w-full h-[300px] sm:h-[360px] overflow-hidden shrink-0">
          <img
            src={hero.imageUrl || "/seed/hero-editorial.webp"}
            alt={locale === "ar" ? hero.headlineLine1Ar : hero.headlineLine1En}
            width={900}
            height={675}
            fetchPriority="high"
            className="w-full h-full object-cover object-[22%_20%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FDF3EE] via-transparent to-transparent"
          />
        </div>

        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-6 pb-12 lg:py-16">
          <div className="max-w-xl relative z-10 space-y-5 lg:space-y-6 text-start">
            <h1 className="text-3xl leading-tight lg:text-5xl lg:leading-[1.2] font-extrabold tracking-tight text-[#1C1917] text-balance">
              <span className="block">
                {locale === "ar" ? hero.headlineLine1Ar : hero.headlineLine1En}
              </span>
              <span className="block text-[#B86B77] mt-1.5">
                {locale === "ar" ? hero.headlineLine2Ar : hero.headlineLine2En}
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#6B6560] leading-relaxed max-w-xl">
              {locale === "ar" ? hero.subtitleAr : hero.subtitleEn}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={sanitizeSafeHref(hero.primaryCtaHref, "/shop")}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#18181B] text-white text-sm sm:text-base font-bold hover:bg-[#B86B77] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
              >
                <span>{locale === "ar" ? hero.primaryCtaTextAr : hero.primaryCtaTextEn}</span>
                <ArrowIcon className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                href={sanitizeSafeHref(hero.secondaryCtaHref, "/offers")}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-[#1C1917] border border-[#E5D5CF] text-sm sm:text-base font-bold hover:border-[#B86B77] hover:text-[#B86B77] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
              >
                {locale === "ar" ? hero.secondaryCtaTextAr : hero.secondaryCtaTextEn}
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#EBD8D1]">
              {hero.trustItems.slice(0, 3).map((item, idx) => (
                <div key={idx} className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-white/95 border border-[#F0E6E2] flex items-center justify-center shrink-0">
                    <TrustIcon name={item.icon} />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#1C1917]">
                      {locale === "ar" ? item.titleAr : item.titleEn}
                    </p>
                    <p className="text-[11px] text-[#6B6560] mt-0.5">
                      {locale === "ar" ? item.subtitleAr : item.subtitleEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop By Categories */}
      <CategoriesSection
        locale={locale}
        messengerUrl={settings.contact.messengerUrl}
        categories={categories.map((c) => ({
          id: c.id,
          slug: c.slug,
          nameAr: c.nameAr,
          nameEn: c.nameEn,
          imageUrl: c.imageUrl,
          isComingSoon: c.isComingSoon,
          comingSoonBadgeAr: c.comingSoonBadgeAr,
          comingSoonBadgeEn: c.comingSoonBadgeEn,
          productCount: c._count.products,
        }))}
      />

      {/* 3. Mid-Page Promo Banner */}
      {promo.enabled && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="hero-gradient rounded-2xl border border-[#F0E6E2] p-6 sm:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917] leading-tight">
                  <span className="block">
                    {locale === "ar" ? promo.headlineLine1Ar : promo.headlineLine1En}
                  </span>
                  <span className="block text-[#B86B77] mt-1">
                    {locale === "ar" ? promo.headlineLine2Ar : promo.headlineLine2En}
                  </span>
                </h2>
                <p className="text-sm sm:text-base text-[#6B6560] leading-relaxed">
                  {locale === "ar" ? promo.descriptionAr : promo.descriptionEn}
                </p>
                <div className="pt-2">
                  <Link
                    href={sanitizeSafeHref(promo.ctaHref, "/offers")}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors duration-200"
                  >
                    <span>{locale === "ar" ? promo.ctaTextAr : promo.ctaTextEn}</span>
                    <ArrowIcon className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-4">
                <div className="rounded-2xl overflow-hidden bg-white shadow-sm aspect-[5/4] border border-[#F0E6E2]">
                  <img
                    src={promo.imageUrl || "/seed/promo-bundle.webp"}
                    alt={locale === "ar" ? promo.headlineLine1Ar : promo.headlineLine1En}
                    width={600}
                    height={480}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-3 flex lg:flex-col gap-4 justify-center">
                <div className="flex-1 bg-white rounded-2xl p-4 text-center border border-[#F0E6E2]">
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#1C1917] tabular-nums">
                    {promo.stat1Value}
                  </p>
                  <p className="text-xs font-semibold text-[#6B6560] mt-1">
                    {locale === "ar" ? promo.stat1LabelAr : promo.stat1LabelEn}
                  </p>
                </div>
                <div className="flex-1 bg-white rounded-2xl p-4 text-center border border-[#F0E6E2]">
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#B86B77] tabular-nums">
                    {promo.stat2Value}
                  </p>
                  <p className="text-xs font-semibold text-[#6B6560] mt-1">
                    {locale === "ar" ? promo.stat2LabelAr : promo.stat2LabelEn}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. Our Bestsellers Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#1C1917]">
              {t.bestsellersHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#6B6560] mt-1.5">
              {t.bestsellersSubtitle}
            </p>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-[#18181B] text-sm font-bold text-[#18181B] hover:bg-[#18181B] hover:text-white transition-colors duration-200"
          >
            <span>{t.viewAll}</span>
            <ArrowIcon className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {bestsellers.map((product) => (
            <ProductCard key={product.id} product={product} locale={locale} />
          ))}
        </div>
      </section>

      {/* 5. Verified Customer Reviews (Only renders when at least 1 approved review exists) */}
      {approvedReviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 lg:pb-20">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#1C1917]">
              {locale === "ar" ? "آراء عملائنا" : "Customer Reviews"}
            </h2>
            <p className="text-sm sm:text-base text-[#6B6560] mt-2">
              {locale === "ar"
                ? "تقييمات ومحادثات حقيقية من عملاء استلموا طلباتهم من بيج ستور"
                : "Verified reviews and real customer feedback from BIG STORE buyers"}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {approvedReviews.map((r) => (
              <article
                key={r.id}
                className="rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2] p-4 space-y-3"
              >
                {r.screenshotUrl && (
                  <img
                    src={r.screenshotUrl}
                    alt={r.customerName}
                    width={420}
                    height={300}
                    loading="lazy"
                    className="w-full h-52 object-cover rounded-xl border border-[#F0E6E2] bg-white"
                  />
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#1C1917]">{r.customerName}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    ))}
                  </span>
                </div>
                <p className="text-sm text-[#6B6560] leading-relaxed">{r.comment}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
