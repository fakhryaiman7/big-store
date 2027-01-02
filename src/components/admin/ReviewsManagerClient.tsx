"use client";

import { useState } from "react";
import { Star, Plus, Trash2, CheckCircle2, EyeOff } from "lucide-react";
import ImageUploader from "./ImageUploader";
import { formatDateDDMMYYYY } from "@/lib/format";

interface ReviewRow {
  id: string;
  productId: string | null;
  customerName: string;
  rating: number;
  comment: string;
  screenshotUrl: string | null;
  isApproved: boolean;
  createdAt: string;
  product: { id: string; titleAr: string; slug: string } | null;
}

export default function ReviewsManagerClient({
  initialReviews,
  products,
}: {
  initialReviews: ReviewRow[];
  products: Array<{ id: string; titleAr: string }>;
}) {
  const [reviews, setReviews] = useState<ReviewRow[]>(initialReviews);
  const [customerName, setCustomerName] = useState("");
  const [productId, setProductId] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function addReview(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          productId: productId || null,
          rating,
          comment: comment.trim(),
          screenshotUrl: screenshotUrl || null,
          isApproved: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.review) {
        setReviews((prev) => [data.review, ...prev]);
        setCustomerName("");
        setProductId("");
        setRating(5);
        setComment("");
        setScreenshotUrl("");
        setMsg("تم إضافة رأي العميل ونشره بنجاح!");
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleApprove(r: ReviewRow) {
    const res = await fetch(`/api/admin/reviews/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isApproved: !r.isApproved }),
    });
    const data = await res.json();
    if (res.ok && data.review) {
      setReviews((prev) => prev.map((x) => (x.id === r.id ? data.review : x)));
    }
  }

  async function deleteReview(id: string) {
    if (!confirm("هل أنت متأكد من حذف هذا التقييم؟")) return;
    const res = await fetch(`/api/admin/reviews/${id}`, { method: "DELETE" });
    if (res.ok) {
      setReviews((prev) => prev.filter((x) => x.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
        <h2 className="text-base font-extrabold text-slate-900">
          إضافة رأي عميل أو سكرين شوت من ماسنجر / فيسبوك
        </h2>
        {msg && (
          <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>{msg}</span>
          </div>
        )}
        <form onSubmit={addReview} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="rv-name" className="block text-xs font-bold mb-1">اسم العميل *</label>
            <input id="rv-name" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="rv-prod" className="block text-xs font-bold mb-1">المنتج (اختياري — اتركه فارغاً لرأي عام)</label>
            <select id="rv-prod" value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">رأي عام عن المتجر</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.titleAr}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rv-rate" className="block text-xs font-bold mb-1">التقييم</label>
            <select id="rv-rate" value={rating} onChange={(e) => setRating(Number(e.target.value))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold">
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} نجوم</option>
              ))}
            </select>
          </div>
          <div>
            <ImageUploader label="سكرين شوت محادثة حقيقية (اختياري)" value={screenshotUrl} onChange={setScreenshotUrl} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rv-comment" className="block text-xs font-bold mb-1">نص رأي العميل *</label>
            <textarea id="rv-comment" required rows={2} value={comment} onChange={(e) => setComment(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? "جاري الحفظ…" : "إضافة ونشر التقييم"}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900">كل التقييمات ({reviews.length})</h3>
          <span className="text-xs text-slate-500">تظهر فقط التقييمات المعتمدة في المتجر</span>
        </div>

        {reviews.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">لا توجد تقييمات حتى الآن.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {reviews.map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {r.screenshotUrl && (
                    <img
                      src={r.screenshotUrl}
                      alt={r.customerName}
                      width={72}
                      height={72}
                      className="w-18 h-18 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900 text-sm">{r.customerName}</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-500">
                        {Array.from({ length: r.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        ))}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">{formatDateDDMMYYYY(r.createdAt)}</span>
                      {r.product && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {r.product.titleAr}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{r.comment}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleApprove(r)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                      r.isApproved
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : "bg-amber-50 border-amber-200 text-amber-800"
                    }`}
                  >
                    {r.isApproved ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>{r.isApproved ? "معتمد" : "مخفي / بانتظار المراجعة"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteReview(r.id)}
                    aria-label="حذف التقييم"
                    className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
