import Link from "next/link";
import { MessageCircle, Facebook, MapPin } from "lucide-react";
import { sanitizeSafeHref, type Locale } from "@/lib/format";
import { UI_DICT } from "@/lib/dict";
import type { AllSiteSettings } from "@/lib/cms";

export default function StorefrontFooter({
  locale,
  settings,
}: {
  locale: Locale;
  settings: AllSiteSettings;
}) {
  const t = UI_DICT[locale];
  const messengerHref = sanitizeSafeHref(settings.contact.messengerUrl, "");
  const facebookHref = sanitizeSafeHref(settings.contact.facebookUrl, "");
  const hasMessenger = Boolean(messengerHref && /^https?:\/\//.test(messengerHref));
  const hasFacebook = Boolean(facebookHref && /^https?:\/\//.test(facebookHref));

  return (
    <footer id="contact" className="bg-[#FAF6F4] border-t border-[#F0E6E2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            {settings.brand.logoUrl ? (
              <img
                src={settings.brand.logoUrl}
                alt={settings.brand.nameEn}
                width={38}
                height={38}
                className="h-9 w-auto object-contain rounded"
              />
            ) : (
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#18181B] text-white text-sm font-bold">
                BS
              </span>
            )}
            <div>
              <p translate="no" className="text-lg font-extrabold text-[#1C1917] leading-none">
                {settings.brand.nameEn}
              </p>
              <p className="text-xs font-semibold text-[#B86B77] mt-0.5">{settings.brand.nameAr}</p>
            </div>
          </div>
          <p className="text-sm text-[#6B6560] leading-relaxed">
            {locale === "ar" ? settings.brand.taglineAr : settings.brand.taglineEn}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-extrabold text-[#1C1917] mb-4">{t.footerQuickLinks}</h3>
          <ul className="space-y-2.5 text-sm text-[#6B6560]">
            <li>
              <Link href="/" className="hover:text-[#B86B77] transition-colors duration-200">
                {t.navHome}
              </Link>
            </li>
            <li>
              <Link href="/shop" className="hover:text-[#B86B77] transition-colors duration-200">
                {t.navShop}
              </Link>
            </li>
            <li>
              <Link href="/offers" className="hover:text-[#B86B77] transition-colors duration-200">
                {t.navOffers}
              </Link>
            </li>
            <li>
              <Link href="/track-order" className="hover:text-[#B86B77] transition-colors duration-200">
                {t.navTrackOrder}
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-[#B86B77] transition-colors duration-200">
                {locale === "ar" ? "حسابي وطلباتي" : "My Orders"}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-extrabold text-[#1C1917] mb-4">{t.footerPolicies}</h3>
          <p className="text-xs text-[#6B6560] leading-relaxed mb-3">
            {locale === "ar" ? settings.contact.shippingPolicyAr : settings.contact.shippingPolicyEn}
          </p>
          <p className="text-xs text-[#6B6560] leading-relaxed">
            {locale === "ar" ? settings.contact.exchangePolicyAr : settings.contact.exchangePolicyEn}
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-[#1C1917] mb-4">{t.footerContact}</h3>
          <p className="flex items-start gap-2 text-sm text-[#6B6560]">
            <MapPin className="w-4 h-4 text-[#B86B77] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{locale === "ar" ? settings.contact.addressAr : settings.contact.addressEn}</span>
          </p>
          {(hasMessenger || hasFacebook) && (
            <div className="flex flex-wrap gap-2 pt-2">
              {hasMessenger && (
                <a
                  href={messengerHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] text-white text-xs font-bold hover:bg-[#B86B77] transition-colors duration-200"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.messengerBtn}</span>
                </a>
              )}
              {hasFacebook && (
                <a
                  href={facebookHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#18181B] text-[#18181B] text-xs font-bold hover:bg-[#18181B] hover:text-white transition-colors duration-200"
                >
                  <Facebook className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.facebookBtn}</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-[#F0E6E2] py-5 px-4 text-center text-xs text-[#6B6560]">
        {locale === "ar" ? settings.footer.copyrightAr : settings.footer.copyrightEn}
      </div>
    </footer>
  );
}
