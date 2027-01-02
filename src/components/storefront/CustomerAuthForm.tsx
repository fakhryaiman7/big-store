"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";

export default function CustomerAuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") || "/account";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { name, email, phone, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "حدث خطأ غير متوقع");
        return;
      }
      if (data.user?.role === "ADMIN") {
        router.push("/admin");
        router.refresh();
        return;
      }
      const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/account";
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم، حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-16 lg:py-20">
      <div className="rounded-2xl bg-white border border-[#F0E6E2] p-6 sm:p-8 shadow-sm">
        <div className="flex rounded-full bg-[#FAF6F4] p-1 mb-6 border border-[#F0E6E2]">
          <Link
            href={`/login${nextPath !== "/account" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className={`flex-1 text-center py-2 rounded-full text-sm font-bold transition-colors ${
              mode === "login" ? "bg-[#18181B] text-white" : "text-[#6B6560] hover:text-[#1C1917]"
            }`}
          >
            تسجيل الدخول
          </Link>
          <Link
            href={`/register${nextPath !== "/account" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
            className={`flex-1 text-center py-2 rounded-full text-sm font-bold transition-colors ${
              mode === "register" ? "bg-[#18181B] text-white" : "text-[#6B6560] hover:text-[#1C1917]"
            }`}
          >
            حساب جديد
          </Link>
        </div>

        <h1 className="text-2xl font-extrabold text-[#1C1917] mb-1">
          {mode === "login" ? "مرحباً بعودتك" : "إنشاء حساب عميل جديد"}
        </h1>
        <p className="text-sm text-[#6B6560] mb-6">
          {mode === "login"
            ? "سجل دخولك لمتابعة طلباتك وإتمام الشراء بسهولة"
            : "أنشئ حسابك لحفظ عناوينك ومتابعة حالة شحناتك"}
        </p>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-bold text-[#1C1917] mb-1.5">
                الاسم بالكامل
              </label>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: أحمد محمد…"
                className="w-full rounded-xl border border-[#E5D5CF] bg-white px-4 py-2.5 text-sm focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
              />
            </div>
          )}

          {mode === "register" && (
            <div>
              <label htmlFor="auth-phone" className="block text-sm font-bold text-[#1C1917] mb-1.5">
                رقم الموبايل
              </label>
              <input
                id="auth-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010xxxxxxxx"
                className="w-full rounded-xl border border-[#E5D5CF] bg-white px-4 py-2.5 text-sm text-start focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-bold text-[#1C1917] mb-1.5">
              البريد الإلكتروني
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="username email"
              spellCheck={false}
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl border border-[#E5D5CF] bg-white px-4 py-2.5 text-sm text-start focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="auth-password" className="block text-sm font-bold text-[#1C1917]">
                كلمة المرور
              </label>
              {mode === "login" && (
                <Link
                  href="/forgot-password"
                  className="text-xs font-bold text-[#B86B77] hover:underline"
                >
                  نسيت كلمة السر؟
                </Link>
              )}
            </div>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={mode === "register" ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-xl border border-[#E5D5CF] bg-white px-4 py-2.5 text-sm focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#18181B] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
          >
            {mode === "login" ? (
              <LogIn className="w-4 h-4" aria-hidden="true" />
            ) : (
              <UserPlus className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {loading
                ? "جاري المعالجة…"
                : mode === "login"
                ? "تسجيل الدخول"
                : "إنشاء الحساب"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
