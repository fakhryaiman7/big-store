import type { DiscountType } from "@prisma/client";

export interface PackTierInput {
  minQuantity: number;
  packPriceMinor: number;
  isActive?: boolean;
}

/**
 * Calculates total minor-unit price for a given product quantity,
 * greedily applying the largest active multi-pack tiers first.
 * Example (Monaliza): 1 pc = 25000, 3 pcs = 70000, 4 pcs = 90000.
 * - qty 1 -> 25000
 * - qty 3 -> 70000
 * - qty 4 -> 90000
 * - qty 5 -> 90000 + 25000 = 115000
 */
export function calculateProductPackTotal(
  unitPriceMinor: number,
  quantity: number,
  packTiers: PackTierInput[]
): { totalMinor: number; effectiveUnitMinor: number; savingsMinor: number; appliedTierLabel?: string } {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { totalMinor: 0, effectiveUnitMinor: unitPriceMinor, savingsMinor: 0 };
  }

  const regularTotal = unitPriceMinor * quantity;
  const activeTiers = packTiers
    .filter((t) => (t.isActive ?? true) && t.minQuantity > 1 && t.packPriceMinor > 0)
    .sort((a, b) => b.minQuantity - a.minQuantity);

  if (activeTiers.length === 0) {
    return { totalMinor: regularTotal, effectiveUnitMinor: unitPriceMinor, savingsMinor: 0 };
  }

  // Exact DP for minimum price up to quantity (prevents suboptimal greedy splits like 6 = 3+3 vs 4+2)
  const dp = new Array<number>(quantity + 1).fill(Infinity);
  dp[0] = 0;

  for (let q = 1; q <= quantity; q++) {
    dp[q] = dp[q - 1] + unitPriceMinor;
    for (const tier of activeTiers) {
      if (q >= tier.minQuantity) {
        dp[q] = Math.min(dp[q], dp[q - tier.minQuantity] + tier.packPriceMinor);
      }
    }
  }

  const bestTotal = dp[quantity];
  const savingsMinor = Math.max(0, regularTotal - bestTotal);

  return {
    totalMinor: bestTotal,
    effectiveUnitMinor: Math.round(bestTotal / quantity),
    savingsMinor,
  };
}

export function calculateProductLinesTotal(
  basePriceMinor: number,
  lines: Array<{ unitPriceMinor: number; quantity: number }>,
  packTiers: PackTierInput[]
): { totalMinor: number; regularTotalMinor: number; savingsMinor: number } {
  let totalQty = 0;
  let regularTotalMinor = 0;
  let deltaMinor = 0;

  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) continue;
    totalQty += line.quantity;
    regularTotalMinor += line.unitPriceMinor * line.quantity;
    deltaMinor += (line.unitPriceMinor - basePriceMinor) * line.quantity;
  }

  if (totalQty <= 0) {
    return { totalMinor: 0, regularTotalMinor: 0, savingsMinor: 0 };
  }

  const basePack = calculateProductPackTotal(basePriceMinor, totalQty, packTiers);
  const totalMinor = Math.max(0, basePack.totalMinor + deltaMinor);
  return {
    totalMinor,
    regularTotalMinor,
    savingsMinor: Math.max(0, regularTotalMinor - totalMinor),
  };
}

export interface CouponForCalc {
  discountType: DiscountType;
  discountValue: number;
  minOrderMinor: number | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | string | null;
  isActive: boolean;
}

export function calculateCouponDiscount(
  subtotalMinor: number,
  coupon: CouponForCalc | null
): { valid: boolean; discountMinor: number; reasonAr?: string; reasonEn?: string } {
  if (!coupon) {
    return { valid: false, discountMinor: 0, reasonAr: "كود الخصم غير موجود", reasonEn: "Coupon not found" };
  }
  if (!coupon.isActive) {
    return { valid: false, discountMinor: 0, reasonAr: "كود الخصم غير مفعل حالياً", reasonEn: "Coupon is inactive" };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discountMinor: 0, reasonAr: "انتهت صلاحية كود الخصم", reasonEn: "Coupon has expired" };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, discountMinor: 0, reasonAr: "تم استنفاد الحد الأقصى لاستخدام الكود", reasonEn: "Coupon usage limit reached" };
  }
  if (coupon.minOrderMinor !== null && subtotalMinor < coupon.minOrderMinor) {
    const minEgp = (coupon.minOrderMinor / 100).toFixed(0);
    return {
      valid: false,
      discountMinor: 0,
      reasonAr: `الحد الأدنى للطلب لتفعيل الكود هو ${minEgp} ج.م`,
      reasonEn: `Minimum order for this coupon is ${minEgp} EGP`,
    };
  }

  let discountMinor = 0;
  if (coupon.discountType === "PERCENT") {
    const pct = Math.min(100, Math.max(0, coupon.discountValue));
    discountMinor = Math.round((subtotalMinor * pct) / 100);
  } else {
    discountMinor = Math.min(subtotalMinor, Math.max(0, coupon.discountValue));
  }

  return { valid: true, discountMinor };
}

export const COD_INSURANCE_THRESHOLD_MINOR = 200000; // 2,000 EGP

export function calculateCodInsuranceFeeMinor(codBaseMinor: number, enabled: boolean): number {
  if (!enabled || codBaseMinor <= COD_INSURANCE_THRESHOLD_MINOR) return 0;
  return Math.round((codBaseMinor - COD_INSURANCE_THRESHOLD_MINOR) * 0.01);
}

export function calculateOrderNetSettlement(order: {
  collectedTotalMinor: number;
  shippingFeeMinor: number;
}): number {
  return order.collectedTotalMinor - order.shippingFeeMinor;
}
