"use client";

import { useState } from "react";
import { Plus, Trash2, Eye, Sparkles } from "lucide-react";
import ImageUploader from "./ImageUploader";

interface CategoryRow {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  imageUrl: string | null;
  sortOrder: number;
  isVisible: boolean;
  isComingSoon: boolean;
  _count: { products: number };
}

export default function CategoriesManagerClient({ initial }: { initial: CategoryRow[] }) {
  const [categories, setCategories] = useState(initial);
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isComingSoon, setIsComingSoon] = useState(false);
  const [creating, setCreating] = useState(false);

  async function toggleField(cat: CategoryRow, field: "isVisible" | "isComingSoon") {
    const next = !cat[field];
    const res = await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: next }),
    });
    if (res.ok) {
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? { ...c, [field]: next } : c)));
    }
  }

  async function updateImage(cat: CategoryRow, url: string) {
    const res = await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: url }),
    });
    if (res.ok) {
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? { ...c, imageUrl: url } : c)));
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr, nameEn, imageUrl: imageUrl || null, isComingSoon }),
      });
      const data = await res.json();
      if (res.ok) {
        setCategories((prev) => [...prev, { ...data.category, _count: { products: 0 } }]);
        setNameAr("");
        setNameEn("");
        setImageUrl("");
        setIsComingSoon(false);
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "تعذر الحذف");
      return;
    }
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
        <h2 className="text-base font-extrabold text-slate-900">إضافة قسم جديد</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="cat-name-ar" className="block text-xs font-bold mb-1">اسم القسم بالعربي *</label>
            <input id="cat-name-ar" required value={nameAr} onChange={(e) => setNameAr(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="cat-name-en" className="block text-xs font-bold mb-1">اسم القسم بالإنجليزي</label>
            <input id="cat-name-en" value={nameEn} onChange={(e) => setNameEn(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <ImageUploader label="صورة القسم" value={imageUrl} onChange={setImageUrl} compact />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={isComingSoon} onChange={(e) => setIsComingSoon(e.target.checked)} />
            تفعيل وضع &ldquo;قريباً&rdquo; (Coming Soon)
          </label>
          <button type="submit" disabled={creating} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77]">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{creating ? "جاري الإضافة…" : "إضافة القسم"}</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-4 items-center shadow-xs">
            <img
              src={cat.imageUrl || "/seed/cat-mens-warmers.webp"}
              alt={cat.nameAr}
              width={84}
              height={84}
              className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-slate-900">{cat.nameAr}</h3>
                  <p className="text-xs text-slate-500">{cat.nameEn} · {cat._count.products} منتج</p>
                </div>
                <button type="button" onClick={() => handleDelete(cat.id)} aria-label="حذف القسم" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <button
                  type="button"
                  onClick={() => toggleField(cat, "isVisible")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                    cat.isVisible ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-slate-100 border-slate-300 text-slate-600"
                  }`}
                >
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  <span>{cat.isVisible ? "ظاهر" : "مخفي"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleField(cat, "isComingSoon")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                    cat.isComingSoon ? "bg-amber-50 border-amber-300 text-amber-800" : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>{cat.isComingSoon ? "وضع قريباً مفعل" : "مفتوح للبيع"}</span>
                </button>
                <ImageUploader compact value={cat.imageUrl} onChange={(url) => updateImage(cat, url)} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
