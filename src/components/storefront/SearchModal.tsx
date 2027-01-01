"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { formatEgp, type Locale } from "@/lib/format";
import { UI_DICT } from "@/lib/dict";

interface SearchResult {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  priceMinor: number;
  compareAtPriceMinor: number | null;
  images: Array<{ url: string }>;
}

export default function SearchModal({
  open,
  onClose,
  locale,
}: {
  open: boolean;
  onClose: () => void;
  locale: Locale;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const t = UI_DICT[locale];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/products?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults((data.products || []).slice(0, 6));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#F0E6E2] overflow-hidden overscroll-contain">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#F0E6E2]">
          <Search className="w-5 h-5 text-[#6B6560] shrink-0" aria-hidden="true" />
          <label htmlFor="store-search-input" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <input
            id="store-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            autoFocus
            className="w-full bg-transparent text-base text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === "ar" ? "إغلاق البحث" : "Close search"}
            className="p-1.5 rounded-full hover:bg-[#FAF6F4]"
          >
            <X className="w-5 h-5 text-[#6B6560]" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {loading ? (
            <p className="py-8 text-center text-sm text-[#6B6560]">
              {locale === "ar" ? "جاري البحث…" : "Searching…"}
            </p>
          ) : results.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#6B6560]">
              {locale === "ar" ? "لا توجد نتائج مطابقة" : "No matching products found"}
            </p>
          ) : (
            <ul className="divide-y divide-[#F0E6E2]">
              {results.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/product/${p.slug}`}
                    onClick={onClose}
                    className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#FAF6F4] transition-colors"
                  >
                    <img
                      src={p.images[0]?.url || "/seed/cat-mens-warmers.webp"}
                      alt={locale === "ar" ? p.titleAr : p.titleEn}
                      width={56}
                      height={56}
                      className="w-14 h-14 rounded-xl object-cover bg-[#FAF6F4] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] truncate">
                        {locale === "ar" ? p.titleAr : p.titleEn}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 tabular-nums">
                        <span className="text-sm font-bold text-[#B86B77]">
                          {formatEgp(p.priceMinor, locale)}
                        </span>
                        {p.compareAtPriceMinor && p.compareAtPriceMinor > p.priceMinor && (
                          <span className="text-xs text-[#6B6560] line-through">
                            {formatEgp(p.compareAtPriceMinor, locale)}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
