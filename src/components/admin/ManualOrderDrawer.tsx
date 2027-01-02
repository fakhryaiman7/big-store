"use client";

import { useState, useMemo } from "react";
import { X, Plus, Trash2, Search, Package, Sparkles } from "lucide-react";
import type { OrderSource, ShipmentStatus, ShippingPayer } from "@prisma/client";
import {
  formatEgp,
  ORDER_SOURCE_LABELS_AR,
  SHIPMENT_STATUS_LABELS_AR,
  SHIPPING_PAYER_LABELS_AR,
} from "@/lib/format";
import { calculateProductLinesTotal, type PackTierInput } from "@/lib/pricing";

export interface ManualOrderProduct {
  id: string;
  titleAr: string;
  priceMinor: number;
  costPriceMinor: number;
  imageUrl: string | null;
  variants: Array<{
    id: string;
    sku: string;
    size: string;
    colorNameAr: string;
    stock: number;
    priceMinor?: number | null;
    costPriceMinor?: number | null;
  }>;
  packTiers: Array<{
    id: string;
    minQuantity: number;
    packPriceMinor: number;
    labelAr: string;
    isActive: boolean;
  }>;
}

export interface ManualOrderGovernorate {
  id: string;
  nameAr: string;
  shippingFeeMinor: number;
}

export interface ReturningCustomerHint {
  key: string;
  name: string;
  phone: string;
  phoneAlt: string;
  governorateId: string;
  areaCity: string;
  addressLine: string;
}

interface DraftLine {
  draftId: string;
  productId: string;
  variantId: string;
  quantity: number;
}

const MANUAL_SOURCES: OrderSource[] = ["MESSENGER", "FACEBOOK", "PHONE", "WEBSITE"];

export default function ManualOrderDrawer({
  open,
  onClose,
  products,
  governorates,
  customers,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  products: ManualOrderProduct[];
  governorates: ManualOrderGovernorate[];
  customers: ReturningCustomerHint[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onCreated: (order: any, decremented: Array<{ variantId: string; qty: number }>) => void;
}) {
  const [orderSource, setOrderSource] = useState<OrderSource>("MESSENGER");
  const [custQuery, setCustQuery] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientPhoneAlt, setRecipientPhoneAlt] = useState("");
  const [governorateId, setGovernorateId] = useState(governorates[0]?.id ?? "");
  const [areaCity, setAreaCity] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [shippingPayer, setShippingPayer] = useState<ShippingPayer>("RECIPIENT");
  const [shipmentStatus, setShipmentStatus] = useState<ShipmentStatus>("CONFIRMED");
  const [waybillNumber, setWaybillNumber] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [manualDiscountEgp, setManualDiscountEgp] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id ?? "");
  const [selectedVariantId, setSelectedVariantId] = useState(
    products[0]?.variants.find((v) => v.stock > 0)?.id ?? products[0]?.variants[0]?.id ?? ""
  );
  const [selectedQty, setSelectedQty] = useState(1);
  const [lines, setLines] = useState<DraftLine[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProdId) ?? products[0] ?? null,
    [products, selectedProdId]
  );

  const selectedGov = useMemo(
    () => governorates.find((g) => g.id === governorateId) ?? null,
    [governorates, governorateId]
  );

  const matchingCustomers = useMemo(() => {
    const q = custQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return customers
      .filter((c) => c.phone.includes(q) || c.name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [customers, custQuery]);

  function applyCustomer(c: ReturningCustomerHint) {
    setRecipientName(c.name);
    setRecipientPhone(c.phone);
    setRecipientPhoneAlt(c.phoneAlt);
    if (c.governorateId) setGovernorateId(c.governorateId);
    setAreaCity(c.areaCity);
    setAddressLine(c.addressLine);
    setCustQuery("");
  }

  function handleSelectProduct(nextProdId: string) {
    setSelectedProdId(nextProdId);
    const prod = products.find((p) => p.id === nextProdId);
    setSelectedVariantId(
      prod?.variants.find((v) => v.stock > 0)?.id ?? prod?.variants[0]?.id ?? ""
    );
    setSelectedQty(1);
  }

  function addSingleLine() {
    if (!selectedProduct) return;
    if (selectedProduct.variants.length > 0 && !selectedVariantId) {
      setErr("اختر المقاس واللون أولاً");
      return;
    }
    setErr("");
    setLines((prev) => [
      ...prev,
      {
        draftId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        productId: selectedProduct.id,
        variantId: selectedVariantId,
        quantity: Math.max(1, Math.min(50, selectedQty)),
      },
    ]);
  }

  function addPackTier(minQuantity: number) {
    if (!selectedProduct) return;
    setErr("");
    const fallbackVar =
      selectedProduct.variants.find((v) => v.stock > 0)?.id ??
      selectedProduct.variants[0]?.id ??
      "";
    const newLines: DraftLine[] = [];
    for (let i = 0; i < minQuantity; i++) {
      newLines.push({
        draftId: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        productId: selectedProduct.id,
        variantId: selectedVariantId || fallbackVar,
        quantity: 1,
      });
    }
    setLines((prev) => [...prev, ...newLines]);
  }

  const pricing = useMemo(() => {
    const linesByProd = new Map<string, Array<{ unitPriceMinor: number; quantity: number }>>();
    let cogsMinor = 0;

    for (const line of lines) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod) continue;
      const variant = prod.variants.find((v) => v.id === line.variantId);
      const unitPriceMinor = variant?.priceMinor ?? prod.priceMinor;
      const list = linesByProd.get(prod.id);
      if (list) {
        list.push({ unitPriceMinor, quantity: line.quantity });
      } else {
        linesByProd.set(prod.id, [{ unitPriceMinor, quantity: line.quantity }]);
      }
      cogsMinor += (variant?.costPriceMinor ?? prod.costPriceMinor) * line.quantity;
    }

    let subtotalMinor = 0;
    let savingsMinor = 0;
    for (const [productId, prodLines] of linesByProd.entries()) {
      const prod = products.find((p) => p.id === productId);
      if (!prod) continue;
      const tiers: PackTierInput[] = prod.packTiers.map((t) => ({
        minQuantity: t.minQuantity,
        packPriceMinor: t.packPriceMinor,
        labelAr: t.labelAr,
        labelEn: t.labelAr,
        isActive: t.isActive,
      }));
      const calc = calculateProductLinesTotal(prod.priceMinor, prodLines, tiers);
      subtotalMinor += calc.totalMinor;
      savingsMinor += calc.savingsMinor;
    }

    const manualDiscountMinor = couponCode.trim()
      ? 0
      : Math.min(subtotalMinor, Math.max(0, Math.round(Number(manualDiscountEgp || 0) * 100)));
    const shippingFeeMinor = selectedGov?.shippingFeeMinor ?? 0;
    const netProductRevenueMinor = Math.max(0, subtotalMinor - manualDiscountMinor);
    const entryTotalMinor =
      netProductRevenueMinor + (shippingPayer === "RECIPIENT" ? shippingFeeMinor : 0);
    const estProfitMinor = netProductRevenueMinor - cogsMinor;

    return {
      subtotalMinor,
      savingsMinor,
      manualDiscountMinor,
      shippingFeeMinor,
      entryTotalMinor,
      cogsMinor,
      estProfitMinor,
    };
  }, [lines, products, couponCode, manualDiscountEgp, selectedGov, shippingPayer]);

  function resetForm() {
    setOrderSource("MESSENGER");
    setCustQuery("");
    setRecipientName("");
    setRecipientPhone("");
    setRecipientPhoneAlt("");
    setAreaCity("");
    setAddressLine("");
    setShippingPayer("RECIPIENT");
    setShipmentStatus("CONFIRMED");
    setWaybillNumber("");
    setCouponCode("");
    setManualDiscountEgp("");
    setAdminNotes("");
    setLines([]);
    setErr("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0) {
      setErr("أضف منتجاً واحداً على الأقل للطلب");
      return;
    }
    setErr("");
    setSubmitting(true);
    try {
      const payload = {
        orderSource,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        recipientPhoneAlt: recipientPhoneAlt.trim() || null,
        governorateId,
        areaCity: areaCity.trim(),
        addressLine: addressLine.trim(),
        shippingPayer,
        shipmentStatus,
        waybillNumber: waybillNumber.trim() || null,
        couponCode: couponCode.trim() || null,
        manualDiscountMinor: couponCode.trim()
          ? 0
          : Math.max(0, Math.round(Number(manualDiscountEgp || 0) * 100)),
        adminNotes: adminNotes.trim() || null,
        items: lines.map((l) => ({
          productId: l.productId,
          variantId: l.variantId || null,
          quantity: l.quantity,
        })),
      };

      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "تعذر إنشاء الطلب");
        return;
      }

      const decremented = lines
        .filter((l) => Boolean(l.variantId))
        .map((l) => ({ variantId: l.variantId, qty: l.quantity }));
      onCreated(data.order, decremented);
      resetForm();
      onClose();
    } catch {
      setErr("حدث خطأ في الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overscroll-contain"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">إضافة طلب جديد (ماسنجر / يدوي)</h2>
            <p className="text-xs text-slate-500">يخصم المخزون تلقائياً ويحفظ تكلفة البضاعة ويدخل في سجلات السداد</p>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="p-2 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {err && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
              {err}
            </div>
          )}

          {/* 1. Order Source */}
          <div>
            <label className="block text-xs font-extrabold text-slate-700 mb-2">مصدر الطلب</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MANUAL_SOURCES.map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setOrderSource(src)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors duration-200 ${
                    orderSource === src
                      ? "bg-[#111827] text-white border-[#111827]"
                      : "bg-white text-slate-700 border-slate-200 hover:border-[#B86B77]"
                  }`}
                >
                  {ORDER_SOURCE_LABELS_AR[src]}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Returning Customer Quick Search */}
          <div className="space-y-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={custQuery}
                onChange={(e) => setCustQuery(e.target.value)}
                placeholder="بحث سريع عن عميل سابق برقم الهاتف أو الاسم…"
                className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              {matchingCustomers.length > 0 && (
                <div className="mt-1 rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-100">
                  {matchingCustomers.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => applyCustomer(c)}
                      className="w-full px-3 py-2 text-start text-xs hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-900">{c.name}</span>
                      <span className="text-slate-500 tabular-nums" dir="ltr">{c.phone}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mo-name" className="block text-xs font-bold mb-1">اسم العميل *</label>
                <input
                  id="mo-name"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="mo-phone" className="block text-xs font-bold mb-1">رقم الهاتف *</label>
                <input
                  id="mo-phone"
                  required
                  dir="ltr"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="mo-phone-alt" className="block text-xs font-bold mb-1">رقم هاتف بديل</label>
                <input
                  id="mo-phone-alt"
                  dir="ltr"
                  value={recipientPhoneAlt}
                  onChange={(e) => setRecipientPhoneAlt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="mo-gov" className="block text-xs font-bold mb-1">المحافظة *</label>
                <select
                  id="mo-gov"
                  required
                  value={governorateId}
                  onChange={(e) => setGovernorateId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {governorates.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nameAr} — شحن {formatEgp(g.shippingFeeMinor, "ar")}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mo-area" className="block text-xs font-bold mb-1">المدينة / المنطقة *</label>
                <input
                  id="mo-area"
                  required
                  value={areaCity}
                  onChange={(e) => setAreaCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="mo-addr" className="block text-xs font-bold mb-1">العنوان بالتفصيل *</label>
                <input
                  id="mo-addr"
                  required
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 3. Products & Pack Tiers Picker */}
          <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Package className="w-4 h-4 text-[#B86B77]" aria-hidden="true" />
              <span>المنتجات والعروض</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-5">
                <label htmlFor="mo-prod" className="block text-xs font-bold mb-1">المنتج</label>
                <select
                  id="mo-prod"
                  value={selectedProdId}
                  onChange={(e) => handleSelectProduct(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titleAr} ({formatEgp(p.priceMinor, "ar")})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="mo-var" className="block text-xs font-bold mb-1">المقاس / اللون</label>
                <select
                  id="mo-var"
                  value={selectedVariantId}
                  onChange={(e) => setSelectedVariantId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {selectedProduct?.variants.length ? (
                    selectedProduct.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.size} · {v.colorNameAr} (متاح {v.stock})
                      </option>
                    ))
                  ) : (
                    <option value="">قياسي</option>
                  )}
                </select>
              </div>
              <div className="sm:col-span-1">
                <label htmlFor="mo-qty" className="block text-xs font-bold mb-1">العدد</label>
                <input
                  id="mo-qty"
                  type="number"
                  min={1}
                  max={50}
                  value={selectedQty}
                  onChange={(e) => setSelectedQty(Math.max(1, Number(e.target.value || 1)))}
                  className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm text-center tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={addSingleLine}
                  className="w-full inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-[#111827] text-white text-xs font-bold hover:bg-[#B86B77] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>إضافة</span>
                </button>
              </div>
            </div>

            {selectedProduct && selectedProduct.packTiers.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {selectedProduct.packTiers.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => addPackTier(tier.minQuantity)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FDF3EE] border border-[#E8C8CE] text-[#B86B77] text-xs font-bold hover:bg-[#B86B77] hover:text-white transition-colors"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>+ عرض {tier.labelAr}</span>
                  </button>
                ))}
              </div>
            )}

            {lines.length > 0 && (
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 mt-2">
                {lines.map((line) => {
                  const prod = products.find((p) => p.id === line.productId);
                  if (!prod) return null;
                  return (
                    <div key={line.draftId} className="p-2.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-900 min-w-[140px] flex-1 truncate">
                        {prod.titleAr}
                      </span>
                      {prod.variants.length > 0 && (
                        <select
                          aria-label="تغيير المقاس واللون"
                          value={line.variantId}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((x) =>
                                x.draftId === line.draftId ? { ...x, variantId: e.target.value } : x
                              )
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {prod.variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.size} · {v.colorNameAr} ({v.stock})
                            </option>
                          ))}
                        </select>
                      )}
                      <input
                        type="number"
                        min={1}
                        max={50}
                        aria-label="الكمية"
                        value={line.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.draftId === line.draftId
                                ? { ...x, quantity: Math.max(1, Math.min(50, Number(e.target.value || 1))) }
                                : x
                            )
                          )
                        }
                        className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-center tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((x) => x.draftId !== line.draftId))}
                        aria-label="حذف الصنف"
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Logistics, Discounts & Notes */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="mo-status" className="block text-xs font-bold mb-1">حالة الشحنة</label>
              <select
                id="mo-status"
                value={shipmentStatus}
                onChange={(e) => setShipmentStatus(e.target.value as ShipmentStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold"
              >
                {(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"] as ShipmentStatus[]).map((st) => (
                  <option key={st} value={st}>{SHIPMENT_STATUS_LABELS_AR[st]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mo-payer" className="block text-xs font-bold mb-1">شحن على</label>
              <select
                id="mo-payer"
                value={shippingPayer}
                onChange={(e) => setShippingPayer(e.target.value as ShippingPayer)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="RECIPIENT">{SHIPPING_PAYER_LABELS_AR.RECIPIENT}</option>
                <option value="SENDER">{SHIPPING_PAYER_LABELS_AR.SENDER}</option>
              </select>
            </div>
            <div>
              <label htmlFor="mo-wb" className="block text-xs font-bold mb-1">رقم البوليصة (اختياري)</label>
              <input
                id="mo-wb"
                value={waybillNumber}
                onChange={(e) => setWaybillNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="mo-coupon" className="block text-xs font-bold mb-1">كود خصم (اختياري)</label>
              <input
                id="mo-coupon"
                dir="ltr"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="BIG10"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs uppercase"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="mo-disc" className="block text-xs font-bold mb-1">خصم يدوي (ج.م)</label>
              <input
                id="mo-disc"
                type="number"
                min={0}
                step="0.01"
                disabled={Boolean(couponCode.trim())}
                value={manualDiscountEgp}
                onChange={(e) => setManualDiscountEgp(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums disabled:bg-slate-100"
              />
            </div>
            <div className="col-span-2 sm:col-span-3">
              <label htmlFor="mo-notes" className="block text-xs font-bold mb-1">ملاحظات الشحنة / المحادثة</label>
              <input
                id="mo-notes"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="مثال: طلب من محادثة ماسنجر — الاتصال قبل التسليم"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          {/* 5. Live Total & Profit Preview */}
          {lines.length > 0 && (
            <div className="rounded-xl bg-[#FAF6F4] border border-[#E8D8D2] p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div>
                <p className="text-slate-500">المنتجات (بعد الباقات)</p>
                <p className="font-extrabold text-slate-900">{formatEgp(pricing.subtotalMinor, "ar")}</p>
                {pricing.savingsMinor > 0 && (
                  <p className="text-[11px] text-emerald-700 font-bold">توفير {formatEgp(pricing.savingsMinor, "ar")}</p>
                )}
              </div>
              <div>
                <p className="text-slate-500">الشحن</p>
                <p className="font-extrabold text-slate-900">{formatEgp(pricing.shippingFeeMinor, "ar")}</p>
              </div>
              <div>
                <p className="text-slate-500">الإجمالي المطلوب</p>
                <p className="font-extrabold text-[#B86B77] text-sm">{formatEgp(pricing.entryTotalMinor, "ar")}</p>
              </div>
              <div>
                <p className="text-slate-500">ربح الطلب المتوقع</p>
                <p className={`font-extrabold ${pricing.estProfitMinor >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                  {pricing.estProfitMinor >= 0 ? "+" : ""}
                  {formatEgp(pricing.estProfitMinor, "ar")}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold">
            إلغاء
          </button>
          <button
            type="submit"
            disabled={submitting || lines.length === 0}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? "جاري التسجيل…" : "تأكيد وتسجيل الطلب"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
