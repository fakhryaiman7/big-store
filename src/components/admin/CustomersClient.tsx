"use client";

import { useState } from "react";
import { MessageCircle, Search, X } from "lucide-react";
import {
  buildWhatsAppUrl,
  formatDateDDMMYYYY,
  formatEgp,
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS_AR,
} from "@/lib/format";
import type { ShipmentStatus } from "@prisma/client";

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
  addresses: Array<{ id: string; city: string; street: string; governorate: { nameAr: string } }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    waybillNumber: string | null;
    shipmentStatus: ShipmentStatus;
    entryTotalMinor: number;
    collectedTotalMinor: number;
    governorateNameAr: string;
    createdAt: string;
  }>;
}

export default function CustomersClient({ initial }: { initial: CustomerRow[] }) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<CustomerRow | null>(null);

  const filtered = initial.filter((c) => {
    if (!q) return true;
    const s = q.toLowerCase();
    return c.name.toLowerCase().includes(s) || c.email.toLowerCase().includes(s) || c.phone.includes(s);
  });

  return (
    <div className="space-y-5">
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث باسم العميل أو الهاتف…"
          aria-label="بحث في العملاء"
          className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-900 text-white text-xs">
              <tr>
                <th className="py-3 px-4 text-start font-bold">العميل</th>
                <th className="py-3 px-4 text-start font-bold">الهاتف</th>
                <th className="py-3 px-4 text-start font-bold">المحافظة</th>
                <th className="py-3 px-4 text-start font-bold">الطلبات (تسليم / مرتجع)</th>
                <th className="py-3 px-4 text-start font-bold">إجمالي الإنفاق</th>
                <th className="py-3 px-4 text-start font-bold">تاريخ الانضمام</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => {
                const delivered = c.orders.filter((o) => o.shipmentStatus === "DELIVERED").length;
                const returned = c.orders.filter((o) =>
                  o.shipmentStatus === "RETURNED" || o.shipmentStatus === "RETURNED_TO_SENDER"
                ).length;
                const spent = c.orders
                  .filter((o) => o.shipmentStatus === "DELIVERED" || o.shipmentStatus === "PARTIAL_RETURN")
                  .reduce((acc, o) => acc + o.collectedTotalMinor, 0);
                return (
                  <tr key={c.id} onClick={() => setSelected(c)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.email}</p>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <span dir="ltr">{c.phone}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{c.addresses[0]?.governorate.nameAr || c.orders[0]?.governorateNameAr || "—"}</td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-bold">{c.orders.length}</span>{" "}
                      <span className="text-xs text-emerald-700">({delivered} تم</span> /{" "}
                      <span className="text-xs text-rose-600">{returned} مرتجع)</span>
                    </td>
                    <td className="py-3 px-4 font-extrabold tabular-nums">{formatEgp(spent, "ar")}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">{formatDateDDMMYYYY(c.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/45" onClick={() => setSelected(null)} />
          <div className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overscroll-contain">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{selected.name}</h2>
                <p className="text-xs text-slate-500">{selected.email} · {selected.phone}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="إغلاق" className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <a
                href={buildWhatsAppUrl(selected.phone, `مرحباً ${selected.name}، معك فريق بيج ستور.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>تواصل عبر واتساب</span>
              </a>

              <div>
                <h3 className="text-sm font-extrabold mb-2">العناوين المحفوظة</h3>
                {selected.addresses.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد عناوين محفوظة</p>
                ) : (
                  <div className="space-y-2">
                    {selected.addresses.map((a) => (
                      <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <p className="font-bold">{a.city} — {a.governorate.nameAr}</p>
                        <p className="text-slate-600">{a.street}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-extrabold mb-2">سجل الطلبات ({selected.orders.length})</h3>
                <div className="space-y-2">
                  {selected.orders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs">
                      <div>
                        <p className="font-bold tabular-nums">#{o.orderNumber} {o.waybillNumber ? `· ${o.waybillNumber}` : ""}</p>
                        <p className="text-slate-500 tabular-nums">{formatDateDDMMYYYY(o.createdAt)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums">{formatEgp(o.entryTotalMinor, "ar")}</span>
                        <span className={`px-2 py-0.5 rounded-full border font-bold ${SHIPMENT_STATUS_COLORS[o.shipmentStatus]}`}>
                          {SHIPMENT_STATUS_LABELS_AR[o.shipmentStatus]}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
