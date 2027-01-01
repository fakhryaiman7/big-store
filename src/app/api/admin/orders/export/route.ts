import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { formatDateDDMMYYYY, formatInvoiceAmount, SHIPMENT_STATUS_LABELS_AR, SHIPPING_PAYER_LABELS_AR } from "@/lib/format";

function csvCell(val: string | number | null | undefined): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;

  const orders = await prisma.order.findMany({ orderBy: { createdAt: "desc" } });
  const headers = [
    "رقم الطلب",
    "رقم البوليصة",
    "كود التاجر",
    "التاريخ",
    "المستلم",
    "الهاتف",
    "المحافظة",
    "المنطقة",
    "شحن على",
    "حالة الشحنة",
    "إجمالي عند الإدخال",
    "المحصّل",
    "الشحن",
    "الصافي",
    "رقم سند بيك اب",
    "ملاحظات",
  ];

  const lines = [headers.map(csvCell).join(",")];
  for (const o of orders) {
    lines.push(
      [
        o.orderNumber,
        o.waybillNumber,
        o.merchantCode,
        formatDateDDMMYYYY(o.createdAt),
        o.recipientName,
        o.recipientPhone,
        o.governorateNameAr,
        o.areaCity,
        SHIPPING_PAYER_LABELS_AR[o.shippingPayer],
        SHIPMENT_STATUS_LABELS_AR[o.shipmentStatus],
        formatInvoiceAmount(o.entryTotalMinor),
        formatInvoiceAmount(o.collectedTotalMinor),
        formatInvoiceAmount(o.shippingFeeMinor),
        formatInvoiceAmount(o.collectedTotalMinor - o.shippingFeeMinor),
        o.pickupReceiptNumber,
        o.adminNotes,
      ]
        .map(csvCell)
        .join(",")
    );
  }

  return new NextResponse("\uFEFF" + lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="big-store-orders.csv"',
    },
  });
}
