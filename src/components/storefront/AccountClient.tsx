"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, MapPin, User, LogOut, Plus, Trash2, Check } from "lucide-react";
import {
  formatDateDDMMYYYY,
  formatEgp,
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS_AR,
  SHIPMENT_STATUS_LABELS_EN,
  type Locale,
} from "@/lib/format";
import type { ShipmentStatus } from "@prisma/client";

interface AccountOrder {
  id: string;
  orderNumber: string;
  waybillNumber: string | null;
  shipmentStatus: ShipmentStatus;
  entryTotalMinor: number;
  shippingFeeMinor: number;
  discountMinor: number;
  createdAt: string;
  governorateNameAr: string;
  areaCity: string;
  items: Array<{
    id: string;
    titleAr: string;
    titleEn: string;
    size: string;
    colorNameAr: string;
    quantity: number;
    lineTotalMinor: number;
    imageUrl: string | null;
  }>;
}

interface AccountAddress {
  id: string;
  label: string;
  governorateId: string;
  city: string;
  street: string;
  building: string | null;
  notes: string | null;
  isDefault: boolean;
  governorate: { nameAr: string; nameEn: string };
}

interface GovOption {
  id: string;
  nameAr: string;
  nameEn: string;
}

export default function AccountClient({
  user,
  initialOrders,
  initialAddresses,
  governorates,
  locale,
}: {
  user: { name: string; email: string; phone: string };
  initialOrders: AccountOrder[];
  initialAddresses: AccountAddress[];
  governorates: GovOption[];
  locale: Locale;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "addresses" | "profile">("orders");
  const [addresses, setAddresses] = useState(initialAddresses);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("المنزل");
  const [addrGov, setAddrGov] = useState(governorates[0]?.id ?? "");
  const [addrCity, setAddrCity] = useState("");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrBuilding, setAddrBuilding] = useState("");
  const [addrDefault, setAddrDefault] = useState(true);
  const [addrSaving, setAddrSaving] = useState(false);

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    setAddrSaving(true);
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addrLabel,
          governorateId: addrGov,
          city: addrCity,
          street: addrStreet,
          building: addrBuilding,
          isDefault: addrDefault,
        }),
      });
      const data = await res.json();
      if (res.ok && data.address) {
        setAddresses((prev) =>
          addrDefault
            ? [data.address, ...prev.map((a) => ({ ...a, isDefault: false }))]
            : [data.address, ...prev]
        );
        setShowAddrForm(false);
        setAddrCity("");
        setAddrStreet("");
        setAddrBuilding("");
      }
    } finally {
      setAddrSaving(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    const res = await fetch(`/api/account/addresses/${id}`, { method: "DELETE" });
    if (res.ok) setAddresses((prev) => prev.filter((a) => a.id !== id));
  }

  async function handleSetDefault(id: string) {
    const res = await fetch(`/api/account/addresses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileErr("");
    setProfileMsg("");
    setProfileSaving(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileErr(data.error || "تعذر حفظ البيانات");
        return;
      }
      setProfileMsg("تم تحديث بيانات حسابك بنجاح");
      setCurrentPassword("");
      setNewPassword("");
      router.refresh();
    } finally {
      setProfileSaving(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-5 border-b border-[#F0E6E2]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            {locale === "ar" ? `أهلاً، ${user.name}` : `Welcome, ${user.name}`}
          </h1>
          <p className="text-sm text-[#6B6560] mt-0.5">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E5D5CF] text-sm font-bold text-[#1C1917] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>{locale === "ar" ? "تسجيل الخروج" : "Sign Out"}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-8">
        {[
          { id: "orders" as const, icon: Package, label: locale === "ar" ? "طلباتي" : "My Orders" },
          { id: "addresses" as const, icon: MapPin, label: locale === "ar" ? "عناويني" : "Saved Addresses" },
          { id: "profile" as const, icon: User, label: locale === "ar" ? "حسابي" : "Profile" },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold border transition-colors ${
                active
                  ? "bg-[#18181B] text-white border-[#18181B]"
                  : "bg-white text-[#1C1917] border-[#E5D5CF] hover:border-[#B86B77]"
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Orders Tab */}
      {tab === "orders" && (
        <div className="space-y-4">
          {initialOrders.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2] p-12 text-center">
              <p className="font-bold text-[#1C1917] mb-3">
                {locale === "ar" ? "لا توجد طلبات حتى الآن" : "No orders yet"}
              </p>
              <Link
                href="/shop"
                className="inline-flex px-6 py-2.5 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77]"
              >
                {locale === "ar" ? "ابدأ التسوق الآن" : "Start Shopping"}
              </Link>
            </div>
          ) : (
            initialOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl bg-white border border-[#F0E6E2] p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F0E6E2]">
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-extrabold text-[#1C1917] tabular-nums">
                      #{order.orderNumber}
                    </span>
                    {order.waybillNumber && (
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#FAF6F4] text-[#6B6560] font-semibold tabular-nums">
                        {locale === "ar" ? `بوليصة: ${order.waybillNumber}` : `Waybill: ${order.waybillNumber}`}
                      </span>
                    )}
                    <span className="text-xs text-[#6B6560] tabular-nums">
                      {formatDateDDMMYYYY(order.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${SHIPMENT_STATUS_COLORS[order.shipmentStatus]}`}
                  >
                    {locale === "ar"
                      ? SHIPMENT_STATUS_LABELS_AR[order.shipmentStatus]
                      : SHIPMENT_STATUS_LABELS_EN[order.shipmentStatus]}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    {order.items.map((item) => (
                      <p key={item.id} className="text-[#1C1917] font-semibold">
                        {item.quantity}× {locale === "ar" ? item.titleAr : item.titleEn}{" "}
                        <span className="text-xs text-[#6B6560]">
                          ({item.size} · {item.colorNameAr})
                        </span>
                      </p>
                    ))}
                    <p className="text-xs text-[#6B6560]">
                      {order.areaCity} — {order.governorateNameAr}
                    </p>
                  </div>

                  <div className="text-end tabular-nums">
                    <p className="text-xs text-[#6B6560]">
                      {locale === "ar" ? "الإجمالي شامل الشحن" : "Total incl. shipping"}
                    </p>
                    <p className="text-xl font-extrabold text-[#1C1917]">
                      {formatEgp(order.entryTotalMinor, locale)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Addresses Tab */}
      {tab === "addresses" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddrForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{locale === "ar" ? "إضافة عنوان جديد" : "Add New Address"}</span>
            </button>
          </div>

          {showAddrForm && (
            <form
              onSubmit={handleSaveAddress}
              className="rounded-2xl bg-[#FAF6F4] border border-[#F0E6E2] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label htmlFor="addr-label" className="block text-xs font-bold mb-1">اسم العنوان</label>
                <input
                  id="addr-label"
                  required
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="addr-gov" className="block text-xs font-bold mb-1">المحافظة</label>
                <select
                  id="addr-gov"
                  value={addrGov}
                  onChange={(e) => setAddrGov(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] bg-white px-3 py-2 text-sm"
                >
                  {governorates.map((g) => (
                    <option key={g.id} value={g.id}>{g.nameAr}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="addr-city" className="block text-xs font-bold mb-1">المدينة / المركز</label>
                <input
                  id="addr-city"
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="الزقازيق…"
                  className="w-full rounded-xl border border-[#E5D5CF] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="addr-bld" className="block text-xs font-bold mb-1">رقم العمارة / الدور</label>
                <input
                  id="addr-bld"
                  value={addrBuilding}
                  onChange={(e) => setAddrBuilding(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="addr-street" className="block text-xs font-bold mb-1">الشارع والعنوان التفصيلي</label>
                <input
                  id="addr-street"
                  required
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D5CF] bg-white px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
                <input
                  type="checkbox"
                  checked={addrDefault}
                  onChange={(e) => setAddrDefault(e.target.checked)}
                />
                تعيين كعنوان افتراضي
              </label>
              <div className="sm:col-span-2 flex gap-2">
                <button
                  type="submit"
                  disabled={addrSaving}
                  className="px-6 py-2.5 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77]"
                >
                  {addrSaving ? "جاري الحفظ…" : "حفظ العنوان"}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className={`rounded-2xl bg-white border p-5 space-y-2 ${
                  addr.isDefault ? "border-[#B86B77] ring-1 ring-[#B86B77]/30" : "border-[#F0E6E2]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#1C1917]">{addr.label}</span>
                  {addr.isDefault ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDF4F1] text-[#B86B77] text-xs font-bold">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      افتراضي
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="text-xs font-bold text-[#6B6560] hover:text-[#B86B77]"
                    >
                      تعيين كافتراضي
                    </button>
                  )}
                </div>
                <p className="text-sm text-[#1C1917]">
                  {addr.city} — {addr.governorate.nameAr}
                </p>
                <p className="text-xs text-[#6B6560]">
                  {addr.street} {addr.building ? `· ${addr.building}` : ""}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Profile Tab */}
      {tab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-lg rounded-2xl bg-white border border-[#F0E6E2] p-6 space-y-4"
        >
          {profileMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold">
              {profileMsg}
            </div>
          )}
          {profileErr && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
              {profileErr}
            </div>
          )}
          <div>
            <label htmlFor="prof-name" className="block text-sm font-bold mb-1">الاسم بالكامل</label>
            <input
              id="prof-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-sm font-bold mb-1">رقم الهاتف</label>
            <input
              id="prof-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2.5 text-sm"
            />
          </div>
          <div className="pt-3 border-t border-[#F0E6E2] space-y-3">
            <p className="text-xs font-bold text-[#6B6560]">تغيير كلمة المرور (اختياري)</p>
            <div>
              <label htmlFor="prof-cur-pw" className="block text-xs font-bold mb-1">كلمة المرور الحالية</label>
              <input
                id="prof-cur-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-new-pw" className="block text-xs font-bold mb-1">كلمة المرور الجديدة</label>
              <input
                id="prof-new-pw"
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-[#E5D5CF] px-4 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={profileSaving}
            className="px-7 py-3 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors"
          >
            {profileSaving ? "جاري الحفظ…" : "حفظ التعديلات"}
          </button>
        </form>
      )}
    </div>
  );
}
