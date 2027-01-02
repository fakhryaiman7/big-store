import { CartProvider } from "@/components/storefront/CartContext";
import StorefrontHeader from "@/components/storefront/StorefrontHeader";
import CartDrawer from "@/components/storefront/CartDrawer";
import StorefrontFooter from "@/components/storefront/StorefrontFooter";
import MetaPixel from "@/components/storefront/MetaPixel";
import { getLocale } from "@/lib/i18n";
import { getSiteSettings } from "@/lib/cms";
import { getCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, settings, session] = await Promise.all([
    getLocale(),
    getSiteSettings(),
    getCurrentSession(),
  ]);

  return (
    <CartProvider>
      <div className="min-h-screen flex flex-col bg-white text-[#1C1917]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#18181B] focus:text-white"
        >
          {locale === "ar" ? "انتقل للمحتوى" : "Skip to content"}
        </a>
        <StorefrontHeader
          locale={locale}
          brand={settings.brand}
          announcement={settings.announcement}
          user={session ? { name: session.name, role: session.role } : null}
        />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <StorefrontFooter locale={locale} settings={settings} />
        <CartDrawer locale={locale} />
        <MetaPixel pixelId={settings.contact.metaPixelId} />
      </div>
    </CartProvider>
  );
}
