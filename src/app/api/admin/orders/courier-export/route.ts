import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { formatInvoiceAmount } from "@/lib/format";
import type { OrderSource, Prisma, ShipmentStatus } from "@prisma/client";

function csvCell(val: string | number | null | undefined): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const idsParam = searchParams.get("ids")?.trim();
  const statusParam = searchParams.get("status") as ShipmentStatus | null;
  const sourceParam = searchParams.get("source") as OrderSource | null;
  const q = searchParams.get("q")?.trim();

  let where: Prisma.OrderWhereInput;
  if (idsParam) {
    const ids = idsParam.split(",").map((s) => s.trim()).filter(Boolean);
    where = { id: { in: ids } };
  } else if (statusParam || sourceParam || q) {
    where = {
      ...(statusParam ? { shipmentStatus: statusParam } : {}),
      ...(sourceParam ? { orderSource: sourceParam } : {}),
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
  } else {
    // Default bulk courier export: all CONFIRMED orders ready for dispatch
    where = { shipmentStatus: "CONFIRMED" };
  }

  const orders = await prisma.order.findMany({
    where,
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });

  const headers = [
    "رقم الطلب",
    "اسم المستلم",
    "رقم الموبايل",
    "موبايل بديل",
    "المحافظة",
    "المنطقة والعنوان",
    "تفاصيل المنتجات والمقاسات",
    "إجمالي التحصيل (ج.م)",
    "قيمة الشحن",
    "السماح بفتح الشحنة",
    "ملاحظات",
  ];

  const lines = [headers.map(csvCell).join(",")];
  for (const o of orders) {
    const itemsSummary = o.items
      .map((it) => `${it.quantity}× ${it.titleAr} (${it.size} - ${it.colorNameAr})`)
      .join(" | ");
    const fullAddress = `${o.areaCity} — ${o.addressLine}`;
    const notes = [o.adminNotes, o.customerNotes].filter(Boolean).join(" / ");

    lines.push(
      [
        o.orderNumber,
        o.recipientName,
        o.recipientPhone,
        o.recipientPhoneAlt ?? "",
        o.governorateNameAr,
        fullAddress,
        itemsSummary,
        formatInvoiceAmount(o.collectedTotalMinor),
        formatInvoiceAmount(o.shippingFeeMinor),
        "نعم",
        notes,
      ]
        .map(csvCell)
        .join(",")
    );
  }

  return new NextResponse("\uFEFF" + lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="sharqia-express-sheet.csv"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
