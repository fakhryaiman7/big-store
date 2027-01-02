import { NextResponse, after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuthApi } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  calculateCodInsuranceFeeMinor,
  calculateCouponDiscount,
  calculateProductLinesTotal,
} from "@/lib/pricing";
import { getSiteSettings } from "@/lib/cms";
import { PUBLIC_ORDER_SELECT } from "@/lib/public-selects";
import { sendLowStockTelegramAlerts, sendNewOrderTelegramAlert, type StockTransitionInput } from "@/lib/telegram";

const createOrderSchema = z.object({
  recipientName: z.string().trim().min(2, "الاسم مطلوب").max(100),
  recipientPhone: z.string().trim().min(8, "رقم الهاتف غير صحيح").max(20),
  recipientPhoneAlt: z.string().trim().max(20).optional().nullable(),
  governorateId: z.string().min(1, "اختر المحافظة"),
  areaCity: z.string().trim().min(2, "المدينة / المنطقة مطلوبة").max(100),
  addressLine: z.string().trim().min(5, "العنوان بالتفصيل مطلوب").max(300),
  customerNotes: z.string().trim().max(500).optional().nullable(),
  couponCode: z.string().trim().max(40).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1).optional().nullable(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, "السلة فارغة"),
});

export async function POST(req: Request) {
  const { session, error } = await requireAuthApi();
  if (error) return error;

  const ip = getClientIp(req);
  const rl = await checkRateLimit(`order:${session.userId}:${ip}`, 20, 300);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "تم إرسال عدة طلبات متتالية. يرجى الانتظار قليلاً." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "بيانات الطلب غير مكتملة" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const settings = await getSiteSettings();

  try {
    const { order, stockTransitions } = await prisma.$transaction(async (tx) => {
      const gov = await tx.shippingGovernorate.findUnique({
        where: { id: data.governorateId },
      });
      if (!gov || !gov.isActive) {
        throw { status: 400, message: "المحافظة المختارة غير متاحة للشحن حالياً" };
      }

      // Fetch all referenced products with images, variants & active pack tiers
      const uniqueProductIds = Array.from(new Set(data.items.map((i) => i.productId)));
      const dbProducts = await tx.product.findMany({
        where: { id: { in: uniqueProductIds }, isActive: true },
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
          variants: true,
          packTiers: { where: { isActive: true }, orderBy: { minQuantity: "asc" } },
        },
      });
      const prodMap = new Map(dbProducts.map((p) => [p.id, p]));

      // Validate stock atomically per variant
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
          throw { status: 404, message: "أحد المنتجات لم يعد متوفراً" };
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
              message: `الكمية المطلوبة غير متوفرة حالياً من "${prod.titleAr}" (${chosenVariant.size} - ${chosenVariant.colorNameAr})`,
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
        const regularLineTotal = unitPriceMinor * reqItem.quantity;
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
          lineTotalMinor: regularLineTotal,
          imageUrl: prod.images[0]?.url ?? null,
        });
      }

      // Compute multi-pack pricing strictly on the server grouped by product (adding per-variant price deltas)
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

        // Distribute bundle savings proportionally by quantity so special-size deltas stay intact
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

      // Compute coupon discount strictly on the server with per-user reuse guard + atomic limit increment
      let discountMinor = 0;
      let appliedCouponCode: string | null = null;
      if (data.couponCode) {
        const normalized = data.couponCode.toUpperCase();
        const coupon = await tx.coupon.findUnique({ where: { code: normalized } });
        const check = calculateCouponDiscount(subtotalMinor, coupon);
        if (!check.valid || !coupon) {
          throw { status: 400, message: check.reasonAr || "كود الخصم غير صالح" };
        }

        const priorUse = await tx.order.findFirst({
          where: {
            userId: session.userId,
            couponCode: coupon.code,
            shipmentStatus: { not: "CANCELLED" },
          },
          select: { id: true },
        });
        if (priorUse) {
          throw { status: 400, message: "لقد استخدمت كود الخصم هذا من قبل" };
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
      }

      const baseShippingFeeMinor = gov.shippingFeeMinor;
      const productNetMinor = Math.max(0, subtotalMinor - discountMinor);
      const codInsuranceFeeMinor = calculateCodInsuranceFeeMinor(
        productNetMinor + baseShippingFeeMinor,
        settings.shipping.enableHighValueCodInsurance
      );
      const shippingFeeMinor = baseShippingFeeMinor + codInsuranceFeeMinor;
      const entryTotalMinor = productNetMinor + shippingFeeMinor;

      // Sequential order number & waybill number
      const randomSuffix = Math.floor(100000 + Math.random() * 900000);
      const count = await tx.order.count();
      const orderNumber = `BS-${1001 + count}-${String(randomSuffix).slice(0, 3)}`;
      const waybillNumber = String(120000 + count + 1);

      const created = await tx.order.create({
        data: {
          orderNumber,
          userId: session.userId,
          waybillNumber,
          recipientName: data.recipientName,
          recipientPhone: data.recipientPhone,
          recipientPhoneAlt: data.recipientPhoneAlt || null,
          governorateId: gov.id,
          governorateNameAr: gov.nameAr,
          areaCity: data.areaCity,
          addressLine: data.addressLine,
          shippingPayer: "RECIPIENT",
          shipmentStatus: "PENDING",
          subtotalMinor,
          discountMinor,
          couponCode: appliedCouponCode,
          entryTotalMinor,
          collectedTotalMinor: entryTotalMinor,
          shippingFeeMinor,
          paymentMethod: "COD",
          paymentRecordId: null,
          customerNotes: data.customerNotes || null,
          adminNotes: appliedCouponCode ? `كود خصم: ${appliedCouponCode}` : null,
          items: { create: preparedLines },
        },
        select: PUBLIC_ORDER_SELECT,
      });

      return { order: created, stockTransitions: Array.from(stockTransitionMap.values()) };
    }, { maxWait: 10000, timeout: 20000 });

    // Non-blocking Telegram alerts (never delays or fails checkout)
    try {
      after(async () => {
        await Promise.all([
          sendNewOrderTelegramAlert({
            orderNumber: order.orderNumber,
            recipientName: order.recipientName,
            recipientPhone: order.recipientPhone,
            governorateNameAr: order.governorateNameAr,
            areaCity: order.areaCity,
            addressLine: order.addressLine,
            shippingFeeMinor: order.shippingFeeMinor,
            entryTotalMinor: order.entryTotalMinor,
            items: order.items.map((it) => ({
              titleAr: it.titleAr,
              size: it.size,
              colorNameAr: it.colorNameAr,
              quantity: it.quantity,
              lineTotalMinor: it.lineTotalMinor,
            })),
          }),
          sendLowStockTelegramAlerts({
            orderNumber: order.orderNumber,
            transitions: stockTransitions,
          }),
        ]);
      });
    } catch {
      void sendNewOrderTelegramAlert({
        orderNumber: order.orderNumber,
        recipientName: order.recipientName,
        recipientPhone: order.recipientPhone,
        governorateNameAr: order.governorateNameAr,
        areaCity: order.areaCity,
        addressLine: order.addressLine,
        shippingFeeMinor: order.shippingFeeMinor,
        entryTotalMinor: order.entryTotalMinor,
        items: order.items.map((it) => ({
          titleAr: it.titleAr,
          size: it.size,
          colorNameAr: it.colorNameAr,
          quantity: it.quantity,
          lineTotalMinor: it.lineTotalMinor,
        })),
      });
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
    console.error("Create order error:", err);
    return NextResponse.json({ error: "حدث خطأ أثناء إنشاء الطلب. حاول مرة أخرى." }, { status: 500 });
  }
}
