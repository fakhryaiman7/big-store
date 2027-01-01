import { prisma } from "@/lib/prisma";
import CustomersClient from "@/components/admin/CustomersClient";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const customers = await prisma.user.findMany({
    where: { role: "CUSTOMER" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      addresses: { select: { id: true, city: true, street: true, governorate: { select: { nameAr: true } } } },
      orders: {
        select: {
          id: true,
          orderNumber: true,
          waybillNumber: true,
          shipmentStatus: true,
          entryTotalMinor: true,
          collectedTotalMinor: true,
          governorateNameAr: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <CustomersClient
      initial={customers.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
        orders: c.orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })),
      }))}
    />
  );
}
