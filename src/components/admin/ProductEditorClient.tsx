"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2, Star, ArrowRight, Save } from "lucide-react";
import ImageUploader from "./ImageUploader";
import { calcDiscountPercent, formatEgp, OFFICIAL_SIZE_PRESETS } from "@/lib/format";

interface ProductEditorData {
  id?: string;
  titleAr: string;
  titleEn: string;
  slug: string;
  categoryId: string;
  descriptionAr: string;
  descriptionEn: string;
  fabricCareAr: string;
  fabricCareEn: string;
  priceEgp: string;
  compareAtEgp: string;
  costPriceEgp?: string;
  isFeatured: boolean;
  isOnOffer: boolean;
  isActive: boolean;
  images: Array<{ url: string; altAr: string; altEn: string; isPrimary: boolean }>;
  variants: Array<{ sku: string; size: string; colorNameAr: string; colorNameEn: string; colorHex: string; stock: number; priceEgp?: string; costPriceEgp?: string }>;
  packTiers: Array<{ minQuantity: number; packPriceEgp: string; labelAr: string; labelEn: string }>;
  sizeGuideRows?: Array<{ size: string; weightAr: string; weightEn: string }>;
}

export default function ProductEditorClient({
  categories,
  initial,
}: {
  categories: Array<{ id: string; nameAr: string }>;
  initial?: ProductEditorData;
}) {
  const router = useRouter();
  const isEdit = Boolean(initial?.id);

  const [titleAr, setTitleAr] = useState(initial?.titleAr ?? "");
  const [titleEn, setTitleEn] = useState(initial?.titleEn ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?.id ?? "");
  const [descriptionAr, setDescriptionAr] = useState(initial?.descriptionAr ?? "");
  const [descriptionEn, setDescriptionEn] = useState(initial?.descriptionEn ?? "");
  const [fabricCareAr, setFabricCareAr] = useState(initial?.fabricCareAr ?? "");
  const [fabricCareEn, setFabricCareEn] = useState(initial?.fabricCareEn ?? "");
  const [priceEgp, setPriceEgp] = useState(initial?.priceEgp ?? "");
  const [compareAtEgp, setCompareAtEgp] = useState(initial?.compareAtEgp ?? "");
  const [costPriceEgp, setCostPriceEgp] = useState(initial?.costPriceEgp ?? "0");
  const [isFeatured, setIsFeatured] = useState(initial?.isFeatured ?? false);
  const [isOnOffer, setIsOnOffer] = useState(initial?.isOnOffer ?? true);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);

  const [images, setImages] = useState(initial?.images ?? []);
  const [newImgUrl, setNewImgUrl] = useState("");
  const [variants, setVariants] = useState(
    initial?.variants ?? [
      { sku: `BS-${Date.now().toString().slice(-4)}-L`, size: "L", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 15, priceEgp: "", costPriceEgp: "" },
    ]
  );
  const [packTiers, setPackTiers] = useState(initial?.packTiers ?? []);
  const [sizeGuideRows, setSizeGuideRows] = useState<Array<{ size: string; weightAr: string; weightEn: string }>>(
    initial?.sizeGuideRows ?? []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const priceMinorPreview = Math.round(Number(priceEgp || 0) * 100);
  const compareMinorPreview = Math.round(Number(compareAtEgp || 0) * 100);
  const costMinorPreview = Math.max(0, Math.round(Number(costPriceEgp || 0) * 100));
  const discountPct = calcDiscountPercent(priceMinorPreview, compareMinorPreview || null);
  const unitProfitMinor = priceMinorPreview - costMinorPreview;
  const unitMarginPct =
    priceMinorPreview > 0 ? ((unitProfitMinor / priceMinorPreview) * 100).toFixed(1) : "0.0";
  const isLossOrZero = costMinorPreview > 0 && priceMinorPreview <= costMinorPreview;

  function addImage(url: string) {
    if (!url.trim()) return;
    setImages((prev) => [...prev, { url: url.trim(), altAr: titleAr, altEn: titleEn, isPrimary: prev.length === 0 }]);
    setNewImgUrl("");
  }

  function setPrimaryImage(idx: number) {
    setImages((prev) => prev.map((img, i) => ({ ...img, isPrimary: i === idx })));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        titleAr,
        titleEn: titleEn || titleAr,
        slug: slug || undefined,
        categoryId,
        descriptionAr,
        descriptionEn: descriptionEn || descriptionAr,
        fabricCareAr: fabricCareAr || null,
        fabricCareEn: fabricCareEn || null,
        priceMinor: Math.round(Number(priceEgp) * 100),
        compareAtPriceMinor: compareAtEgp ? Math.round(Number(compareAtEgp) * 100) : null,
        costPriceMinor: Math.max(0, Math.round(Number(costPriceEgp || 0) * 100)),
        isFeatured,
        isOnOffer,
        isActive,
        images,
        variants: variants.map((v) => ({
          sku: v.sku,
          size: v.size,
          colorNameAr: v.colorNameAr,
          colorNameEn: v.colorNameEn || v.colorNameAr,
          colorHex: v.colorHex,
          stock: Number(v.stock),
          priceMinor:
            v.priceEgp !== undefined && v.priceEgp.trim() !== ""
              ? Math.max(100, Math.round(Number(v.priceEgp) * 100))
              : null,
          costPriceMinor:
            v.costPriceEgp !== undefined && v.costPriceEgp.trim() !== ""
              ? Math.max(0, Math.round(Number(v.costPriceEgp) * 100))
              : null,
        })),
        packTiers: packTiers.map((t) => ({
          minQuantity: Number(t.minQuantity),
          packPriceMinor: Math.round(Number(t.packPriceEgp) * 100),
          labelAr: t.labelAr,
          labelEn: t.labelEn || t.labelAr,
          isActive: true,
        })),
        sizeGuideJson: sizeGuideRows.filter((r) => r.size.trim() && r.weightAr.trim()),
      };

      const url = isEdit ? `/api/admin/products/${initial!.id}` : "/api/admin/products";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "تعذر حفظ المنتج");
        return;
      }
      router.push("/admin/products");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/products" className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50">
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <h2 className="text-xl font-extrabold text-slate-900">
            {isEdit ? "تعديل المنتج" : "إضافة منتج جديد"}
          </h2>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? "جاري الحفظ…" : "حفظ المنتج"}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
          {error}
        </div>
      )}

      {/* Images Section */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h3 className="text-base font-extrabold text-slate-900">صور المنتج (رفع مباشر أو رابط)</h3>
        <div className="flex flex-wrap items-end gap-3">
          <ImageUploader label="رفع صورة من الجهاز" onChange={addImage} />
          <div className="flex-1 min-w-[220px] flex gap-2 items-end">
            <div className="flex-1">
              <label htmlFor="prod-img-url" className="block text-xs font-bold text-slate-700 mb-1">أو لصق رابط صورة</label>
              <input
                id="prod-img-url"
                type="text"
                value={newImgUrl}
                onChange={(e) => setNewImgUrl(e.target.value)}
                placeholder="https://… أو /seed/…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => addImage(newImgUrl)}
              className="px-4 py-2 rounded-lg bg-slate-100 text-sm font-bold hover:bg-slate-200"
            >
              إضافة
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {images.map((img, idx) => (
            <div key={idx} className={`relative rounded-xl border-2 overflow-hidden bg-slate-50 ${img.isPrimary ? "border-[#B86B77]" : "border-slate-200"}`}>
              <img src={img.url} alt="" width={140} height={140} className="w-full aspect-square object-cover" />
              <div className="p-1.5 flex items-center justify-between gap-1 bg-white">
                <button
                  type="button"
                  onClick={() => setPrimaryImage(idx)}
                  className={`text-[10px] font-bold inline-flex items-center gap-0.5 ${img.isPrimary ? "text-[#B86B77]" : "text-slate-500"}`}
                >
                  <Star className="w-3 h-3" aria-hidden="true" />
                  <span>{img.isPrimary ? "رئيسية" : "تعيين"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="حذف الصورة"
                  className="text-rose-600 p-0.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Basic Copy & Pricing */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="prod-title-ar" className="block text-sm font-bold text-slate-800 mb-1">اسم المنتج بالعربي *</label>
          <input id="prod-title-ar" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prod-title-en" className="block text-sm font-bold text-slate-800 mb-1">اسم المنتج بالإنجليزي</label>
          <input id="prod-title-en" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prod-cat" className="block text-sm font-bold text-slate-800 mb-1">القسم *</label>
          <select id="prod-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="prod-slug" className="block text-sm font-bold text-slate-800 mb-1">الرابط المختصر (Slug)</label>
          <input id="prod-slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="يُولّد تلقائياً…" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>

        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="prod-price" className="block text-sm font-bold text-slate-800 mb-1">السعر الحالي (ج.م) *</label>
            <input id="prod-price" type="number" step="0.01" min="1" required value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
          </div>
          <div>
            <label htmlFor="prod-cost" className="block text-sm font-bold text-slate-800 mb-1">سعر الشراء / التكلفة (ج.م)</label>
            <input id="prod-cost" type="number" step="0.01" min="0" value={costPriceEgp} onChange={(e) => setCostPriceEgp(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
          </div>
          <div>
            <label htmlFor="prod-compare" className="block text-sm font-bold text-slate-800 mb-1">
              السعر قبل الخصم (ج.م) {discountPct > 0 && <span className="text-rose-600 ms-1">— خصم {discountPct}%</span>}
            </label>
            <input id="prod-compare" type="number" step="0.01" min="0" value={compareAtEgp} onChange={(e) => setCompareAtEgp(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
          </div>
        </div>

        {priceMinorPreview > 0 && (
          <div className="sm:col-span-2">
            <div
              className={`rounded-xl border px-4 py-2.5 text-sm font-bold tabular-nums flex flex-wrap items-center justify-between gap-2 ${
                isLossOrZero
                  ? "bg-rose-50 border-rose-200 text-rose-700"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}
            >
              <span>
                الربح للقطعة: {unitProfitMinor >= 0 ? "+" : ""}
                {formatEgp(unitProfitMinor, "ar")} (هامش {unitMarginPct}%)
              </span>
              {isLossOrZero && (
                <span className="text-xs font-extrabold">
                  تحذير: سعر البيع أقل من أو يساوي سعر التكلفة
                </span>
              )}
            </div>
          </div>
        )}

        <div className="sm:col-span-2">
          <label htmlFor="prod-desc-ar" className="block text-sm font-bold text-slate-800 mb-1">الوصف الكامل بالعربي</label>
          <textarea id="prod-desc-ar" rows={3} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="prod-desc-en" className="block text-sm font-bold text-slate-800 mb-1">الوصف بالإنجليزي</label>
          <textarea id="prod-desc-en" rows={2} value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prod-care-ar" className="block text-sm font-bold text-slate-800 mb-1">الخامة والعناية (عربي)</label>
          <input id="prod-care-ar" value={fabricCareAr} onChange={(e) => setFabricCareAr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="prod-care-en" className="block text-sm font-bold text-slate-800 mb-1">Fabric & Care (EN)</label>
          <input id="prod-care-en" value={fabricCareEn} onChange={(e) => setFabricCareEn(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>

        <div className="sm:col-span-2 flex flex-wrap gap-5 pt-2">
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> ظاهر في المتجر</label>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} /> منتج مميز</label>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={isOnOffer} onChange={(e) => setIsOnOffer(e.target.checked)} /> ضمن العروض</label>
        </div>
      </section>

      {/* Pack Tiers Builder */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900">باقات الجملة (مثل 3 قطع بـ 700 ج.م)</h3>
          <button
            type="button"
            onClick={() => setPackTiers((prev) => [...prev, { minQuantity: 3, packPriceEgp: "700", labelAr: "3 قطع بـ 700 ج.م", labelEn: "3 pcs — 700 EGP" }])}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold hover:bg-slate-200"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> إضافة باقة
          </button>
        </div>
        {packTiers.map((t, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-slate-50 p-3 rounded-xl">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold mb-1">العدد</label>
              <input type="number" min={2} value={t.minQuantity} onChange={(e) => setPackTiers((p) => p.map((x, i) => i === idx ? { ...x, minQuantity: Number(e.target.value) } : x))} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold mb-1">سعر الباقة (ج.م)</label>
              <input type="number" value={t.packPriceEgp} onChange={(e) => setPackTiers((p) => p.map((x, i) => i === idx ? { ...x, packPriceEgp: e.target.value } : x))} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
            </div>
            <div className="sm:col-span-6">
              <label className="block text-[11px] font-bold mb-1">الوصف بالعربي</label>
              <input value={t.labelAr} onChange={(e) => setPackTiers((p) => p.map((x, i) => i === idx ? { ...x, labelAr: e.target.value } : x))} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
            </div>
            <button type="button" onClick={() => setPackTiers((p) => p.filter((_, i) => i !== idx))} aria-label="حذف الباقة" className="p-2 text-rose-600 justify-self-center">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </section>

      {/* Custom Per-Product Size Guide (Optional) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">دليل المقاسات الخاص بهذا المنتج (اختياري)</h3>
            <p className="text-xs text-slate-500">إن تُرك فارغاً سيتم استخدام دليل المقاسات العام من إعدادات الموقع.</p>
          </div>
          <button
            type="button"
            onClick={() => setSizeGuideRows((prev) => [...prev, { size: "XL", weightAr: "75–85 كجم", weightEn: "75–85 kg" }])}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold hover:bg-slate-200"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> إضافة مقاس مخصص
          </button>
        </div>
        {sizeGuideRows.map((row, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded-xl">
            <div className="sm:col-span-3">
              <input value={row.size} onChange={(e) => setSizeGuideRows((p) => p.map((x, i) => i === idx ? { ...x, size: e.target.value } : x))} placeholder="XL" className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-bold" />
            </div>
            <div className="sm:col-span-4">
              <input value={row.weightAr} onChange={(e) => setSizeGuideRows((p) => p.map((x, i) => i === idx ? { ...x, weightAr: e.target.value } : x))} placeholder="75–85 كجم" className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
            </div>
            <div className="sm:col-span-4">
              <input dir="ltr" value={row.weightEn} onChange={(e) => setSizeGuideRows((p) => p.map((x, i) => i === idx ? { ...x, weightEn: e.target.value } : x))} placeholder="75–85 kg" className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
            </div>
            <button type="button" onClick={() => setSizeGuideRows((p) => p.filter((_, i) => i !== idx))} aria-label="حذف" className="p-2 text-rose-600 justify-self-center">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </section>

      {/* Variants Matrix */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900">المقاسات والألوان والمخزون</h3>
          <button
            type="button"
            onClick={() =>
              setVariants((prev) => [
                ...prev,
                { sku: `BS-${Date.now().toString().slice(-5)}-${prev.length + 1}`, size: "XL", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 10, priceEgp: "", costPriceEgp: "" },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold hover:bg-slate-200"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> إضافة مقاس/لون
          </button>
        </div>

        <div className="space-y-2">
          {variants.map((v, idx) => {
            const hasPriceOverride = v.priceEgp !== undefined && v.priceEgp.trim() !== "";
            const effectiveSellMinor = hasPriceOverride
              ? Math.max(0, Math.round(Number(v.priceEgp) * 100))
              : priceMinorPreview;
            const hasOverride = v.costPriceEgp !== undefined && v.costPriceEgp.trim() !== "";
            const effectiveCostMinor = hasOverride
              ? Math.max(0, Math.round(Number(v.costPriceEgp) * 100))
              : costMinorPreview;
            const rowProfitMinor = effectiveSellMinor - effectiveCostMinor;
            const isRowLoss = effectiveCostMinor > 0 && effectiveSellMinor <= effectiveCostMinor;
            const isPresetSize = (OFFICIAL_SIZE_PRESETS as readonly string[]).includes(v.size);

            return (
              <div key={idx} className="bg-slate-50 p-3 rounded-xl space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold mb-1">SKU</label>
                    <input required value={v.sku} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, sku: e.target.value } : x))} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono" />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold mb-1">المقاس</label>
                    <select
                      aria-label={`اختر المقاس للصف ${idx + 1}`}
                      value={isPresetSize ? v.size : "__CUSTOM__"}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "__CUSTOM__") {
                          setVariants((p) => p.map((x, i) => i === idx ? { ...x, size: isPresetSize ? "" : x.size } : x));
                        } else {
                          setVariants((p) => p.map((x, i) => i === idx ? { ...x, size: val } : x));
                        }
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold"
                    >
                      {OFFICIAL_SIZE_PRESETS.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz === "ONE_SIZE" ? "ONE_SIZE (مقاس موحد)" : sz}
                        </option>
                      ))}
                      <option value="__CUSTOM__">مقاس مخصص…</option>
                    </select>
                    {!isPresetSize && (
                      <input
                        required
                        value={v.size}
                        onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, size: e.target.value } : x))}
                        placeholder="اكتب المقاس…"
                        aria-label={`مقاس مخصص للصف ${idx + 1}`}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    )}
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold mb-1">اللون (عربي)</label>
                    <input required value={v.colorNameAr} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, colorNameAr: e.target.value } : x))} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-bold mb-1">Hex</label>
                    <input type="color" value={v.colorHex} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, colorHex: e.target.value } : x))} className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold mb-1">الكمية</label>
                    <input type="number" min={0} required value={v.stock} onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, stock: Number(e.target.value) } : x))} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm tabular-nums" />
                  </div>

                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold mb-1">سعر البيع للمقاس (ج.م)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={1}
                      value={v.priceEgp ?? ""}
                      onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, priceEgp: e.target.value } : x))}
                      placeholder={`افتراضي: ${Number(priceEgp || 0)}`}
                      aria-label={`سعر البيع للمقاس ${v.size}`}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold mb-1">سعر الشراء للمقاس (ج.م)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={v.costPriceEgp ?? ""}
                      onChange={(e) => setVariants((p) => p.map((x, i) => i === idx ? { ...x, costPriceEgp: e.target.value } : x))}
                      placeholder={`افتراضي: ${Number(costPriceEgp || 0)}`}
                      aria-label={`سعر الشراء للمقاس ${v.size}`}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <button type="button" onClick={() => setVariants((p) => p.filter((_, i) => i !== idx))} aria-label="حذف" className="p-2 text-rose-600 justify-self-center sm:col-span-2">
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {effectiveSellMinor > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums px-1">
                    <span className="text-slate-500">
                      {[
                        hasPriceOverride ? "سعر بيع مخصص" : "سعر بيع افتراضي",
                        hasOverride ? "تكلفة مخصصة" : "تكلفة افتراضية",
                      ].join(" · ")}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold border ${
                        isRowLoss
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      ربح: {rowProfitMinor >= 0 ? "+" : ""}
                      {formatEgp(rowProfitMinor, "ar")}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </form>
  );
}
