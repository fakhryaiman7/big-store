"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Search, ShoppingBag, User, Menu, X, Globe } from "lucide-react";
import { useCart } from "./CartContext";
import { UI_DICT } from "@/lib/dict";
import type { Locale } from "@/lib/format";
import type { BrandSettings, AnnouncementSettings } from "@/lib/cms";
import SearchModal from "./SearchModal";

interface HeaderProps {
  locale: Locale;
  brand: BrandSettings;
  announcement: AnnouncementSettings;
  user: { name: string; role: string } | null;
}

interface NavItem {
  href: string;
  label: string;
  category?: string;
  isAccent?: boolean;
}

function DesktopNavLinks({
  navLinks,
  locale,
}: {
  navLinks: NavItem[];
  locale: Locale;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get("category");

  function isActive(link: NavItem) {
    if (link.href === "/") return pathname === "/";
    if (link.category) return pathname === "/shop" && currentCategory === link.category;
    if (link.href === "/offers") return pathname === "/offers";
    return false;
  }

  return (
    <nav
      aria-label={locale === "ar" ? "القائمة الرئيسية" : "Main navigation"}
      className="hidden lg:flex items-center gap-5 xl:gap-7"
    >
      {navLinks.map((link) => {
        const active = isActive(link);
        const className = active
          ? "text-[#B86B77] underline underline-offset-8 decoration-2"
          : link.isAccent
          ? "text-[#B86B77] hover:text-[#9B5460]"
          : "text-[#1C1917] hover:text-[#B86B77]";
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77] rounded px-1 py-0.5 ${className}`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNavLinks({
  navLinks,
  accountHref,
  accountLabel,
  onNavigate,
}: {
  navLinks: NavItem[];
  accountHref: string;
  accountLabel: string;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get("category");

  function isActive(link: NavItem) {
    if (link.href === "/") return pathname === "/";
    if (link.category) return pathname === "/shop" && currentCategory === link.category;
    if (link.href === "/offers") return pathname === "/offers";
    return false;
  }

  return (
    <nav className="flex flex-col gap-1 py-4">
      {navLinks.map((link) => {
        const active = isActive(link);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            className={`px-3 py-3 rounded-xl text-base font-semibold transition-colors duration-200 ${
              active
                ? "bg-[#FDF4F1] text-[#B86B77]"
                : link.isAccent
                ? "text-[#B86B77] hover:bg-[#FAF6F4]"
                : "text-[#1C1917] hover:bg-[#FAF6F4] hover:text-[#B86B77]"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
      <Link
        href={accountHref}
        onClick={onNavigate}
        className="px-3 py-3 rounded-xl text-base font-semibold text-[#1C1917] hover:bg-[#FAF6F4] hover:text-[#B86B77] transition-colors duration-200"
      >
        {accountLabel}
      </Link>
    </nav>
  );
}

export default function StorefrontHeader({ locale, brand, announcement, user }: HeaderProps) {
  const pathname = usePathname();
  const { totalCount, openCart } = useCart();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const t = UI_DICT[locale];
  const accountHref = !user ? "/login" : user.role === "ADMIN" ? "/admin" : "/account";
  const accountLabel =
    user?.role === "ADMIN"
      ? locale === "ar"
        ? "لوحة التحكم"
        : "Admin Dashboard"
      : user
      ? locale === "ar"
        ? "حسابي وطلباتي"
        : "My Account"
      : t.loginTitle;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  async function toggleLocale() {
    const nextLocale: Locale = locale === "ar" ? "en" : "ar";
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: nextLocale }),
    });
    document.documentElement.lang = nextLocale;
    document.documentElement.dir = nextLocale === "ar" ? "rtl" : "ltr";
    window.location.reload();
  }

  const navLinks: NavItem[] = [
    { href: "/", label: t.navHome },
    { href: "/shop?category=mens-warmers", label: t.navMens, category: "mens-warmers" },
    { href: "/shop?category=womens-warmers", label: t.navWomens, category: "womens-warmers" },
    { href: "/shop?category=cosmetics", label: t.navCosmetics, category: "cosmetics" },
    { href: "/offers", label: t.navOffers, isAccent: true },
    { href: "/track-order", label: t.navTrackOrder },
    { href: "/#contact", label: t.navContact },
  ];

  return (
    <>
      {announcement.enabled && (
        <div
          className="w-full py-2 px-4 text-center text-xs sm:text-[13px] font-medium tracking-wide"
          style={{ backgroundColor: announcement.bgColor, color: announcement.textColor }}
        >
          {locale === "ar" ? announcement.textAr : announcement.textEn}
        </div>
      )}

      <header
        className={`sticky top-0 z-40 w-full transition-[background-color,box-shadow,border-color] duration-200 ${
          scrolled
            ? "bg-white/95 backdrop-blur-md border-b border-[#F0E6E2] shadow-sm"
            : "bg-white border-b border-[#F0E6E2]/70"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Mobile Menu Button + Brand Logo */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={locale === "ar" ? "فتح القائمة" : "Open menu"}
              className="lg:hidden p-2 -ms-2 rounded-full text-[#1C1917] hover:bg-[#FAF6F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77] rounded-lg"
            >
              {brand.logoUrl ? (
                <img
                  src={brand.logoUrl}
                  alt={brand.nameEn}
                  width={36}
                  height={32}
                  className="h-8 w-auto max-w-[36px] object-contain rounded shrink-0"
                />
              ) : (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#18181B] text-white text-xs font-bold tracking-tight shrink-0">
                  BS
                </span>
              )}
              <div className="flex flex-col leading-none">
                <span translate="no" className="text-base sm:text-lg font-extrabold tracking-tight text-[#1C1917] whitespace-nowrap">
                  {brand.nameEn}
                </span>
                <span className="text-[11px] text-[#B86B77] font-semibold mt-0.5 whitespace-nowrap">
                  {brand.nameAr}
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <Suspense fallback={<div className="hidden lg:flex h-6" />}>
            <DesktopNavLinks navLinks={navLinks} locale={locale} />
          </Suspense>

          {/* Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={locale === "ar" ? "بحث عن منتج" : "Search products"}
              className="p-2 rounded-full text-[#1C1917] hover:bg-[#FAF6F4] hover:text-[#B86B77] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
            >
              <Search className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              aria-label={locale === "ar" ? "Switch to English" : "التبديل للعربية"}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#F0E6E2] text-xs font-bold text-[#1C1917] hover:border-[#B86B77] hover:text-[#B86B77] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === "ar" ? "EN" : "عربي"}</span>
            </button>

            <Link
              href={accountHref}
              aria-label={accountLabel}
              className="p-2 rounded-full text-[#1C1917] hover:bg-[#FAF6F4] hover:text-[#B86B77] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
            >
              <User className="w-5 h-5" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label={locale === "ar" ? "فتح سلة التسوق" : "Open shopping bag"}
              className="relative p-2 rounded-full text-[#1C1917] hover:bg-[#FAF6F4] hover:text-[#B86B77] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]"
            >
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              {totalCount > 0 && (
                <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B86B77] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {totalCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 start-0 w-72 max-w-[85vw] bg-white shadow-xl flex flex-col p-5 overscroll-contain">
            <div className="flex items-center justify-between pb-4 border-b border-[#F0E6E2]">
              <span translate="no" className="text-lg font-extrabold text-[#1C1917]">
                {brand.nameEn}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={locale === "ar" ? "إغلاق القائمة" : "Close menu"}
                className="p-2 rounded-full hover:bg-[#FAF6F4]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <Suspense fallback={null}>
              <MobileNavLinks
                navLinks={navLinks}
                accountHref={accountHref}
                accountLabel={accountLabel}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </Suspense>
            <div className="mt-auto pt-4 border-t border-[#F0E6E2]">
              <button
                type="button"
                onClick={toggleLocale}
                aria-label={locale === "ar" ? "Switch to English" : "التبديل للعربية"}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-[#F0E6E2] text-sm font-bold text-[#1C1917] hover:border-[#B86B77] hover:text-[#B86B77] transition-colors duration-200"
              >
                <Globe className="w-4 h-4" aria-hidden="true" />
                <span>{locale === "ar" ? "English (EN)" : "العربية (عربي)"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} locale={locale} />
    </>
  );
}
