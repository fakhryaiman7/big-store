"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Printer } from "lucide-react";
import ShippingParcelSlip, {
  type ParcelSlipOrder,
  type SlipAmountMode,
} from "./ShippingParcelSlip";

const AMOUNT_MODES: Array<{ value: SlipAmountMode; label: string }> = [
  { value: "detailed", label: "تفصيل (افتراضي)" },
  { value: "plus_shipping", label: "المبلغ + مصاريف الشحن" },
  { value: "inclusive", label: "شامل الشحن" },
];

export default function ShippingSlipsPrintView({
  orders,
  senderPhone,
  docTitle,
  isBulk = false,
}: {
  orders: ParcelSlipOrder[];
  senderPhone: string;
  docTitle: string;
  isBulk?: boolean;
}) {
  const [amountMode, setAmountMode] = useState<SlipAmountMode>("detailed");

  function handlePrint() {
    const prev = document.title;
    document.title = docTitle;
    window.print();
    setTimeout(() => {
      document.title = prev;
    }, 800);
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-100 print:bg-white text-black">
      {/* Toolbar hidden on print */}
      <div className="print:hidden sticky top-0 z-20 bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 hover:text-white"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة للطلبات</span>
          </Link>
          <span className="text-xs font-semibold text-slate-400 tabular-nums">
            عدد البوالص: {orders.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Amount wording toggle */}
          <div
            role="group"
            aria-label="صيغة المبلغ على البوليصة"
            className="inline-flex flex-wrap items-center rounded-lg bg-slate-800 p-1 gap-1"
          >
            {AMOUNT_MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setAmountMode(m.value)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  amountMode === m.value
                    ? "bg-white text-slate-900"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={orders.length === 0}
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B86B77] text-white text-xs sm:text-sm font-bold hover:bg-[#9B5460] disabled:opacity-50"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>طباعة الآن</span>
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <main className="mx-auto my-6 print:my-0 bg-white print:shadow-none shadow-lg w-full max-w-[210mm] p-5 sm:p-6 print:p-0">
        {orders.length === 0 ? (
          <div className="py-16 text-center space-y-4">
            <p className="text-base font-bold text-slate-700">
              لا توجد طلبات مؤكدّة أو محددة للطباعة حالياً
            </p>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-[#B86B77]"
            >
              <span>العودة لصفحة الطلبات</span>
            </Link>
          </div>
        ) : (
          <div>
            {orders.map((order, idx) => (
              <div key={order.id}>
                <ShippingParcelSlip
                  order={order}
                  senderPhone={senderPhone}
                  amountMode={amountMode}
                />
                {isBulk && idx < orders.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="my-3 print:my-2 flex items-center gap-2 print:break-before-avoid"
                  >
                    <span className="text-[10px] text-gray-500 select-none leading-none">
                      ✂
                    </span>
                    <div className="flex-1 border-b border-dashed border-gray-400" />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
