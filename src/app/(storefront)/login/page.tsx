import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import CustomerAuthForm from "@/components/storefront/CustomerAuthForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session?.role === "ADMIN") {
    redirect("/admin");
  }
  if (session?.role === "CUSTOMER") {
    redirect("/account");
  }
  return (
    <Suspense fallback={<div className="py-16 text-center">جاري التحميل…</div>}>
      <CustomerAuthForm mode="login" />
    </Suspense>
  );
}
