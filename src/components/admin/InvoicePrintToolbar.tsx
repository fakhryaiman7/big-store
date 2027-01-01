"use client";

import Link from "next/link";
import { Printer, Download, ArrowRight } from "lucide-react";

export default function InvoicePrintToolbar({ docTitle }: { docTitle: string }) {
  function handlePrint() {
    const prev = document.title;
    document.title = docTitle;
    window.print();
    setTimeout(() => {
      document.title = prev;
    }, 800);
  }

  return (
    <div className="print:hidden sticky top-0 z-20 bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
      <Link
        href="/admin/settlements"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-200 hover:text-white"
      >
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
        <span>العودة لسجلات السداد</span>
      </Link>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-slate-900 text-xs sm:text-sm font-bold hover:bg-slate-100"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          <span>طباعة الفاتورة</span>
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B86B77] text-white text-xs sm:text-sm font-bold hover:bg-[#9B5460]"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>تحميل PDF</span>
        </button>
      </div>
    </div>
  );
}
