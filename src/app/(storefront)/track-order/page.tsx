import { getLocale } from "@/lib/i18n";
import TrackOrderClient from "@/components/storefront/TrackOrderClient";

export const dynamic = "force-dynamic";

export default async function TrackOrderPage() {
  const locale = await getLocale();
  return <TrackOrderClient locale={locale} />;
}
