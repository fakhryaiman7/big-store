import { prisma } from "@/lib/prisma";
import OrdersManagerClient from "@/components/admin/OrdersManagerClient";
import type { ReturningCustomerHint } from "@/components/admin/ManualOrderDrawer";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>;
}) {
  const { open } = await searchParams;
  const [orders, products, governorates, users] = await Promise.all([
    prisma.order.findMany({
      include: {
        items: true,
        paymentRecord: { select: { id: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 250,
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        titleAr: true,
        priceMinor: true,
        costPriceMinor: true,
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } },
        variants: {
          orderBy: { sku: "asc" },
          select: { id: true, sku: true, size: true, colorNameAr: true, stock: true, priceMinor: true, costPriceMinor: true },
        },
        packTiers: {
          where: { isActive: true },
          orderBy: { minQuantity: "asc" },
          select: { id: true, minQuantity: true, packPriceMinor: true, labelAr: true, isActive: true },
        },
      },
    }),
    prisma.shippingGovernorate.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, nameAr: true, shippingFeeMinor: true },
    }),
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      select: {
        id: true,
        name: true,
        phone: true,
        addresses: {
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
          take: 1,
          select: { governorateId: true, city: true, street: true },
        },
      },
      take: 150,
    }),
  ]);

  // Build deduplicated returning customer hints by phone
  const customerMap = new Map<string, ReturningCustomerHint>();
  for (const o of orders) {
    const key = o.recipientPhone.replace(/\D/g, "");
    if (!key || customerMap.has(key)) continue;
    customerMap.set(key, {
      key,
      name: o.recipientName,
      phone: o.recipientPhone,
      phoneAlt: o.recipientPhoneAlt ?? "",
      governorateId: o.governorateId ?? governorates[0]?.id ?? "",
      areaCity: o.areaCity,
      addressLine: o.addressLine,
    });
  }
  for (const u of users) {
    const key = u.phone.replace(/\D/g, "");
    if (!key || customerMap.has(key)) continue;
    const addr = u.addresses[0];
    customerMap.set(key, {
      key,
      name: u.name,
      phone: u.phone,
      phoneAlt: "",
      governorateId: addr?.governorateId ?? governorates[0]?.id ?? "",
      areaCity: addr?.city ?? "",
      addressLine: addr?.street ?? "",
    });
  }

  return (
    <OrdersManagerClient
      initialOrders={orders.map((o) => ({
        ...o,
        createdAt: o.createdAt.toISOString(),
      }))}
      products={products.map((p) => ({
        id: p.id,
        titleAr: p.titleAr,
        priceMinor: p.priceMinor,
        costPriceMinor: p.costPriceMinor,
        imageUrl: p.images[0]?.url ?? null,
        variants: p.variants,
        packTiers: p.packTiers,
      }))}
      governorates={governorates}
      customers={Array.from(customerMap.values())}
      initialOpenOrderId={open ?? null}
    />
  );
}
