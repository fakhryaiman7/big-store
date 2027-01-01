import { prisma } from "@/lib/prisma";
import CouponsClient from "@/components/admin/CouponsClient";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <CouponsClient
      initial={coupons.map((c) => ({ ...c, expiresAt: c.expiresAt?.toISOString() ?? null }))}
    />
  );
}
