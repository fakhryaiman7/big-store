import fs from "node:fs";
import path from "node:path";
import { PrismaClient, type ShipmentStatus, type ShippingPayer } from "@prisma/client";

interface ParsedRow {
  date: string;
  merchantCode: string | null;
  waybillNumber: string | null;
  pickupReceiptNumber: string | null;
  isPickupFee: boolean;
  recipientName: string;
  recipientPhone: string;
  recipientPhoneAlt: string | null;
  areaCity: string;
  govCode: string | null;
  shippingPayer: ShippingPayer;
  shipmentStatus: ShipmentStatus;
  entryTotalMinor: number;
  collectedTotalMinor: number;
  shippingFeeMinor: number;
  notes: string;
}

interface ParsedInvoice {
  invoiceNumber: number;
  invoiceDate: string;
  clientName: string;
  paymentMethod: string;
  printedTotalMinor: number;
  rows: ParsedRow[];
}

function formatMoney(minor: number): string {
  return (minor / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function buildAdminNote(rawNote: string, invoiceNumber: number): string {
  const tag = `فاتورة شرقية #${invoiceNumber}`;
  const cleaned = rawNote.trim();
  if (!cleaned) return tag;
  if (cleaned.includes(tag)) return cleaned;
  return `${cleaned} | ${tag}`;
}

async function main() {
  const dataPath = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.resolve(process.cwd(), "shop/parsed-invoices.json");

  if (!fs.existsSync(dataPath)) {
    throw new Error(`Parsed invoice JSON not found at: ${dataPath}`);
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set.");
  }

  const invoices: ParsedInvoice[] = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  if (!Array.isArray(invoices) || invoices.length === 0) {
    throw new Error("Parsed invoice JSON is empty.");
  }

  // Pre-flight validation before writing ANY row to PostgreSQL
  const seenWaybills = new Set<string>();
  const seenInvoiceNumbers = new Set<number>();

  for (const inv of invoices) {
    if (seenInvoiceNumbers.has(inv.invoiceNumber)) {
      throw new Error(`Duplicate invoiceNumber in input: ${inv.invoiceNumber}`);
    }
    seenInvoiceNumbers.add(inv.invoiceNumber);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(inv.invoiceDate)) {
      throw new Error(`Invalid invoiceDate for #${inv.invoiceNumber}: ${inv.invoiceDate}`);
    }

    let computedNetMinor = 0;
    for (let i = 0; i < inv.rows.length; i++) {
      const row = inv.rows[i];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
        throw new Error(`Invalid row date in #${inv.invoiceNumber} row ${i + 1}: ${row.date}`);
      }
      if (row.waybillNumber) {
        if (seenWaybills.has(row.waybillNumber)) {
          throw new Error(`Duplicate waybillNumber across input: ${row.waybillNumber}`);
        }
        seenWaybills.add(row.waybillNumber);
      } else if (!row.isPickupFee || !row.pickupReceiptNumber) {
        throw new Error(
          `Row ${i + 1} in invoice #${inv.invoiceNumber} lacks waybillNumber and is not a valid pickup-fee row.`
        );
      }
      computedNetMinor += row.collectedTotalMinor - row.shippingFeeMinor;
    }

    if (computedNetMinor !== inv.printedTotalMinor) {
      throw new Error(
        `RECONCILIATION MISMATCH on invoice #${inv.invoiceNumber}: computed ${computedNetMinor} (${formatMoney(
          computedNetMinor
        )}) != printed ${inv.printedTotalMinor} (${formatMoney(inv.printedTotalMinor)})`
      );
    }
  }

  const prisma = new PrismaClient();
  try {
    const govs = await prisma.shippingGovernorate.findMany({
      select: { id: true, code: true, nameAr: true },
    });
    const govMap = new Map(govs.map((g) => [g.code, g]));

    for (const inv of invoices) {
      for (const row of inv.rows) {
        if (row.govCode && !govMap.has(row.govCode)) {
          throw new Error(
            `Unknown govCode "${row.govCode}" in invoice #${inv.invoiceNumber} (waybill ${row.waybillNumber})`
          );
        }
      }
    }

    const stockBefore = await prisma.productVariant.findMany({
      orderBy: { id: "asc" },
      select: { id: true, stock: true },
    });

    let totalRowsProcessed = 0;
    let totalCreated = 0;
    let totalUpdated = 0;

    for (const inv of invoices) {
      const recordDate = new Date(`${inv.invoiceDate}T12:00:00.000Z`);

      await prisma.$transaction(async (tx) => {
        const settlement = await tx.paymentRecord.upsert({
          where: { code: inv.invoiceNumber },
          update: {
            recordDate,
            paidFrom: "من الشركة",
            paidTo: "للعميل",
            amountMinor: inv.printedTotalMinor,
            notes: `تم - ${inv.rows.length}`,
            paymentMethodLabel: inv.paymentMethod,
            clientDisplayName: inv.clientName,
          },
          create: {
            code: inv.invoiceNumber,
            recordDate,
            paidFrom: "من الشركة",
            paidTo: "للعميل",
            amountMinor: inv.printedTotalMinor,
            notes: `تم - ${inv.rows.length}`,
            paymentMethodLabel: inv.paymentMethod,
            clientDisplayName: inv.clientName,
          },
        });

        for (let i = 0; i < inv.rows.length; i++) {
          const row = inv.rows[i];
          const rowNum = i + 1;
          totalRowsProcessed += 1;

          const orderNumber = row.isPickupFee
            ? `SE-${inv.invoiceNumber}-PICKUP-${row.pickupReceiptNumber}`
            : `SE-${inv.invoiceNumber}-${row.waybillNumber}`;

          const createdAt = new Date(
            `${row.date}T12:${String(rowNum).padStart(2, "0")}:00.000Z`
          );

          const gov = row.govCode ? govMap.get(row.govCode) ?? null : null;
          const subtotalMinor = row.isPickupFee
            ? 0
            : row.collectedTotalMinor > 0
              ? Math.max(0, row.collectedTotalMinor - row.shippingFeeMinor)
              : Math.max(0, row.entryTotalMinor - row.shippingFeeMinor);

          const orderData = {
            orderNumber,
            orderSource: "MESSENGER" as const,
            merchantCode: row.merchantCode,
            waybillNumber: row.waybillNumber,
            pickupReceiptNumber: row.pickupReceiptNumber,
            recipientName: row.recipientName,
            recipientPhone: row.recipientPhone,
            recipientPhoneAlt: row.recipientPhoneAlt,
            governorateId: gov?.id ?? null,
            governorateNameAr: gov?.nameAr ?? "",
            areaCity: row.areaCity,
            addressLine: row.isPickupFee
              ? `سند بيك اب #${row.pickupReceiptNumber} — فاتورة شرقية #${inv.invoiceNumber}`
              : `${row.areaCity} — ${gov?.nameAr ?? ""}`.trim(),
            shippingPayer: row.shippingPayer,
            shipmentStatus: row.shipmentStatus,
            subtotalMinor,
            discountMinor: 0,
            couponCode: null,
            entryTotalMinor: row.entryTotalMinor,
            collectedTotalMinor: row.collectedTotalMinor,
            shippingFeeMinor: row.shippingFeeMinor,
            paymentMethod: "COD",
            adminNotes: buildAdminNote(row.notes, inv.invoiceNumber),
            paymentRecordId: settlement.id,
            createdAt,
          };

          const existing = await tx.order.findFirst({
            where: row.waybillNumber
              ? { OR: [{ orderNumber }, { waybillNumber: row.waybillNumber }] }
              : { orderNumber },
            select: { id: true },
          });

          if (existing) {
            await tx.order.update({
              where: { id: existing.id },
              data: orderData,
            });
            totalUpdated += 1;
          } else {
            await tx.order.create({
              data: orderData,
            });
            totalCreated += 1;
          }
        }
      }, { maxWait: 15000, timeout: 60000 });
    }

    // Assert zero stock mutation
    const stockAfter = await prisma.productVariant.findMany({
      orderBy: { id: "asc" },
      select: { id: true, stock: true },
    });
    const stockUnchanged =
      stockBefore.length === stockAfter.length &&
      stockBefore.every((b, idx) => b.id === stockAfter[idx].id && b.stock === stockAfter[idx].stock);

    if (!stockUnchanged) {
      throw new Error("CRITICAL: ProductVariant.stock changed during historical import!");
    }

    // Post-import DB reconciliation report
    const importedRecords = await prisma.paymentRecord.findMany({
      where: { code: { in: invoices.map((i) => i.invoiceNumber) } },
      include: {
        orders: {
          orderBy: [{ createdAt: "asc" }, { orderNumber: "asc" }],
        },
      },
      orderBy: { code: "asc" },
    });

    console.log(
      `\nIMPORT SUMMARY: invoices=${invoices.length}, rowsProcessed=${totalRowsProcessed}, created=${totalCreated}, updated=${totalUpdated}, stockUnchanged=${stockUnchanged}`
    );
    console.log(
      "--------------------------------------------------------------------------------------------------------------"
    );
    console.log(
      "Invoice | Date       | Rows | Deliv | Ret | RetSender | Partial | Pickup | Printed EGP | DB Net EGP | Match"
    );
    console.log(
      "--------------------------------------------------------------------------------------------------------------"
    );

    let grandPrinted = 0;
    let grandDbNet = 0;
    let grandRows = 0;

    for (const inv of invoices) {
      const rec = importedRecords.find((r) => r.code === inv.invoiceNumber);
      if (!rec) throw new Error(`Missing PaymentRecord after import: #${inv.invoiceNumber}`);

      const pickupCount = rec.orders.filter((o) => !o.waybillNumber && Boolean(o.pickupReceiptNumber)).length;
      const shipmentOrders = rec.orders.filter((o) => Boolean(o.waybillNumber));
      const deliveredCount = shipmentOrders.filter((o) => o.shipmentStatus === "DELIVERED").length;
      const returnedCount = shipmentOrders.filter((o) => o.shipmentStatus === "RETURNED").length;
      const retSenderCount = shipmentOrders.filter((o) => o.shipmentStatus === "RETURNED_TO_SENDER").length;
      const partialCount = shipmentOrders.filter((o) => o.shipmentStatus === "PARTIAL_RETURN").length;

      const dbNetMinor = rec.orders.reduce((sum, o) => sum + (o.collectedTotalMinor - o.shippingFeeMinor), 0);
      const isMatch = dbNetMinor === inv.printedTotalMinor && rec.amountMinor === inv.printedTotalMinor;

      grandPrinted += inv.printedTotalMinor;
      grandDbNet += dbNetMinor;
      grandRows += rec.orders.length;

      console.log(
        `#${String(rec.code).padEnd(6)} | ${inv.invoiceDate} | ${String(rec.orders.length).padStart(4)} | ${String(
          deliveredCount
        ).padStart(5)} | ${String(returnedCount).padStart(3)} | ${String(retSenderCount).padStart(
          9
        )} | ${String(partialCount).padStart(7)} | ${String(pickupCount).padStart(6)} | ${formatMoney(
          inv.printedTotalMinor
        ).padStart(11)} | ${formatMoney(dbNetMinor).padStart(10)} | ${isMatch ? "OK" : "FAIL"}`
      );

      if (!isMatch) {
        throw new Error(`POST-IMPORT MISMATCH for invoice #${rec.code}`);
      }
    }

    console.log(
      "--------------------------------------------------------------------------------------------------------------"
    );
    console.log(
      `TOTAL   |            | ${String(grandRows).padStart(4)} |       |     |           |         |        | ${formatMoney(
        grandPrinted
      ).padStart(11)} | ${formatMoney(grandDbNet).padStart(10)} | ${grandPrinted === grandDbNet ? "OK" : "FAIL"}`
    );

    const [totalSettlements, totalOrders] = await Promise.all([
      prisma.paymentRecord.count(),
      prisma.order.count(),
    ]);
    console.log(`\nDB TOTALS: PaymentRecord=${totalSettlements}, Order=${totalOrders}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("IMPORT FAILED:", err);
  process.exit(1);
});
