import { getProfitReport } from "@/lib/profit";
import ProfitAnalyticsClient from "@/components/admin/ProfitAnalyticsClient";

export const dynamic = "force-dynamic";

export default async function AdminProfitPage() {
  const report = await getProfitReport({ range: "all" });

  return (
    <div className="space-y-6">
      <ProfitAnalyticsClient initialReport={report} />
    </div>
  );
}
