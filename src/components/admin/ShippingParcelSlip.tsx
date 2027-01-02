import type { ShippingPayer } from "@prisma/client";

export type SlipAmountMode = "detailed" | "plus_shipping" | "inclusive";

export interface ParcelSlipOrder {
  id: string;
  orderNumber: string;
  waybillNumber: string | null;
  recipientName: string;
  recipientPhone: string;
  recipientPhoneAlt: string | null;
  governorateNameAr: string;
  areaCity: string;
  addressLine: string;
  shippingPayer: ShippingPayer;
  subtotalMinor: number;
  discountMinor: number;
  shippingFeeMinor: number;
  entryTotalMinor: number;
  items: Array<{
    id: string;
    titleAr: string;
    size: string;
    colorNameAr: string;
    quantity: number;
  }>;
}

export function formatSlipEgp(minor: number): string {
  const val = minor / 100;
  if (Number.isInteger(val)) return String(val);
  return val.toFixed(2).replace(/\.?0+$/, "");
}

function formatSlipItems(items: ParcelSlipOrder["items"]): string[] {
  const groups = new Map<string, ParcelSlipOrder["items"]>();
  for (const item of items) {
    const list = groups.get(item.titleAr);
    if (list) {
      list.push(item);
    } else {
      groups.set(item.titleAr, [item]);
    }
  }

  const lines: string[] = [];
  for (const [titleAr, group] of groups.entries()) {
    const parts = group.map((it) => {
      const hasSize = it.size && it.size !== "ONE_SIZE";
      const sizePart = hasSize ? `المقاس ${it.size}` : "";
      const colorPart = it.colorNameAr ? `اللون: ${it.colorNameAr}` : "";
      const detail = [sizePart, colorPart].filter(Boolean).join(" / ");
      return detail ? `${detail} (×${it.quantity})` : `×${it.quantity}`;
    });
    lines.push(`${titleAr} — ${parts.join("، ")}`);
  }
  return lines;
}

function formatAmountText(order: ParcelSlipOrder, amountMode: SlipAmountMode): string {
  if (order.shippingPayer === "SENDER") {
    return `${formatSlipEgp(order.entryTotalMinor)} جنية (الشحن على الراسل)`;
  }

  const subtotalAfterDiscountMinor = Math.max(0, order.subtotalMinor - order.discountMinor);
  if (amountMode === "plus_shipping") {
    return `${formatSlipEgp(subtotalAfterDiscountMinor)} جنية + مصاريف الشحن`;
  }
  if (amountMode === "inclusive") {
    return `${formatSlipEgp(order.entryTotalMinor)} جنية شامل الشحن`;
  }
  return `${formatSlipEgp(subtotalAfterDiscountMinor)} جنية + مصاريف الشحن (${formatSlipEgp(order.shippingFeeMinor)} جنية) — الإجمالي: ${formatSlipEgp(order.entryTotalMinor)} جنية`;
}

export default function ShippingParcelSlip({
  order,
  senderPhone,
  amountMode = "detailed",
}: {
  order: ParcelSlipOrder;
  senderPhone: string;
  amountMode?: SlipAmountMode;
}) {
  const fullAddress = [order.governorateNameAr, order.areaCity, order.addressLine]
    .filter((s) => Boolean(s && s.trim()))
    .join(" – ");
  const itemLines = formatSlipItems(order.items);
  const amountText = formatAmountText(order, amountMode);

  return (
    <section
      dir="rtl"
      className="border-2 border-black bg-white text-black break-inside-avoid print:break-inside-avoid"
    >
      <div className="flex items-stretch">
        {/* Main 6-Row Table */}
        <div className="flex-1 min-w-0">
          <table className="w-full border-collapse text-[13px] print:text-[11px] leading-snug">
            <tbody>
              {/* Row 1: Recipient Name */}
              <tr className="border-b border-black">
                <th className="w-[33%] font-extrabold border-e-2 border-black px-2.5 py-1.5 print:py-1 bg-white text-black text-start align-middle">
                  اسم المرسل إليه
                </th>
                <td className="w-[67%] font-bold px-2.5 py-1.5 print:py-1 text-black align-middle">
                  <span>{order.recipientName}</span>
                  <span
                    dir="ltr"
                    className="ms-2 inline-block text-[11px] print:text-[9.5px] font-semibold text-neutral-700 tabular-nums"
                  >
                    #{order.orderNumber}
                    {order.waybillNumber ? ` · ${order.waybillNumber}` : ""}
                  </span>
                </td>
              </tr>

              {/* Row 2: Address */}
              <tr className="border-b border-black">
                <th className="w-[33%] font-extrabold border-e-2 border-black px-2.5 py-1.5 print:py-1 bg-white text-black text-start align-middle">
                  العنوان
                </th>
                <td className="w-[67%] font-bold px-2.5 py-1.5 print:py-1 text-black align-middle break-words">
                  {fullAddress}
                </td>
              </tr>

              {/* Row 3: Recipient Phone */}
              <tr className="border-b border-black">
                <th className="w-[33%] font-extrabold border-e-2 border-black px-2.5 py-1.5 print:py-1 bg-white text-black text-start align-middle">
                  تليفون
                </th>
                <td className="w-[67%] font-bold px-2.5 py-1.5 print:py-1 text-black align-middle">
                  <span dir="ltr" className="inline-block tabular-nums">
                    {order.recipientPhone}
                    {order.recipientPhoneAlt ? ` / ${order.recipientPhoneAlt}` : ""}
                  </span>
                </td>
              </tr>

              {/* Row 4: Sender Phone */}
              <tr className="border-b border-black">
                <th className="w-[33%] font-extrabold border-e-2 border-black px-2.5 py-1.5 print:py-1 bg-white text-black text-start align-middle">
                  تليفون الراسل
                </th>
                <td className="w-[67%] font-bold px-2.5 py-1.5 print:py-1 text-black align-middle">
                  <span dir="ltr" className="inline-block tabular-nums">
                    {senderPhone}
                  </span>
                </td>
              </tr>

              {/* Row 5: Item(s) */}
              <tr className="border-b border-black">
                <th className="w-[33%] font-extrabold border-e-2 border-black px-2.5 py-1.5 print:py-1 bg-white text-black text-start align-middle">
                  الصنف
                </th>
                <td className="w-[67%] font-bold px-2.5 py-1.5 print:py-1 text-black align-middle">
                  {itemLines.length > 0 ? (
                    <div className="space-y-0.5">
                      {itemLines.map((line, idx) => (
                        <div key={idx}>{line}</div>
                      ))}
                    </div>
                  ) : (
                    <span>—</span>
                  )}
                </td>
              </tr>

              {/* Row 6: Amount Due */}
              <tr>
                <th className="w-[33%] font-extrabold border-e-2 border-black px-2.5 py-1.5 print:py-1 bg-white text-black text-start align-middle">
                  المبلغ المطلوب من المرسل إليه
                </th>
                <td className="w-[67%] font-extrabold px-2.5 py-1.5 print:py-1 text-black text-[13.5px] print:text-[11.5px] align-middle tabular-nums">
                  {amountText}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Left Brand Mark Column (end side in RTL) */}
        <div className="w-[26mm] sm:w-[30mm] print:w-[26mm] shrink-0 border-s-2 border-black flex flex-col items-center justify-center px-2 py-2 text-center bg-white">
          <span
            translate="no"
            className="text-base print:text-sm font-black tracking-tight text-black leading-tight"
          >
            Big Store
          </span>
          <span className="text-[11px] print:text-[9.5px] font-bold text-black mt-0.5">
            بيج ستور
          </span>
          <span className="block w-10 border-t border-black my-1.5" aria-hidden="true" />
          <span className="text-[9.5px] print:text-[8.5px] font-bold text-neutral-800 leading-tight">
            المعاينة قبل الاستلام
          </span>
        </div>
      </div>
    </section>
  );
}
