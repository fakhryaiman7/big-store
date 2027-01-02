"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Tag, CheckCircle2 } from "lucide-react";
import { useCart } from "./CartContext";
import { formatEgp, type Locale } from "@/lib/format";
import { calculateCodInsuranceFeeMinor } from "@/lib/pricing";
import { trackMetaEvent } from "@/lib/meta-pixel";

interface GovItem {
  id: string;
  nameAr: string;
  nameEn: string;
  shippingFeeMinor: number;
  estimatedDaysAr: string;
  estimatedDaysEn: string;
}

interface DefaultAddr {
  governorateId: string;
  city: string;
  street: string;
  building: string | null;
}

export default function CheckoutClient({
  user,
  defaultAddress,
  governorates,
  locale,
  enableHighValueCodInsurance = false,
  inspectionPolicyAr = "",
  inspectionPolicyEn = "",
}: {
  user: { name: string; phone: string };
  defaultAddress: DefaultAddr | null;
  governorates: GovItem[];
  locale: Locale;
  enableHighValueCodInsurance?: boolean;
  inspectionPolicyAr?: string;
  inspectionPolicyEn?: string;
}) {
  const router = useRouter();
  const { items, subtotalMinor, bundleSavingsMinor, clearCart } = useCart();

  const [recipientName, setRecipientName] = useState(user.name);
  const [recipientPhone, setRecipientPhone] = useState(user.phone);
  const [recipientPhoneAlt, setRecipientPhoneAlt] = useState("");
  const [governorateId, setGovernorateId] = useState(
    defaultAddress?.governorateId || governorates[0]?.id || ""
  );
  const [areaCity, setAreaCity] = useState(defaultAddress?.city || "");
  const [addressLine, setAddressLine] = useState(
    defaultAddress
      ? `${defaultAddress.street}${defaultAddress.building ? ` — ${defaultAddress.building}` : ""}`
      : ""
  );
  const [customerNotes, setCustomerNotes] = useState("");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountMinor: number } | null>(null);
  const [couponErr, setCouponErr] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState("");

  const selectedGov = useMemo(
    () => governorates.find((g) => g.id === governorateId) ?? governorates[0] ?? null,
    [governorates, governorateId]
  );

  const shippingFeeMinor = selectedGov?.shippingFeeMinor ?? 0;
  const discountMinor = appliedCoupon?.discountMinor ?? 0;
  const productNetMinor = Math.max(0, subtotalMinor - discountMinor);
  const codInsuranceFeeMinor = calculateCodInsuranceFeeMinor(
    productNetMinor + shippingFeeMinor,
    enableHighValueCodInsurance
  );
  const grandTotalMinor = productNetMinor + shippingFeeMinor + codInsuranceFeeMinor;

  const checkoutTrackedRef = useRef(false);
  useEffect(() => {
    if (checkoutTrackedRef.current || items.length === 0) return;
    checkoutTrackedRef.current = true;
    trackMetaEvent("InitiateCheckout", {
      value: Number((subtotalMinor / 100).toFixed(2)),
      currency: "EGP",
      num_items: items.reduce((acc, i) => acc + i.quantity, 0),
    });
  }, [items, subtotalMinor]);

  async function applyCoupon() {
    if (!couponInput.trim()) return;
    setCouponErr("");
    setCouponLoading(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput.trim(), subtotalMinor }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponErr(data.error || "كود الخصم غير صالح");
        return;
      }
      setAppliedCoupon({ code: data.code, discountMinor: data.discountMinor });
    } catch {
      setCouponErr("تعذر التحقق من الكود");
    } finally {
      setCouponLoading(false);
    }
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitErr("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientName,
          recipientPhone,
          recipientPhoneAlt: recipientPhoneAlt || undefined,
          governorateId,
          areaCity,
          addressLine,
          customerNotes: customerNotes || undefined,
          couponCode: appliedCoupon?.code || undefined,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitErr(data.error || "تعذر إتمام الطلب، يرجى مراجعة البيانات");
        return;
      }
      clearCart();
      router.push(`/order-confirmation/${encodeURIComponent(data.order.orderNumber)}`);
    } catch {
      setSubmitErr("حدث خطأ أثناء الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-[#1C1917] mb-2">
          {locale === "ar" ? "سلة التسوق فارغة" : "Your bag is empty"}
        </h1>
        <p className="text-sm text-[#6B6560] mb-6">
          {locale === "ar"
            ? "أضف منتجات للسلة أولاً لإتمام طلبك."
            : "Add products to your bag first to proceed to checkout."}
        </p>
        <Link
          href="/shop"
          className="inline-flex px-7 py-3 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77]"
        >
          {locale === "ar" ? "تصفح المنتجات" : "Browse Products"}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <h1 className="font-editorial text-3xl font-extrabold text-[#1C1917] mb-8">
        {locale === "ar" ? "إتمام الطلب" : "Checkout"}
      </h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form */}
        <div className="lg:col-span-7 space-y-6">
          {submitErr && (
            <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
              {submitErr}
            </div>
          )}

          <div className="rounded-2xl bg-white border border-[#F0E6E2] p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#1C1917]">
              {locale === "ar" ? "بيانات المستلم والشحن" : "Shipping Details"}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-name" className="block text-sm font-bold mb-1.5">
                  الاسم بالكامل *
                </label>
                <input
                  id="chk-name"
                  name="recipientName"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
                />
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-sm font-bold mb-1.5">
                  رقم الموبايل *
                </label>
                <input
                  id="chk-phone"
                  name="recipientPhone"
                  type="tel"
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
                />
              </div>

              <div>
                <label htmlFor="chk-phone-alt" className="block text-sm font-bold mb-1.5">
                  رقم بديل (اختياري)
                </label>
                <input
                  id="chk-phone-alt"
                  type="tel"
                  value={recipientPhoneAlt}
                  onChange={(e) => setRecipientPhoneAlt(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="chk-gov" className="block text-sm font-bold mb-1.5">
                  المحافظة *
                </label>
                <select
                  id="chk-gov"
                  name="governorateId"
                  required
                  value={governorateId}
                  onChange={(e) => setGovernorateId(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] bg-white px-4 py-2.5 text-sm font-semibold focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
                >
                  {governorates.map((g) => (
                    <option key={g.id} value={g.id}>
                      {locale === "ar" ? g.nameAr : g.nameEn} — {formatEgp(g.shippingFeeMinor, locale)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="chk-city" className="block text-sm font-bold mb-1.5">
                المدينة / المنطقة / المركز *
              </label>
              <input
                id="chk-city"
                name="areaCity"
                required
                value={areaCity}
                onChange={(e) => setAreaCity(e.target.value)}
                placeholder="مثال: منيا القمح / مدينة نصر…"
                className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="chk-addr" className="block text-sm font-bold mb-1.5">
                العنوان بالتفصيل *
              </label>
              <input
                id="chk-addr"
                name="addressLine"
                required
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="اسم الشارع، رقم العمارة، الدور، الشقة، علامة مميزة…"
                className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="chk-notes" className="block text-sm font-bold mb-1.5">
                ملاحظات التوصيل (اختياري)
              </label>
              <textarea
                id="chk-notes"
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2] p-5 flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-extrabold text-[#1C1917]">
                الدفع عند الاستلام مع حق المعاينة
              </p>
              <p className="text-xs text-[#6B6560] mt-0.5">
                عاين طلبك وتأكد من الخامة والمقاس بنفسك قبل دفع أي مبلغ لمندوب الشحن.
              </p>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-white border border-[#F0E6E2] p-6 space-y-5 sticky top-24 shadow-xs">
            <h2 className="text-lg font-extrabold text-[#1C1917]">
              {locale === "ar" ? "ملخص الطلب" : "Order Summary"}
            </h2>

            <ul className="divide-y divide-[#F0E6E2] max-h-64 overflow-y-auto">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-3 py-3">
                  <img
                    src={item.imageUrl}
                    alt={item.titleAr}
                    width={52}
                    height={52}
                    className="w-[52px] h-[52px] rounded-xl object-cover bg-[#FAF6F4] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#1C1917] truncate">
                      {locale === "ar" ? item.titleAr : item.titleEn}
                    </p>
                    <p className="text-xs text-[#6B6560]">
                      {item.quantity}× · {item.size} · {item.colorNameAr}
                    </p>
                  </div>
                  <span className="text-sm font-bold tabular-nums">
                    {formatEgp(item.unitPriceMinor * item.quantity, locale)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Promo Code */}
            <div className="space-y-2 pt-2 border-t border-[#F0E6E2]">
              <label htmlFor="coupon-input" className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
                <Tag className="w-3.5 h-3.5 text-[#B86B77]" aria-hidden="true" />
                <span>{locale === "ar" ? "كود الخصم (اختياري)" : "Promo Code (Optional)"}</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon-input"
                  type="text"
                  spellCheck={false}
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="BIG10…"
                  className="flex-1 rounded-full border border-[#E5D5CF] px-4 py-2 text-sm uppercase focus:border-[#B86B77] focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={applyCoupon}
                  disabled={couponLoading}
                  className="px-5 py-2 rounded-full bg-[#FAF6F4] border border-[#E5D5CF] text-sm font-bold hover:border-[#B86B77] transition-colors"
                >
                  {couponLoading ? "…" : locale === "ar" ? "تطبيق" : "Apply"}
                </button>
              </div>
              {couponErr && <p className="text-xs font-semibold text-[#DC2626]">{couponErr}</p>}
              {appliedCoupon && (
                <p className="flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    تم تطبيق الكود {appliedCoupon.code} (-{formatEgp(appliedCoupon.discountMinor, locale)})
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#F0E6E2] text-sm tabular-nums">
              <div className="flex justify-between text-[#6B6560]">
                <span>{locale === "ar" ? "الإجمالي الفرعي" : "Subtotal"}</span>
                <span className="font-bold text-[#1C1917]">{formatEgp(subtotalMinor, locale)}</span>
              </div>
              {bundleSavingsMinor > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>{locale === "ar" ? "توفير الباقات" : "Bundle Savings"}</span>
                  <span>-{formatEgp(bundleSavingsMinor, locale)}</span>
                </div>
              )}
              {discountMinor > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>{locale === "ar" ? "خصم الكوبون" : "Coupon Discount"}</span>
                  <span>-{formatEgp(discountMinor, locale)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6B6560]">
                <span>{locale === "ar" ? "مصاريف الشحن" : "Shipping"}</span>
                <span className="font-bold text-[#1C1917]">{formatEgp(shippingFeeMinor, locale)}</span>
              </div>
              {codInsuranceFeeMinor > 0 && (
                <div className="flex justify-between text-[#6B6560]">
                  <span>
                    {locale === "ar"
                      ? "رسوم تأمين وتحصيل (1% فوق 2,000 ج.م)"
                      : "COD Insurance Fee (1% over 2,000 EGP)"}
                  </span>
                  <span className="font-bold text-[#1C1917]">
                    {formatEgp(codInsuranceFeeMinor, locale)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-[#F0E6E2] text-base">
                <span className="font-extrabold text-[#1C1917]">
                  {locale === "ar" ? "الإجمالي عند الاستلام" : "Total on Delivery"}
                </span>
                <span className="text-xl font-extrabold text-[#B86B77]">
                  {formatEgp(grandTotalMinor, locale)}
                </span>
              </div>
            </div>

            {(inspectionPolicyAr || inspectionPolicyEn) && (
              <div className="rounded-xl bg-[#FAF6F4] border border-[#E8C8CE] p-3.5 text-xs text-[#1C1917] leading-relaxed">
                <p className="font-bold flex items-center gap-1.5 text-[#B86B77] mb-1">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{locale === "ar" ? "سياسة المعاينة قبل الاستلام" : "Inspection-Only Policy"}</span>
                </p>
                <p className="text-[#6B6560]">
                  {locale === "ar" ? inspectionPolicyAr : inspectionPolicyEn}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-full bg-[#18181B] text-white text-base font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
            >
              {submitting
                ? locale === "ar"
                  ? "جاري تأكيد الطلب…"
                  : "Placing Order…"
                : locale === "ar"
                ? "تأكيد الطلب الآن"
                : "Confirm Order"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
