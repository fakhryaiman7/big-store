"use client";

import { useState } from "react";
import { Star, CheckCircle2 } from "lucide-react";
import { formatDateDDMMYYYY, type Locale } from "@/lib/format";

export interface PublicReviewItem {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  screenshotUrl: string | null;
  createdAt: string;
}

export default function ProductReviewsSection({
  productId,
  initialReviews,
  canSubmit,
  locale,
}: {
  productId: string;
  initialReviews: PublicReviewItem[];
  canSubmit: boolean;
  locale: Locale;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [err, setErr] = useState("");

  if (initialReviews.length === 0 && !canSubmit) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErr("");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, rating, comment: comment.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "تعذر إرسال التقييم");
        return;
      }
      setSubmitted(true);
      setComment("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 lg:pb-20 space-y-6">
      {initialReviews.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1C1917]">
            {locale === "ar" ? "آراء عملائنا" : "Customer Reviews"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {initialReviews.map((r) => (
              <article
                key={r.id}
                className="rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2] p-4 space-y-3"
              >
                {r.screenshotUrl && (
                  <img
                    src={r.screenshotUrl}
                    alt={r.customerName}
                    width={400}
                    height={300}
                    loading="lazy"
                    className="w-full h-48 object-cover rounded-xl border border-[#F0E6E2] bg-white"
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
                <p className="text-[11px] text-[#6B6560] tabular-nums">{formatDateDDMMYYYY(r.createdAt)}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {canSubmit && !submitted && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#F0E6E2] p-5 max-w-xl space-y-3"
        >
          <h3 className="text-base font-extrabold text-[#1C1917]">
            {locale === "ar" ? "شارك تقييمك للمنتج" : "Write a Verified Review"}
          </h3>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`${n} نجوم`}
                className="p-1"
              >
                <Star
                  className={`w-6 h-6 ${n <= rating ? "text-amber-500 fill-current" : "text-slate-300"}`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
          {err && (
            <p role="alert" className="text-xs font-bold text-rose-700">{err}</p>
          )}
          <textarea
            required
            minLength={5}
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={locale === "ar" ? "اكتب رأيك في الخامة والمقاس…" : "Share your thoughts on quality & fit…"}
            className="w-full rounded-xl border border-[#E5D5CF] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
          >
            {submitting
              ? locale === "ar" ? "جاري الإرسال…" : "Submitting…"
              : locale === "ar" ? "إرسال التقييم" : "Submit Review"}
          </button>
        </form>
      )}

      {submitted && (
        <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-bold text-emerald-700 max-w-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>
            {locale === "ar"
              ? "شكراً لك! تم استلام تقييمك وسيظهر بعد مراجعة الإدارة."
              : "Thank you! Your review is pending admin approval."}
          </span>
        </div>
      )}
    </section>
  );
}
