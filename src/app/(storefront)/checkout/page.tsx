import { prisma } from "@/lib/prisma";
import { requireUserRedirect } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";
import CheckoutClient from "@/components/storefront/CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const session = await requireUserRedirect("/checkout");
  const [locale, governorates, defaultAddress] = await Promise.all([
    getLocale(),
    prisma.shippingGovernorate.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }],
    }),
    prisma.address.findFirst({
      where: { userId: session.userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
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
    />
  );
}
