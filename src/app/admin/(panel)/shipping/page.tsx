import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/cms";
import ShippingMatrixClient from "@/components/admin/ShippingMatrixClient";

export const dynamic = "force-dynamic";

export default async function AdminShippingPage() {
  const [governorates, settings] = await Promise.all([
    prisma.shippingGovernorate.findMany({
      orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }],
    }),
    getSiteSettings(),
  ]);
  return (
    <ShippingMatrixClient
      initial={governorates}
      initialCodInsurance={settings.shipping.enableHighValueCodInsurance}
    />
  );
}
