import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminRedirect } from "@/lib/auth";
import { getSiteSettings } from "@/lib/cms";
import {
  formatDateDDMMYYYY,
  formatInvoiceAmount,
  SHIPMENT_STATUS_LABELS_AR,
  SHIPPING_PAYER_LABELS_AR,
} from "@/lib/format";
import InvoicePrintToolbar from "@/components/admin/InvoicePrintToolbar";

export const dynamic = "force-dynamic";

export default async function SettlementPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminRedirect();
  const { id } = await params;

  const [record, settings] = await Promise.all([
    prisma.paymentRecord.findUnique({
      where: { id },
      include: {
        orders: {
          orderBy: [{ createdAt: "asc" }, { orderNumber: "asc" }],
        },
      },
    }),
    getSiteSettings(),
  ]);

  if (!record) notFound();

  const logoUrl = settings.invoice.logoUrl || settings.brand.logoUrl;
  const docTitle = `${record.clientDisplayName} - فاتورة رقم - ${record.code}`;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-100 print:bg-white text-[#111827]">
      <InvoicePrintToolbar docTitle={docTitle} />

      {/* A4 Portrait Printable Sheet */}
      <article className="mx-auto my-6 print:my-0 bg-white print:shadow-none shadow-lg w-full max-w-[210mm] min-h-[297mm] p-6 sm:p-8 print:p-0 overflow-hidden">
        {/* Top Header Row: Logo (left) + Centered Title */}
        <header className="flex items-center justify-between gap-4 pb-5">
          <div className="w-28 shrink-0" aria-hidden="true" />
          <div className="text-center flex-1">
            <h1 className="text-2xl print:text-xl font-extrabold text-[#111827]">
              فاتورة سداد عميل
            </h1>
            <p className="text-base print:text-sm font-bold text-slate-600 mt-1 tabular-nums" dir="ltr">
              ( # {record.code} )
            </p>
          </div>
          <div className="w-28 shrink-0 flex justify-end">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={settings.brand.nameEn}
                width={96}
                height={52}
                className="h-12 w-auto object-contain"
              />
            ) : (
              <div className="border-2 border-[#111827] rounded-xl px-3 py-1.5 text-center leading-none">
                <span translate="no" className="block text-xs font-extrabold tracking-tight">
                  BIG STORE
                </span>
                <span className="block text-[10px] font-bold text-[#B86B77] mt-0.5">
                  بيج ستور
                </span>
              </div>
            )}
          </div>
        </header>

        {/* Metadata Strip */}
        <div className="bg-[#F3F4F6] rounded-lg px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-2 text-sm print:text-[11px] font-bold border border-[#E5E7EB]">
          <div>
            <span className="text-slate-600 font-semibold">فاتورة سداد للسيد / </span>
            <span className="text-[#111827]">{record.clientDisplayName}</span>
          </div>
          <div className="tabular-nums">
            <span className="text-slate-600 font-semibold">تاريخ الفاتورة : </span>
            <span className="text-[#111827]">{formatDateDDMMYYYY(record.recordDate)}</span>
          </div>
        </div>

        {/* Exact 13-Column RTL Table (fits A4 portrait 194mm cleanly without overflow) */}
        <div className="w-full overflow-x-auto print:overflow-visible">
          <table className="print-table w-full table-fixed border-collapse border border-[#E5E7EB] text-[10px] print:text-[8.5px] leading-snug">
            <thead>
              <tr className="bg-[#F9FAFB] text-[#111827] font-extrabold">
                <th className="w-[3.2%] border border-[#E5E7EB] py-2 px-0.5 text-center">م</th>
                <th className="w-[7.8%] border border-[#E5E7EB] py-2 px-0.5 text-center">التاريخ</th>
                <th className="w-[6%] border border-[#E5E7EB] py-2 px-0.5 text-center">كود التاجر</th>
                <th className="w-[7%] border border-[#E5E7EB] py-2 px-0.5 text-center">رقم البوليصة</th>
                <th className="w-[12.5%] border border-[#E5E7EB] py-2 px-1 text-center">المستلم</th>
                <th className="w-[11%] border border-[#E5E7EB] py-2 px-1 text-center">العنوان</th>
                <th className="w-[6.5%] border border-[#E5E7EB] py-2 px-0.5 text-center">شحن على</th>
                <th className="w-[8.5%] border border-[#E5E7EB] py-2 px-0.5 text-center">حالة الشحنة</th>
                <th className="w-[7.5%] border border-[#E5E7EB] py-2 px-0.5 text-center">إجمالي الشحنة عند الإدخال</th>
                <th className="w-[6.5%] border border-[#E5E7EB] py-2 px-0.5 text-center">الإجمالي</th>
                <th className="w-[6%] border border-[#E5E7EB] py-2 px-0.5 text-center">قيمة الشحن</th>
                <th className="w-[6%] border border-[#E5E7EB] py-2 px-0.5 text-center">رقم سند بيك اب</th>
                <th className="w-[11.5%] border border-[#E5E7EB] py-2 px-1 text-center">ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {record.orders.map((o, idx) => {
                const isPickupRow = !o.waybillNumber && Boolean(o.pickupReceiptNumber);
                return (
                  <tr key={o.id} className={idx % 2 === 1 ? "bg-slate-50/50" : "bg-white"}>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center font-bold tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center tabular-nums">
                      {formatDateDDMMYYYY(o.createdAt)}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center break-words">
                      {o.merchantCode || ""}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center font-semibold tabular-nums break-all">
                      {o.waybillNumber || ""}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-1 text-center break-words">
                      {isPickupRow ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <>
                          <div className="font-bold">{o.recipientName}</div>
                          <div className="tabular-nums text-[9px] print:text-[7.8px]" dir="ltr">
                            {o.recipientPhone}
                            {o.recipientPhoneAlt ? ` / ${o.recipientPhoneAlt}` : ""}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-1 text-center break-words">
                      {isPickupRow ? (
                        ""
                      ) : (
                        <>
                          {o.areaCity} {o.governorateNameAr}
                        </>
                      )}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center">
                      {isPickupRow ? "" : SHIPPING_PAYER_LABELS_AR[o.shippingPayer]}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center font-semibold">
                      {isPickupRow ? "" : SHIPMENT_STATUS_LABELS_AR[o.shipmentStatus]}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center tabular-nums">
                      {isPickupRow ? "" : formatInvoiceAmount(o.entryTotalMinor)}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center font-bold tabular-nums">
                      {isPickupRow ? "" : formatInvoiceAmount(o.collectedTotalMinor)}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center tabular-nums">
                      {isPickupRow
                        ? `-${formatInvoiceAmount(o.shippingFeeMinor)}`
                        : formatInvoiceAmount(o.shippingFeeMinor)}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-0.5 text-center break-words font-bold tabular-nums">
                      {o.pickupReceiptNumber || ""}
                    </td>
                    <td className="border border-[#E5E7EB] py-1.5 px-1 text-center break-words">
                      {o.adminNotes || ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Summary Card */}
        <div className="mt-5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 break-inside-avoid">
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-600">إجمالي قيمة السداد</p>
            <p className="text-2xl print:text-xl font-extrabold text-[#DC2626] tabular-nums">
              {formatInvoiceAmount(record.amountMinor)}
            </p>
          </div>
          <div className="space-y-1 text-end">
            <p className="text-xs font-bold text-slate-600">طريقة السداد</p>
            <p className="text-base print:text-sm font-extrabold text-[#DC2626]">
              {record.paymentMethodLabel}
            </p>
          </div>
        </div>

        {/* Signature Block */}
        <div className="mt-8 space-y-4 text-sm print:text-xs font-bold text-[#111827] break-inside-avoid">
          <p>الاسم : ............................................................</p>
          <p>التوقيع : ..........................................................</p>
        </div>
      </article>
    </div>
  );
}
