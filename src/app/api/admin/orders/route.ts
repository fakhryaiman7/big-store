import { NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import {
  calculateCodInsuranceFeeMinor,
  calculateCouponDiscount,
  calculateProductLinesTotal,
} from "@/lib/pricing";
import { getSiteSettings } from "@/lib/cms";
import { sendLowStockTelegramAlerts, type StockTransitionInput } from "@/lib/telegram";
import type { OrderSource, Prisma, ShipmentStatus } from "@prisma/client";

const VALID_SOURCES = new Set<OrderSource>(["WEBSITE", "MESSENGER", "FACEBOOK", "PHONE"]);

const manualOrderSchema = z.object({
  orderSource: z.enum(["WEBSITE", "MESSENGER", "FACEBOOK", "PHONE"]).default("MESSENGER"),
  recipientName: z.string().trim().min(2, "اسم العميل مطلوب").max(100),
  recipientPhone: z.string().trim().min(8, "رقم الهاتف غير صحيح").max(20),
  recipientPhoneAlt: z.string().trim().max(20).optional().nullable(),
  governorateId: z.string().min(1, "اختر المحافظة"),
  areaCity: z.string().trim().min(2, "المدينة / المنطقة مطلوبة").max(100),
  addressLine: z.string().trim().min(4, "العنوان بالتفصيل مطلوب").max(300),
  shippingPayer: z.enum(["RECIPIENT", "SENDER"]).default("RECIPIENT"),
  shipmentStatus: z.enum(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"]).default("CONFIRMED"),
  waybillNumber: z.string().trim().max(50).optional().nullable(),
  couponCode: z.string().trim().max(40).optional().nullable(),
  manualDiscountMinor: z.number().int().min(0).optional().default(0),
  shippingFeeMinorOverride: z.number().int().min(0).optional().nullable(),
  adminNotes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1).optional().nullable(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, "أضف منتجاً واحداً على الأقل"),
});

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const status = searchParams.get("status") as ShipmentStatus | null;
  const sourceParam = searchParams.get("source") as OrderSource | null;
  const source = sourceParam && VALID_SOURCES.has(sourceParam) ? sourceParam : undefined;
  const governorateId = searchParams.get("governorateId") || undefined;

  const where: Prisma.OrderWhereInput = {
    ...(status ? { shipmentStatus: status } : {}),
    ...(source ? { orderSource: source } : {}),
    ...(governorateId ? { governorateId } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { waybillNumber: { contains: q, mode: "insensitive" } },
            { recipientName: { contains: q, mode: "insensitive" } },
            { recipientPhone: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orders = await prisma.order.findMany({
    where,
    include: {
      items: true,
      paymentRecord: { select: { id: true, code: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 250,
  });

  return NextResponse.json({ orders });
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const parsed = manualOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات الطلب غير مكتملة" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const settings = await getSiteSettings();

  try {
    const { order, stockTransitions } = await prisma.$transaction(
      async (tx) => {
        const gov = await tx.shippingGovernorate.findUnique({
          where: { id: data.governorateId },
        });
        if (!gov) {
          throw { status: 400, message: "المحافظة المختارة غير موجودة" };
        }

        const uniqueProductIds = Array.from(new Set(data.items.map((i) => i.productId)));
        const dbProducts = await tx.product.findMany({
          where: { id: { in: uniqueProductIds } },
          include: {
            images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
            variants: true,
            packTiers: { where: { isActive: true }, orderBy: { minQuantity: "asc" } },
          },
        });
        const prodMap = new Map(dbProducts.map((p) => [p.id, p]));

        const qtyByProduct = new Map<string, number>();
        const stockTransitionMap = new Map<string, StockTransitionInput>();
        const preparedLines: Array<{
          productId: string;
          variantId: string | null;
          titleAr: string;
          titleEn: string;
          size: string;
          colorNameAr: string;
          quantity: number;
          unitPriceMinor: number;
          unitCostMinor: number;
          lineTotalMinor: number;
          imageUrl: string | null;
        }> = [];

        for (const reqItem of data.items) {
          const prod = prodMap.get(reqItem.productId);
          if (!prod) {
            throw { status: 404, message: "أحد المنتجات المختارة غير موجود" };
          }
          qtyByProduct.set(prod.id, (qtyByProduct.get(prod.id) ?? 0) + reqItem.quantity);

          if (prod.variants.length > 0 && !reqItem.variantId) {
            throw { status: 400, message: `يجب تحديد المقاس واللون للمنتج "${prod.titleAr}"` };
          }

          let chosenVariant = null;
          if (reqItem.variantId) {
            chosenVariant = prod.variants.find((v) => v.id === reqItem.variantId) ?? null;
            if (!chosenVariant) {
              throw { status: 400, message: `الخيار المحدد للمنتج "${prod.titleAr}" غير صالح` };
            }
            const updated = await tx.productVariant.updateMany({
              where: { id: chosenVariant.id, stock: { gte: reqItem.quantity } },
              data: { stock: { decrement: reqItem.quantity } },
            });
            if (updated.count === 0) {
              throw {
                status: 409,
                message: `المخزون غير كافٍ للمنتج "${prod.titleAr}" (${chosenVariant.size} - ${chosenVariant.colorNameAr})`,
              };
            }
            const existingTrans = stockTransitionMap.get(chosenVariant.id);
            if (existingTrans) {
              existingTrans.newStock = Math.max(0, existingTrans.newStock - reqItem.quantity);
            } else {
              stockTransitionMap.set(chosenVariant.id, {
                productId: prod.id,
                productTitleAr: prod.titleAr,
                variantId: chosenVariant.id,
                sku: chosenVariant.sku,
                size: chosenVariant.size,
                colorNameAr: chosenVariant.colorNameAr,
                previousStock: chosenVariant.stock,
                newStock: Math.max(0, chosenVariant.stock - reqItem.quantity),
              });
            }
          }

          const unitPriceMinor = chosenVariant?.priceMinor ?? prod.priceMinor;
          preparedLines.push({
            productId: prod.id,
            variantId: chosenVariant?.id ?? null,
            titleAr: prod.titleAr,
            titleEn: prod.titleEn,
            size: chosenVariant?.size ?? "ONE_SIZE",
            colorNameAr: chosenVariant?.colorNameAr ?? "أساسي",
            quantity: reqItem.quantity,
            unitPriceMinor,
            unitCostMinor: chosenVariant?.costPriceMinor ?? prod.costPriceMinor ?? 0,
            lineTotalMinor: unitPriceMinor * reqItem.quantity,
            imageUrl: prod.images[0]?.url ?? null,
          });
        }

        // Apply multi-pack bundle tiers cleanly per product (adding per-variant price deltas)
        let subtotalMinor = 0;
        for (const [productId, totalQty] of qtyByProduct.entries()) {
          const prod = prodMap.get(productId)!;
          const linesForProd = preparedLines.filter((l) => l.productId === productId);
          const packCalc = calculateProductLinesTotal(
            prod.priceMinor,
            linesForProd.map((l) => ({ unitPriceMinor: l.unitPriceMinor, quantity: l.quantity })),
            prod.packTiers
          );
          subtotalMinor += packCalc.totalMinor;

          if (packCalc.savingsMinor > 0 && linesForProd.length > 0) {
            let remainingSavings = packCalc.savingsMinor;
            for (let i = 0; i < linesForProd.length; i++) {
              const l = linesForProd[i];
              const shareSavings =
                i === linesForProd.length - 1
                  ? remainingSavings
                  : Math.round((packCalc.savingsMinor * l.quantity) / totalQty);
              remainingSavings -= shareSavings;
              l.lineTotalMinor = Math.max(0, l.lineTotalMinor - shareSavings);
              l.unitPriceMinor = Math.round(l.lineTotalMinor / l.quantity);
            }
          }
        }

        // Apply coupon code OR manual discount (clamped to subtotalMinor)
        let discountMinor = 0;
        let appliedCouponCode: string | null = null;
        if (data.couponCode && data.couponCode.trim().length > 0) {
          const normalized = data.couponCode.trim().toUpperCase();
          const coupon = await tx.coupon.findUnique({ where: { code: normalized } });
          const check = calculateCouponDiscount(subtotalMinor, coupon);
          if (!check.valid || !coupon) {
            throw { status: 400, message: check.reasonAr || "كود الخصم غير صالح" };
          }
          const inc = await tx.coupon.updateMany({
            where: {
              id: coupon.id,
              isActive: true,
              AND: [
                { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
                ...(coupon.maxUses !== null ? [{ usedCount: { lt: coupon.maxUses } }] : []),
              ],
            },
            data: { usedCount: { increment: 1 } },
          });
          if (inc.count === 0) {
            throw { status: 400, message: "تم استنفاد الحد الأقصى لاستخدام كود الخصم" };
          }
          discountMinor = check.discountMinor;
          appliedCouponCode = coupon.code;
        } else if (data.manualDiscountMinor > 0) {
          discountMinor = Math.min(subtotalMinor, data.manualDiscountMinor);
        }

        // Auto-link returning customer by normalized phone (no email required)
        const digits = data.recipientPhone.replace(/\D/g, "");
        const matchedCustomer = digits.length >= 8
          ? await tx.user.findFirst({
              where: {
                role: "CUSTOMER",
                OR: [
                  { phone: data.recipientPhone },
                  { phone: { endsWith: digits.slice(-10) } },
                ],
              },
              select: { id: true },
            })
          : null;

        const productNetMinor = Math.max(0, subtotalMinor - discountMinor);
        const hasOverride =
          data.shippingFeeMinorOverride !== undefined && data.shippingFeeMinorOverride !== null;
        const baseShippingFeeMinor = hasOverride
          ? data.shippingFeeMinorOverride!
          : gov.shippingFeeMinor;
        const codInsuranceFeeMinor =
          !hasOverride && data.shippingPayer === "RECIPIENT"
            ? calculateCodInsuranceFeeMinor(
                productNetMinor + baseShippingFeeMinor,
                settings.shipping.enableHighValueCodInsurance
              )
            : 0;
        const shippingFeeMinor = baseShippingFeeMinor + codInsuranceFeeMinor;

        const entryTotalMinor =
          productNetMinor + (data.shippingPayer === "RECIPIENT" ? shippingFeeMinor : 0);

        const randomSuffix = Math.floor(100000 + Math.random() * 900000);
        const count = await tx.order.count();
        const orderNumber = `BS-${1001 + count}-${String(randomSuffix).slice(0, 3)}`;
        const waybillNumber = data.waybillNumber || String(120000 + count + 1);

        const noteParts: string[] = [];
        if (appliedCouponCode) noteParts.push(`كود خصم: ${appliedCouponCode}`);
        if (data.adminNotes) noteParts.push(data.adminNotes);

        const created = await tx.order.create({
          data: {
            orderNumber,
            userId: matchedCustomer?.id ?? null,
            orderSource: data.orderSource,
            waybillNumber,
            recipientName: data.recipientName,
            recipientPhone: data.recipientPhone,
            recipientPhoneAlt: data.recipientPhoneAlt || null,
            governorateId: gov.id,
            governorateNameAr: gov.nameAr,
            areaCity: data.areaCity,
            addressLine: data.addressLine,
            shippingPayer: data.shippingPayer,
            shipmentStatus: data.shipmentStatus,
            subtotalMinor,
            discountMinor,
            couponCode: appliedCouponCode,
            entryTotalMinor,
            collectedTotalMinor: entryTotalMinor,
            shippingFeeMinor,
            paymentMethod: "COD",
            paymentRecordId: null,
            adminNotes: noteParts.length > 0 ? noteParts.join(" · ") : null,
            items: { create: preparedLines },
          },
          include: {
            items: true,
            paymentRecord: { select: { id: true, code: true } },
          },
        });

        return { order: created, stockTransitions: Array.from(stockTransitionMap.values()) };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    // Non-blocking Telegram low-stock / out-of-stock alert
    try {
      after(async () => {
        await sendLowStockTelegramAlerts({
          orderNumber: order.orderNumber,
          transitions: stockTransitions,
        });
      });
    } catch {
      void sendLowStockTelegramAlerts({
        orderNumber: order.orderNumber,
        transitions: stockTransitions,
      });
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "status" in err && "message" in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("Manual order create error:", err);
    return NextResponse.json({ error: "تعذر إنشاء الطلب اليدوي" }, { status: 500 });
  }
}
