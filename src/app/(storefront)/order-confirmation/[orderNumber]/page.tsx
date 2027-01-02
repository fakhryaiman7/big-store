import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Package } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUserRedirect } from "@/lib/auth";
import { getSiteSettings } from "@/lib/cms";
import { formatEgp, sanitizeSafeHref } from "@/lib/format";
import { getLocale } from "@/lib/i18n";
import { PUBLIC_ORDER_ITEM_SELECT } from "@/lib/public-selects";
import PurchasePixelEvent from "@/components/storefront/PurchasePixelEvent";
import OrderConfirmationMessengerButton from "@/components/storefront/OrderConfirmationMessengerButton";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const session = await requireUserRedirect(`/order-confirmation/${orderNumber}`);
  const [locale, settings, order] = await Promise.all([
    getLocale(),
    getSiteSettings(),
    prisma.order.findUnique({
      where: { orderNumber },
      include: { items: { select: PUBLIC_ORDER_ITEM_SELECT } },
    }),
  ]);

  if (!order || (order.userId !== session.userId && session.role !== "ADMIN")) {
    notFound();
  }

  const safeMessengerUrl = sanitizeSafeHref(settings.contact.messengerUrl, "");
  const hasMessenger = Boolean(safeMessengerUrl && /^https?:\/\//.test(safeMessengerUrl));

  const orderSummaryLines = [
    "تأكيد طلب من BIG STORE",
    `رقم الطلب: #${order.orderNumber}`,
    `الاسم: ${order.recipientName}`,
    `الموبايل: ${order.recipientPhone}`,
    `المحافظة: ${order.governorateNameAr}`,
    "المنتجات:",
    ...order.items.map(
      (item) => `- ${item.quantity}× ${item.titleAr} (${item.size} - ${item.colorNameAr})`
    ),
    `الإجمالي عند الاستلام: ${formatEgp(order.entryTotalMinor, "ar")}`,
  ];
  const orderSummaryText = orderSummaryLines.join("\n");

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
      <PurchasePixelEvent
        orderNumber={order.orderNumber}
        valueEgp={order.entryTotalMinor / 100}
        numItems={order.items.reduce((acc, it) => acc + it.quantity, 0)}
      />
      <div className="rounded-2xl bg-white border border-[#F0E6E2] p-6 sm:p-8 text-center shadow-sm space-y-5">
        <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
          {locale === "ar" ? "تم استلام طلبك بنجاح!" : "Order Received!"}
        </h1>
        <p className="text-sm text-[#6B6560]">
          {locale === "ar"
            ? "شكراً لطلبك من بيج ستور. سنتواصل معك قريباً لتأكيد الشحن."
            : "Thank you for shopping with BIG STORE. We will contact you shortly to confirm shipping."}
        </p>

        <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-[#FAF6F4] border border-[#F0E6E2] text-sm font-bold tabular-nums">
          <span>#{order.orderNumber}</span>
          {order.waybillNumber && (
            <span className="text-[#6B6560]">· بوليصة: {order.waybillNumber}</span>
          )}
        </div>

        <div className="text-start rounded-2xl bg-[#FAF6F4] p-5 space-y-2 text-sm border border-[#F0E6E2]">
          <p className="font-bold text-[#1C1917]">{order.recipientName} — {order.recipientPhone}</p>
          <p className="text-[#6B6560]">{order.addressLine} ({order.governorateNameAr})</p>
          <hr className="border-[#E5D5CF] my-2" />
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between tabular-nums">
              <span>{item.quantity}× {item.titleAr} ({item.size})</span>
              <span className="font-bold">{formatEgp(item.lineTotalMinor, locale)}</span>
            </div>
          ))}
          <hr className="border-[#E5D5CF] my-2" />
          <div className="flex justify-between text-[#6B6560] tabular-nums">
            <span>الشحن</span>
            <span>{formatEgp(order.shippingFeeMinor, locale)}</span>
          </div>
          {order.discountMinor > 0 && (
            <div className="flex justify-between text-emerald-700 tabular-nums">
              <span>خصم الكوبون</span>
              <span>-{formatEgp(order.discountMinor, locale)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-extrabold text-[#1C1917] tabular-nums">
            <span>الإجمالي عند الاستلام</span>
            <span className="text-[#B86B77]">{formatEgp(order.entryTotalMinor, locale)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 justify-center pt-2">
          {hasMessenger && (
            <OrderConfirmationMessengerButton
              messengerUrl={safeMessengerUrl}
              orderSummaryText={orderSummaryText}
              locale={locale}
            />
          )}
          <Link
            href="/account"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77]"
          >
            <Package className="w-4 h-4" aria-hidden="true" />
            <span>متابعة طلباتي</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
