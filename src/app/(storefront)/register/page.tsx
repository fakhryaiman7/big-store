import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import CustomerAuthForm from "@/components/storefront/CustomerAuthForm";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getCurrentSession();
  if (session && session.role === "CUSTOMER") {
    redirect("/account");
  }
  return (
    <Suspense fallback={<div className="py-16 text-center">جاري التحميل…</div>}>
      <CustomerAuthForm mode="register" />
    </Suspense>
  );
}
