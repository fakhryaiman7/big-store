"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "بيانات الدخول غير صحيحة");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl border border-slate-200">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[#111827] text-white flex items-center justify-center mb-4">
            <ShieldCheck className="w-7 h-7 text-[#B86B77]" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">لوحة تحكم بيج ستور</h1>
          <p translate="no" className="text-xs font-bold text-slate-500 mt-1">BIG STORE Admin Portal</p>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-bold text-slate-800 mb-1.5">
              البريد الإلكتروني للإدارة
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@bigstore.eg"
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-bold text-slate-800 mb-1.5">
              كلمة المرور
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-[#B86B77] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B86B77]/30"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#111827] text-white text-sm font-bold hover:bg-[#B86B77] transition-colors disabled:opacity-50"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? "جاري تسجيل الدخول…" : "دخول إلى لوحة التحكم"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
