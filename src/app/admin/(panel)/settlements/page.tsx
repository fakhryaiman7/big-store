import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/cms";
import SettlementsClient from "@/components/admin/SettlementsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettlementsPage() {
  const [records, settings] = await Promise.all([
    prisma.paymentRecord.findMany({
      include: { _count: { select: { orders: true } } },
      orderBy: [{ recordDate: "desc" }, { code: "desc" }],
    }),
    getSiteSettings(),
  ]);

  return (
    <SettlementsClient
      initialRecords={records.map((r) => ({
        ...r,
        recordDate: r.recordDate.toISOString(),
      }))}
      defaults={{
        clientDisplayName: settings.invoice.clientDisplayName,
        paymentMethodLabel: settings.invoice.paymentMethodLabel,
        defaultPaidFrom: settings.invoice.defaultPaidFrom,
        defaultPaidTo: settings.invoice.defaultPaidTo,
      }}
    />
  );
}
