import { getSiteSettings } from "@/lib/cms";
import CmsEditorClient from "@/components/admin/CmsEditorClient";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  const settings = await getSiteSettings();
  return <CmsEditorClient initial={settings} />;
}
