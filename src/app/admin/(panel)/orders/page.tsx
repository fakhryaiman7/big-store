import { prisma } from "@/lib/prisma";
import OrdersManagerClient from "@/components/admin/OrdersManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const orders = await prisma.order.findMany({
    include: {
      items: true,
      paymentRecord: { select: { id: true, code: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 250,
  });

  return (
    <OrdersManagerClient
      initialOrders={orders.map((o) => ({
        ...o,
        createdAt: o.createdAt.toISOString(),
      }))}
    />
  );
}
