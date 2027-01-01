import { prisma } from "@/lib/prisma";
import { requireUserRedirect } from "@/lib/auth";
import { getLocale } from "@/lib/i18n";
import { PUBLIC_ORDER_ITEM_SELECT } from "@/lib/public-selects";
import AccountClient from "@/components/storefront/AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await requireUserRedirect("/account");
  const [locale, orders, addresses, governorates] = await Promise.all([
    getLocale(),
    prisma.order.findMany({
      where: { userId: session.userId },
      include: { items: { select: PUBLIC_ORDER_ITEM_SELECT } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.address.findMany({
      where: { userId: session.userId },
      include: { governorate: { select: { nameAr: true, nameEn: true } } },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    prisma.shippingGovernorate.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }],
      select: { id: true, nameAr: true, nameEn: true },
    }),
  ]);

  return (
    <AccountClient
      user={{ name: session.name, email: session.email, phone: session.phone }}
      initialOrders={orders.map((o) => ({
        ...o,
        createdAt: o.createdAt.toISOString(),
      }))}
      initialAddresses={addresses}
      governorates={governorates}
      locale={locale}
    />
  );
}
