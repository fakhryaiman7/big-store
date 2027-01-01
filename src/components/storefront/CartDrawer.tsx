"use client";

import { useEffect } from "react";
import Link from "next/link";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowLeft, ArrowRight } from "lucide-react";
import { useCart } from "./CartContext";
import { formatEgp, type Locale } from "@/lib/format";
import { UI_DICT } from "@/lib/dict";

export default function CartDrawer({ locale }: { locale: Locale }) {
  const {
    items,
    isOpen,
    closeCart,
    updateQty,
    removeItem,
    totalCount,
    subtotalMinor,
    bundleSavingsMinor,
  } = useCart();
  const t = UI_DICT[locale];
  const ArrowIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px]" onClick={closeCart} />
      <aside
        aria-label={t.cartTitle}
        className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col overscroll-contain"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#F0E6E2]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#B86B77]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#1C1917]">{t.cartTitle}</h2>
            <span className="text-xs font-bold bg-[#FAF6F4] text-[#6B6560] px-2 py-0.5 rounded-full tabular-nums">
              {totalCount}
            </span>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label={locale === "ar" ? "إغلاق السلة" : "Close bag"}
            className="p-2 rounded-full hover:bg-[#FAF6F4]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-full bg-[#FAF6F4] flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-[#B86B77]" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-[#1C1917] mb-1">{t.cartEmpty}</p>
              <p className="text-sm text-[#6B6560] mb-6">
                {locale === "ar"
                  ? "اكتشف تشكيلة الشتاء بأسعار الجملة من أول قطعة"
                  : "Discover winter essentials at wholesale prices"}
              </p>
              <Link
                href="/shop"
                onClick={closeCart}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
              >
                {t.continueShopping}
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={item.key}
                  className="flex gap-3 p-3 rounded-2xl border border-[#F0E6E2] bg-[#FAF6F4]/50"
                >
                  <img
                    src={item.imageUrl}
                    alt={locale === "ar" ? item.titleAr : item.titleEn}
                    width={76}
                    height={76}
                    className="w-[76px] h-[76px] rounded-xl object-cover bg-white shrink-0 border border-[#F0E6E2]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={closeCart}
                        className="text-sm font-bold text-[#1C1917] line-clamp-2 hover:text-[#B86B77]"
                      >
                        {locale === "ar" ? item.titleAr : item.titleEn}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        aria-label={locale === "ar" ? "حذف المنتج" : "Remove item"}
                        className="p-1 text-[#6B6560] hover:text-[#DC2626] shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs text-[#6B6560] mt-1">
                      {item.size} · {locale === "ar" ? item.colorNameAr : item.colorNameEn}
                    </p>
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center rounded-full border border-[#F0E6E2] bg-white">
                        <button
                          type="button"
                          onClick={() => updateQty(item.key, item.quantity - 1)}
                          aria-label={locale === "ar" ? "إنقاص الكمية" : "Decrease quantity"}
                          className="p-1.5 hover:text-[#B86B77]"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.key, item.quantity + 1)}
                          aria-label={locale === "ar" ? "زيادة الكمية" : "Increase quantity"}
                          className="p-1.5 hover:text-[#B86B77]"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#1C1917] tabular-nums">
                        {formatEgp(item.unitPriceMinor * item.quantity, locale)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-[#F0E6E2] bg-[#FAF6F4]/60 space-y-3">
            {bundleSavingsMinor > 0 && (
              <div className="flex items-center justify-between text-sm text-emerald-700 font-semibold">
                <span>{t.bundleSavings}</span>
                <span className="tabular-nums">-{formatEgp(bundleSavingsMinor, locale)}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#6B6560]">{t.subtotal}</span>
              <span className="text-xl font-extrabold text-[#1C1917] tabular-nums">
                {formatEgp(subtotalMinor, locale)}
              </span>
            </div>
            <p className="text-xs text-[#6B6560]">
              {locale === "ar"
                ? "مصاريف الشحن تُحسب عند اختيار المحافظة في صفحة إتمام الطلب."
                : "Shipping is calculated after selecting your governorate at checkout."}
            </p>
            <Link
              href="/checkout"
              onClick={closeCart}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
            >
              <span>{t.checkout}</span>
              <ArrowIcon className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
