"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Wallet,
  ShoppingCart,
  ReceiptText,
  Package,
  FolderTree,
  Users,
  TicketPercent,
  Truck,
  Palette,
  Star,
  RotateCcw,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Bell,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatEgp } from "@/lib/format";
import { playNewOrderChime, unlockAdminAudio } from "@/lib/admin-sound";

interface LivePendingOrder {
  id: string;
  orderNumber: string;
  recipientName: string;
  governorateNameAr: string;
  entryTotalMinor: number;
  createdAt: string;
}

const SOUND_STORAGE_KEY = "bigstore_admin_sound_enabled";
const LAST_SEEN_KEY = "bigstore_admin_last_seen_order_id";
const POLL_INTERVAL_MS = 15_000;

const NAV_ITEMS = [
  { href: "/admin", label: "نظرة عامة", icon: LayoutDashboard, exact: true },
  { href: "/admin/profit", label: "الأرباح والتكاليف", icon: Wallet },
  { href: "/admin/orders", label: "الطلبات والشحنات", icon: ShoppingCart },
  { href: "/admin/returns", label: "استلام المرتجعات", icon: RotateCcw },
  { href: "/admin/settlements", label: "سجلات السداد والفواتير", icon: ReceiptText },
  { href: "/admin/products", label: "المنتجات والمخزون", icon: Package },
  { href: "/admin/categories", label: "الأقسام", icon: FolderTree },
  { href: "/admin/customers", label: "العملاء", icon: Users },
  { href: "/admin/reviews", label: "آراء العملاء", icon: Star },
  { href: "/admin/coupons", label: "أكواد الخصم", icon: TicketPercent },
  { href: "/admin/shipping", label: "أسعار الشحن والمحافظات", icon: Truck },
  { href: "/admin/cms", label: "التحكم الكامل في الموقع", icon: Palette },
];

export default function AdminShell({
  user,
  children,
}: {
  user: { name: string; email: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [unreceivedReturnsCount, setUnreceivedReturnsCount] = useState(0);
  const [recentPending, setRecentPending] = useState<LivePendingOrder[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [bellOpen, setBellOpen] = useState(false);
  const [toastOrder, setToastOrder] = useState<LivePendingOrder | null>(null);

  const soundEnabledRef = useRef(true);
  const lastSeenIdRef = useRef<string | null>(null);
  const hasInitializedRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bellRef = useRef<HTMLDivElement | null>(null);

  // Sync sound preference from localStorage on mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved === "false") {
        setSoundEnabled(false);
        soundEnabledRef.current = false;
      } else {
        setSoundEnabled(true);
        soundEnabledRef.current = true;
      }
      const savedSeen = window.sessionStorage.getItem(LAST_SEEN_KEY);
      if (savedSeen) {
        lastSeenIdRef.current = savedSeen;
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Unlock Web Audio on first user interaction in /admin
  useEffect(() => {
    const handleUnlock = () => {
      unlockAdminAudio();
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, []);

  // Poll /api/admin/orders/live-status every 15s + on custom event / tab visibility
  const fetchLiveStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/orders/live-status", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        pendingCount?: number;
        unreceivedReturnsCount?: number;
        recentPending?: LivePendingOrder[];
      };
      const nextCount = typeof data.pendingCount === "number" ? data.pendingCount : 0;
      const nextReturnsCount =
        typeof data.unreceivedReturnsCount === "number" ? data.unreceivedReturnsCount : 0;
      const nextRecent = Array.isArray(data.recentPending) ? data.recentPending : [];
      setPendingCount(nextCount);
      setUnreceivedReturnsCount(nextReturnsCount);
      setRecentPending(nextRecent);

      const latest = nextRecent[0] ?? null;
      if (!hasInitializedRef.current) {
        hasInitializedRef.current = true;
        if (latest?.id) {
          lastSeenIdRef.current = latest.id;
          try {
            window.sessionStorage.setItem(LAST_SEEN_KEY, latest.id);
          } catch {
            // ignore
          }
        }
        return;
      }

      if (latest && latest.id !== lastSeenIdRef.current) {
        lastSeenIdRef.current = latest.id;
        try {
          window.sessionStorage.setItem(LAST_SEEN_KEY, latest.id);
        } catch {
          // ignore
        }
        if (soundEnabledRef.current) {
          playNewOrderChime();
        }
        setToastOrder(latest);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => {
          setToastOrder(null);
        }, 12_000);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void fetchLiveStatus();
    const interval = window.setInterval(() => {
      void fetchLiveStatus();
    }, POLL_INTERVAL_MS);

    const handleOrdersUpdated = () => {
      void fetchLiveStatus();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchLiveStatus();
      }
    };

    window.addEventListener("bigstore:orders-updated", handleOrdersUpdated);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("bigstore:orders-updated", handleOrdersUpdated);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [fetchLiveStatus]);

  // Dynamic browser tab title
  useEffect(() => {
    if (pendingCount > 0) {
      document.title = `(${pendingCount}) طلب جديد — BIG STORE Admin`;
    } else {
      document.title = "BIG STORE Admin — لوحة التحكم";
    }
  }, [pendingCount, pathname]);

  // Close bell dropdown on outside click or Escape
  useEffect(() => {
    if (!bellOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBellOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [bellOpen]);

  function toggleSound() {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEnabledRef.current = next;
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      if (next) {
        unlockAdminAudio();
      }
      return next;
    });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const activeItem = NAV_ITEMS.find((item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href)
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111827] text-slate-100">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-[#B86B77] text-white font-extrabold text-xs flex items-center justify-center">
            BS
          </span>
          <div className="leading-none">
            <p translate="no" className="text-sm font-extrabold text-white">BIG STORE</p>
            <p className="text-[11px] text-slate-400 mt-0.5">لوحة الإدارة</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="إغلاق القائمة"
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="قائمة لوحة التحكم" className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? "bg-[#B86B77] text-white shadow-xs"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              {item.href === "/admin/orders" && pendingCount > 0 && (
                <span
                  data-testid="sidebar-pending-badge"
                  className="ms-auto min-w-[22px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums"
                >
                  {pendingCount}
                </span>
              )}
              {item.href === "/admin/returns" && unreceivedReturnsCount > 0 && (
                <span
                  data-testid="sidebar-returns-badge"
                  className="ms-auto min-w-[22px] h-5 px-1.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums"
                >
                  {unreceivedReturnsCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-2 shrink-0">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-white/10 text-white text-xs font-bold hover:bg-white/20 transition-colors"
        >
          <span>عرض المتجر</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl text-rose-300 text-xs font-bold hover:bg-rose-500/15 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح القائمة"
              className="lg:hidden p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {activeItem?.label || "لوحة التحكم"}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Sound Toggle */}
            <button
              type="button"
              data-testid="admin-sound-toggle"
              onClick={toggleSound}
              aria-label={soundEnabled ? "كتم صوت إشعارات الطلبات" : "تفعيل صوت إشعارات الطلبات"}
              title={soundEnabled ? "صوت الإشعارات مفعّل (اضغط للكتم)" : "صوت الإشعارات مكتوم (اضغط للتفعيل)"}
              className={`p-2 rounded-lg border transition-colors ${
                soundEnabled
                  ? "border-slate-200 text-slate-700 hover:bg-slate-50"
                  : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {/* Bell Notifications Dropdown */}
            <div ref={bellRef} className="relative">
              <button
                type="button"
                data-testid="admin-bell-button"
                onClick={() => setBellOpen((open) => !open)}
                aria-label={`إشعارات الطلبات الجديدة (${pendingCount})`}
                aria-expanded={bellOpen}
                className="relative p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {pendingCount > 0 && (
                  <span
                    data-testid="topbar-pending-badge"
                    className="absolute -top-1.5 -end-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums ring-2 ring-white"
                  >
                    {pendingCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div
                  data-testid="admin-bell-dropdown"
                  className="absolute end-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-40"
                >
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900">
                      أحدث الطلبات الجديدة
                    </span>
                    <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                      قيد الانتظار: {pendingCount}
                    </span>
                  </div>

                  {recentPending.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-500">
                      لا توجد طلبات جديدة قيد الانتظار حالياً
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {recentPending.map((order) => (
                        <li key={order.id}>
                          <Link
                            href={`/admin/orders?open=${order.id}`}
                            onClick={() => setBellOpen(false)}
                            className="block px-4 py-3 hover:bg-slate-50 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                dir="ltr"
                                className="text-xs font-extrabold text-[#B86B77] tabular-nums"
                              >
                                #{order.orderNumber}
                              </span>
                              <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                                {formatEgp(order.entryTotalMinor, "ar")}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-800 mt-1 truncate">
                              {order.recipientName}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {order.governorateNameAr}
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="p-2.5 bg-slate-50 border-t border-slate-200">
                    <Link
                      href="/admin/orders"
                      onClick={() => setBellOpen(false)}
                      className="block w-full text-center py-1.5 rounded-lg text-xs font-bold text-slate-800 hover:bg-slate-200 transition-colors"
                    >
                      عرض كل الطلبات
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <span>عرض المتجر</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <div className="flex items-center gap-2 ps-3 border-s border-slate-200">
              <div className="text-end hidden sm:block leading-tight">
                <p className="text-xs font-extrabold text-slate-900">{user.name}</p>
                <p className="text-[11px] text-slate-500">{user.email}</p>
              </div>
              <span className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                {user.name.slice(0, 1)}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* New Order Toast Banner */}
      {toastOrder && (
        <div
          data-testid="new-order-toast"
          role="status"
          aria-live="polite"
          className="fixed top-20 end-4 sm:end-6 z-50 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-slate-900 text-white border border-slate-700 rounded-2xl shadow-2xl p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-extrabold text-amber-300">إشعار طلب جديد</p>
              <p className="text-sm font-bold leading-snug">
                طلب جديد{" "}
                <span dir="ltr" className="inline-block tabular-nums">
                  #{toastOrder.orderNumber}
                </span>{" "}
                — {toastOrder.recipientName} — {formatEgp(toastOrder.entryTotalMinor, "ar")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToastOrder(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Link
              href={`/admin/orders?open=${toastOrder.id}`}
              onClick={() => setToastOrder(null)}
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#B86B77] text-white text-xs font-extrabold hover:bg-[#9B5460] transition-colors"
            >
              فتح الطلب
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
