"use client";

import { useState, useRef, useEffect } from "react";
import { Check, MessageCircle } from "lucide-react";
import type { Locale } from "@/lib/format";

export default function OrderConfirmationMessengerButton({
  messengerUrl,
  orderSummaryText,
  locale,
}: {
  messengerUrl: string;
  orderSummaryText: string;
  locale: Locale;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleClick() {
    try {
      await navigator.clipboard?.writeText(orderSummaryText);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 4000);
    } catch {
      // Clipboard may be unavailable in restricted contexts; still open Messenger
    }

    const separator = messengerUrl.includes("?") ? "&" : "?";
    const targetUrl = `${messengerUrl}${separator}text=${encodeURIComponent(orderSummaryText)}`;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#18181B] text-[#18181B] text-sm font-bold hover:bg-[#18181B] hover:text-white transition-colors duration-200"
      >
        {copied ? (
          <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
        ) : (
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
        )}
        <span>
          {copied
            ? locale === "ar"
              ? "تم نسخ تفاصيل الطلب"
              : "Order details copied"
            : locale === "ar"
              ? "تأكيد الطلب عبر ماسنجر"
              : "Confirm Order on Messenger"}
        </span>
      </button>
      {copied && (
        <span className="text-xs font-bold text-emerald-700">
          {locale === "ar" ? "تم نسخ تفاصيل الطلب — الصقها في المحادثة" : "Order details copied — paste in chat"}
        </span>
      )}
    </div>
  );
}
