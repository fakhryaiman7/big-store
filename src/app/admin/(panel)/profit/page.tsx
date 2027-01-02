import { prisma } from "@/lib/prisma";
import { getProfitReport } from "@/lib/profit";
import ProfitAnalyticsClient from "@/components/admin/ProfitAnalyticsClient";

export const dynamic = "force-dynamic";

export default async function AdminProfitPage() {
  const [report, adSpends] = await Promise.all([
    getProfitReport({ range: "all" }),
    prisma.adSpend.findMany({
      orderBy: [{ spendDate: "desc" }, { createdAt: "desc" }],
      take: 250,
    }),
  ]);

  return (
    <div className="space-y-6">
      <ProfitAnalyticsClient
        initialReport={report}
        showAdSpendManager
        showReturnedOrdersTable
        initialAdSpends={adSpends.map((s) => ({
          id: s.id,
          spendDate: s.spendDate.toISOString(),
          platform: s.platform,
          campaignName: s.campaignName,
          amountMinor: s.amountMinor,
          notes: s.notes,
        }))}
      />
    </div>
  );
}
