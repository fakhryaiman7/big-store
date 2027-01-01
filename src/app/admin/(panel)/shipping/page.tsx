import { prisma } from "@/lib/prisma";
import ShippingMatrixClient from "@/components/admin/ShippingMatrixClient";

export const dynamic = "force-dynamic";

export default async function AdminShippingPage() {
  const governorates = await prisma.shippingGovernorate.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }],
  });
  return <ShippingMatrixClient initial={governorates} />;
}
