import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const trackSchema = z.object({
  orderNumber: z.string().trim().min(3, "أدخل رقم الطلب").max(40),
  phone: z.string().trim().min(8, "أدخل رقم الموبايل الصحيح").max(25),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`track-order:${ip}`, 20, 300);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "عدد محاولات كبير جداً، يرجى المحاولة بعد قليل." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "البيانات غير مكتملة" },
      { status: 400 }
    );
  }

  const normalizedOrderNo = parsed.data.orderNumber.replace(/^#/, "").trim();
  const inputDigits = parsed.data.phone.replace(/\D/g, "");
  if (inputDigits.length < 8) {
    return NextResponse.json({ error: "رقم الموبايل غير صحيح" }, { status: 400 });
  }
  const tail = inputDigits.slice(-10);

  const order = await prisma.order.findFirst({
    where: {
      orderNumber: { equals: normalizedOrderNo, mode: "insensitive" },
    },
    select: {
      orderNumber: true,
      waybillNumber: true,
      recipientPhone: true,
      recipientPhoneAlt: true,
      governorateNameAr: true,
      areaCity: true,
      shipmentStatus: true,
      subtotalMinor: true,
      discountMinor: true,
      shippingFeeMinor: true,
      entryTotalMinor: true,
      createdAt: true,
      updatedAt: true,
      items: {
        select: {
          titleAr: true,
          titleEn: true,
          size: true,
          colorNameAr: true,
          quantity: true,
          lineTotalMinor: true,
          imageUrl: true,
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json(
      { error: "لم يتم العثور على طلب مطابق لرقم الطلب ورقم الموبايل." },
      { status: 404 }
    );
  }

  const phoneDigits = order.recipientPhone.replace(/\D/g, "");
  const altDigits = (order.recipientPhoneAlt || "").replace(/\D/g, "");
  const phoneMatches =
    (phoneDigits.length >= 8 && phoneDigits.endsWith(tail)) ||
    (altDigits.length >= 8 && altDigits.endsWith(tail));

  if (!phoneMatches) {
    return NextResponse.json(
      { error: "لم يتم العثور على طلب مطابق لرقم الطلب ورقم الموبايل." },
      { status: 404 }
    );
  }

  // Strictly return safe public fields only (no phone echo, no internal notes, no cost prices)
  return NextResponse.json({
    order: {
      orderNumber: order.orderNumber,
      waybillNumber: order.waybillNumber,
      governorateNameAr: order.governorateNameAr,
      areaCity: order.areaCity,
      shipmentStatus: order.shipmentStatus,
      subtotalMinor: order.subtotalMinor,
      discountMinor: order.discountMinor,
      shippingFeeMinor: order.shippingFeeMinor,
      entryTotalMinor: order.entryTotalMinor,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      items: order.items,
    },
  });
}
