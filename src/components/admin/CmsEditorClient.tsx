"use client";

import { useState } from "react";
import { Save, CheckCircle2 } from "lucide-react";
import type { AllSiteSettings } from "@/lib/cms";
import ImageUploader from "./ImageUploader";

type TabId = "brand" | "announcement" | "hero" | "promoBanner" | "contact" | "policies" | "invoice";

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "brand", label: "الهوية واللوجو" },
  { id: "announcement", label: "الشريط العلوي" },
  { id: "hero", label: "الهيرو الرئيسي" },
  { id: "promoBanner", label: "البانر الأوسط" },
  { id: "contact", label: "التواصل والتسويق" },
  { id: "policies", label: "السياسات والفوتر" },
  { id: "invoice", label: "إعدادات الفواتير" },
];

export default function CmsEditorClient({ initial }: { initial: AllSiteSettings }) {
  const [settings, setSettings] = useState<AllSiteSettings>(initial);
  const [tab, setTab] = useState<TabId>("hero");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  async function saveSection(section: TabId) {
    setSaving(true);
    setSavedMsg("");
    try {
      const apiSection = section === "policies" ? "contact" : section;
      const value = apiSection === "contact" ? settings.contact : settings[apiSection];
      const res = await fetch("/api/admin/cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: apiSection, value }),
      });
      if (res.ok) {
        if (section === "policies") {
          const footerRes = await fetch("/api/admin/cms", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ section: "footer", value: settings.footer }),
          });
          if (!footerRes.ok) return;
        }
        setSavedMsg("تم حفظ التغييرات ونشرها مباشرة على المتجر!");
      }
    } finally {
      setSaving(false);
    }
  }

  function field(
    id: string,
    label: string,
    value: string,
    onChange: (val: string) => void,
    multiline = false,
    dir?: "ltr" | "rtl"
  ) {
    return (
      <div>
        <label htmlFor={id} className="block text-sm font-bold text-slate-800 mb-1.5">{label}</label>
        {multiline ? (
          <textarea
            id={id}
            rows={3}
            dir={dir}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        ) : (
          <input
            id={id}
            type="text"
            dir={dir}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setSavedMsg(""); }}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              tab === t.id
                ? "bg-[#111827] text-white border-[#111827]"
                : "bg-white text-slate-700 border-slate-200 hover:border-[#B86B77]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {savedMsg && (
        <div role="status" className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
        {tab === "brand" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("br-ar", "اسم المتجر بالعربي", settings.brand.nameAr, (v) => setSettings((s) => ({ ...s, brand: { ...s.brand, nameAr: v } })))}
              {field("br-en", "اسم المتجر بالإنجليزي", settings.brand.nameEn, (v) => setSettings((s) => ({ ...s, brand: { ...s.brand, nameEn: v } })))}
            </div>
            {field("br-tag-ar", "الوصف / البايو بالعربي", settings.brand.taglineAr, (v) => setSettings((s) => ({ ...s, brand: { ...s.brand, taglineAr: v } })), true)}
            {field("br-tag-en", "Tagline (EN)", settings.brand.taglineEn, (v) => setSettings((s) => ({ ...s, brand: { ...s.brand, taglineEn: v } })), true)}
            <ImageUploader label="لوجو المتجر (يظهر في الهيدر والفوتر والفواتير)" value={settings.brand.logoUrl} onChange={(url) => setSettings((s) => ({ ...s, brand: { ...s.brand, logoUrl: url } }))} />
          </>
        )}

        {tab === "announcement" && (
          <>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={settings.announcement.enabled} onChange={(e) => setSettings((s) => ({ ...s, announcement: { ...s.announcement, enabled: e.target.checked } }))} />
              إظهار الشريط العلوي في المتجر
            </label>
            {field("ann-ar", "نص الشريط العلوي (عربي)", settings.announcement.textAr, (v) => setSettings((s) => ({ ...s, announcement: { ...s.announcement, textAr: v } })))}
            {field("ann-en", "Announcement Text (EN)", settings.announcement.textEn, (v) => setSettings((s) => ({ ...s, announcement: { ...s.announcement, textEn: v } })))}
            <div className="grid grid-cols-2 gap-4 max-w-xs">
              <div>
                <label htmlFor="ann-bg" className="block text-xs font-bold mb-1">لون الخلفية</label>
                <input id="ann-bg" type="color" value={settings.announcement.bgColor} onChange={(e) => setSettings((s) => ({ ...s, announcement: { ...s.announcement, bgColor: e.target.value } }))} className="w-full h-10 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label htmlFor="ann-tx" className="block text-xs font-bold mb-1">لون النص</label>
                <input id="ann-tx" type="color" value={settings.announcement.textColor} onChange={(e) => setSettings((s) => ({ ...s, announcement: { ...s.announcement, textColor: e.target.value } }))} className="w-full h-10 rounded-lg border border-slate-300" />
              </div>
            </div>
          </>
        )}

        {tab === "hero" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("hr-eye-ar", "الشريط التعريفي الصغير (عربي)", settings.hero.eyebrowAr, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, eyebrowAr: v } })))}
              {field("hr-eye-en", "Eyebrow (EN)", settings.hero.eyebrowEn, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, eyebrowEn: v } })))}
              {field("hr-h1-ar", "العنوان الرئيسي — سطر 1 (عربي)", settings.hero.headlineLine1Ar, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, headlineLine1Ar: v } })))}
              {field("hr-h1-en", "Headline Line 1 (EN)", settings.hero.headlineLine1En, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, headlineLine1En: v } })))}
              {field("hr-h2-ar", "العنوان المميز — سطر 2 (عربي)", settings.hero.headlineLine2Ar, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, headlineLine2Ar: v } })))}
              {field("hr-h2-en", "Headline Line 2 (EN)", settings.hero.headlineLine2En, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, headlineLine2En: v } })))}
            </div>
            {field("hr-sub-ar", "الوصف الفرعي (عربي)", settings.hero.subtitleAr, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, subtitleAr: v } })), true)}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("hr-cta-ar", "نص الزر الرئيسي", settings.hero.primaryCtaTextAr, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, primaryCtaTextAr: v } })))}
              {field("hr-cta2-ar", "نص الزر الثانوي", settings.hero.secondaryCtaTextAr, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, secondaryCtaTextAr: v } })))}
              {field("hr-b1-ar", "الشارة الدائرية — سطر 1", settings.hero.badgeTopAr, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, badgeTopAr: v } })))}
              {field("hr-b2-ar", "الشارة الدائرية — سطر 2", settings.hero.badgeBottomAr, (v) => setSettings((s) => ({ ...s, hero: { ...s.hero, badgeBottomAr: v } })))}
            </div>
            <ImageUploader label="صورة الهيرو الرئيسية" value={settings.hero.imageUrl} onChange={(url) => setSettings((s) => ({ ...s, hero: { ...s.hero, imageUrl: url } }))} />
          </>
        )}

        {tab === "promoBanner" && (
          <>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={settings.promoBanner.enabled} onChange={(e) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, enabled: e.target.checked } }))} />
              إظهار البانر الإعلاني الأوسط
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("pr-h1-ar", "عنوان البانر — سطر 1", settings.promoBanner.headlineLine1Ar, (v) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, headlineLine1Ar: v } })))}
              {field("pr-h2-ar", "عنوان البانر — سطر 2", settings.promoBanner.headlineLine2Ar, (v) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, headlineLine2Ar: v } })))}
            </div>
            {field("pr-desc-ar", "نص العرض", settings.promoBanner.descriptionAr, (v) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, descriptionAr: v } })), true)}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {field("pr-s1v", "إحصائية 1", settings.promoBanner.stat1Value, (v) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, stat1Value: v } })))}
              {field("pr-s1l", "وصف 1", settings.promoBanner.stat1LabelAr, (v) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, stat1LabelAr: v } })))}
              {field("pr-s2v", "إحصائية 2", settings.promoBanner.stat2Value, (v) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, stat2Value: v } })))}
              {field("pr-s2l", "وصف 2", settings.promoBanner.stat2LabelAr, (v) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, stat2LabelAr: v } })))}
            </div>
            <ImageUploader label="صورة البانر الإعلاني" value={settings.promoBanner.imageUrl} onChange={(url) => setSettings((s) => ({ ...s, promoBanner: { ...s.promoBanner, imageUrl: url } }))} />
          </>
        )}

        {tab === "contact" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field(
                "ct-messenger",
                "رابط ماسنجر (Messenger URL)",
                settings.contact.messengerUrl,
                (v) => setSettings((s) => ({ ...s, contact: { ...s.contact, messengerUrl: v } })),
                false,
                "ltr"
              )}
              {field(
                "ct-fb",
                "رابط صفحة فيسبوك (Facebook Page URL)",
                settings.contact.facebookUrl,
                (v) => setSettings((s) => ({ ...s, contact: { ...s.contact, facebookUrl: v } })),
                false,
                "ltr"
              )}
            </div>
            <div className="pt-3 border-t border-slate-200 max-w-md">
              {field(
                "ct-pixel",
                "معرّف بيكسل ميتا (Meta Pixel ID)",
                settings.contact.metaPixelId,
                (v) => setSettings((s) => ({ ...s, contact: { ...s.contact, metaPixelId: v.replace(/[^\d]/g, "") } })),
                false,
                "ltr"
              )}
              <p className="text-[11px] text-slate-500 mt-1">
                أرقام فقط — يتم تفعيل البيكسل تلقائياً على صفحات المتجر فقط (لا يعمل أبداً داخل لوحة الإدارة).
              </p>
            </div>
          </div>
        )}

        {tab === "policies" && (
          <>
            {field("ct-ship", "سياسة الشحن والتوصيل", settings.contact.shippingPolicyAr, (v) => setSettings((s) => ({ ...s, contact: { ...s.contact, shippingPolicyAr: v } })), true)}
            {field("ct-exch", "سياسة الاستبدال والاسترجاع", settings.contact.exchangePolicyAr, (v) => setSettings((s) => ({ ...s, contact: { ...s.contact, exchangePolicyAr: v } })), true)}
            {field("ft-copy", "نص حقوق الملكية في الفوتر", settings.footer.copyrightAr, (v) => setSettings((s) => ({ ...s, footer: { ...s.footer, copyrightAr: v } })))}
          </>
        )}

        {tab === "invoice" && (
          <>
            {field("inv-name", "اسم العميل / المتجر في رأس فاتورة السداد", settings.invoice.clientDisplayName, (v) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, clientDisplayName: v } })))}
            {field("inv-pay", "طريقة السداد الافتراضية", settings.invoice.paymentMethodLabel, (v) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, paymentMethodLabel: v } })))}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("inv-from", "سداد من (افتراضي)", settings.invoice.defaultPaidFrom, (v) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, defaultPaidFrom: v } })))}
              {field("inv-to", "سداد إلى (افتراضي)", settings.invoice.defaultPaidTo, (v) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, defaultPaidTo: v } })))}
            </div>
            <ImageUploader label="لوجو الفاتورة (اختياري — يستخدم لوجو المتجر إن ترك فارغاً)" value={settings.invoice.logoUrl} onChange={(url) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, logoUrl: url } }))} />
          </>
        )}

        <div className="pt-4 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => saveSection(tab)}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? "جاري الحفظ…" : "حفظ التغييرات"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
