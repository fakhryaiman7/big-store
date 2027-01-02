import { prisma } from "@/lib/prisma";
import { requireUserRedirect } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";
import { getSiteSettings } from "@/lib/cms";
import CheckoutClient from "@/components/storefront/CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const session = await requireUserRedirect("/checkout");
  const [locale, governorates, defaultAddress, settings] = await Promise.all([
    getLocale(),
    prisma.shippingGovernorate.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }],
    }),
    prisma.address.findFirst({
      where: { userId: session.userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    getSiteSettings(),
  ]);

  return (
    <CheckoutClient
      user={{ name: session.name, phone: session.phone }}
      defaultAddress={
        defaultAddress
          ? {
              governorateId: defaultAddress.governorateId,
              city: defaultAddress.city,
              street: defaultAddress.street,
              building: defaultAddress.building,
            }
          : null
      }
      governorates={governorates}
      locale={locale}
      enableHighValueCodInsurance={settings.shipping.enableHighValueCodInsurance}
      inspectionPolicyAr={settings.contact.exchangePolicyAr}
      inspectionPolicyEn={settings.contact.exchangePolicyEn}
    />
  );
}
