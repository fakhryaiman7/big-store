import Link from "next/link";
import { KeyRound, MessageCircle, ArrowRight } from "lucide-react";
import { getSiteSettings } from "@/lib/cms";
import { getLocale } from "@/lib/i18n";
import { sanitizeSafeHref } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const [locale, settings] = await Promise.all([getLocale(), getSiteSettings()]);
  const messengerHref = sanitizeSafeHref(settings.contact.messengerUrl, "");
  const hasMessenger = Boolean(messengerHref && /^https?:\/\//.test(messengerHref));

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-16 lg:py-20">
      <div className="rounded-2xl bg-white border border-[#F0E6E2] p-6 sm:p-8 shadow-sm text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-[#FDF3EE] text-[#B86B77] flex items-center justify-center mx-auto">
          <KeyRound className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#1C1917]">
          {locale === "ar" ? "استعادة كلمة السر" : "Reset Your Password"}
        </h1>
        <p className="text-sm text-[#6B6560] leading-relaxed">
          {locale === "ar"
            ? "لمساعدتك بسرعة وبأمان، أرسل لنا البريد الإلكتروني أو رقم الموبايل المسجل به حسابك عبر ماسنجر وسنقوم بتعيين كلمة سر مؤقتة لك فوراً."
            : "For fast and secure assistance, message us on Messenger with your registered email or phone number and our team will issue a temporary password right away."}
        </p>

        {hasMessenger && (
          <a
            href={messengerHref}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors duration-200"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>
              {locale === "ar" ? "تواصل معنا على ماسنجر" : "Message Us on Messenger"}
            </span>
          </a>
        )}

        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-[#6B6560] hover:text-[#1C1917]"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>{locale === "ar" ? "العودة لتسجيل الدخول" : "Back to Sign In"}</span>
        </Link>
      </div>
    </div>
  );
}
