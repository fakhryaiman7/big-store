import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { PrismaClient } from "@prisma/client";
import { sanitizeSafeHref } from "../src/lib/format";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const ROOT = process.cwd();
const dbUrlRaw = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || "";
const dbUrl = dbUrlRaw
  ? `${dbUrlRaw}${dbUrlRaw.includes("?") ? "&" : "?"}connection_limit=2`
  : undefined;
const prisma = new PrismaClient(dbUrl ? { datasources: { db: { url: dbUrl } } } : undefined);

interface AuditRow {
  num: number;
  name: string;
  status: "PASS" | "FAIL";
  detail: string;
}

const results: AuditRow[] = [];
const cleanupEmails: string[] = [];
const cleanupCouponCodes: string[] = [];
const cleanupOrderNumbers: string[] = [];
const cleanupMediaIds: string[] = [];
const cleanupRateLimitPrefixes: string[] = [];

function record(num: number, name: string, passed: boolean, detail: string) {
  results.push({ num, name, status: passed ? "PASS" : "FAIL", detail });
  console.log(`[${num}/14] ${passed ? "PASS" : "FAIL"} — ${name}: ${detail}`);
}

function walkFiles(dir: string, exts?: string[]): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (!exts || exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/bs_session=[^;]+/);
  return match ? match[0] : "";
}

async function registerCustomer(email: string, password: string, extra: Record<string, unknown> = {}) {
  cleanupEmails.push(email);
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.99.0.${Math.floor(Math.random() * 200) + 1}` },
    body: JSON.stringify({
      name: "Security Test User",
      email,
      phone: "01099990001",
      password,
      ...extra,
    }),
  });
  const cookie = extractCookie(res);
  const data = await res.json();
  return { res, cookie, data };
}

async function main() {
  const runId = Date.now().toString(36);
  const seedImg = fs.readFileSync(path.join(ROOT, "public/seed/cat-mens-warmers.webp"));

  // Load real product, variant, and governorate for order exploit tests
  const gov = await prisma.shippingGovernorate.findUnique({ where: { code: "SHR" } });
  const monaliza = await prisma.product.findUnique({
    where: { slug: "monaliza-mens-warmer" },
    include: { variants: true },
  });
  if (!gov || !monaliza || monaliza.variants.length === 0) {
    throw new Error("Missing seeded SHR governorate or monaliza-mens-warmer product");
  }
  const testVariant = monaliza.variants.find((v) => v.stock >= 15) ?? monaliza.variants[0];
  const initialVariantStock = testVariant.stock;

  // Prepare fresh test Customer A & B
  const emailA = `sec-a-${runId}@example.com`;
  const emailB = `sec-b-${runId}@example.com`;
  const regA = await registerCustomer(emailA, "SecPass123!", { role: "ADMIN" });
  const regB = await registerCustomer(emailB, "SecPass123!");
  const cookieA = regA.cookie;
  const cookieB = regB.cookie;

  // Login Admin for upload test
  const adminLogin = await fetch(`${BASE}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.98.0.1` },
    body: JSON.stringify({ email: "admin@bigstore.eg", password: "Admin123!" }),
  });
  const adminCookie = extractCookie(adminLogin);

  try {
    // 1. /admin & /api/admin/* Access Control
    {
      const adminEndpoints = [
        "/api/admin/products",
        "/api/admin/orders",
        "/api/admin/customers",
        "/api/admin/settlements",
        "/api/admin/cms",
        "/api/admin/shipping",
      ];
      let ok = true;
      const fails: string[] = [];
      for (const ep of adminEndpoints) {
        const u = await fetch(`${BASE}${ep}`);
        if (u.status !== 401) { ok = false; fails.push(`unauth ${ep}=${u.status}`); }
        const c = await fetch(`${BASE}${ep}`, { headers: { Cookie: cookieA } });
        if (c.status !== 403) { ok = false; fails.push(`cust ${ep}=${c.status}`); }
      }
      const unauthUp = await fetch(`${BASE}/api/admin/upload`, { method: "POST" });
      if (unauthUp.status !== 401) { ok = false; fails.push(`unauth upload=${unauthUp.status}`); }
      const custUp = await fetch(`${BASE}/api/admin/upload`, { method: "POST", headers: { Cookie: cookieA } });
      if (custUp.status !== 403) { ok = false; fails.push(`cust upload=${custUp.status}`); }
      const uPage = await fetch(`${BASE}/admin`, { redirect: "manual" });
      if (![302, 303, 307, 308].includes(uPage.status) || !(uPage.headers.get("location") || "").includes("/admin/login")) {
        ok = false; fails.push(`unauth /admin=${uPage.status} loc=${uPage.headers.get("location")}`);
      }
      const cPage = await fetch(`${BASE}/admin`, { redirect: "manual", headers: { Cookie: cookieA } });
      if (![302, 303, 307, 308].includes(cPage.status) || !(cPage.headers.get("location") || "").includes("/admin/login")) {
        ok = false; fails.push(`cust /admin=${cPage.status} loc=${cPage.headers.get("location")}`);
      }
      record(1, "/admin & /api/admin/* Access Control", ok, ok ? "All 7 API routes (401/403) & /admin redirects enforced" : fails.join("; "));
    }

    // Create Customer A address + order for checks 2, 4, 6
    const addrRes = await fetch(`${BASE}/api/account/addresses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ label: "Home A", governorateId: gov.id, city: "الزقازيق", street: "Street 1 A", isDefault: true }),
    });
    const addrA = (await addrRes.json()).address;

    const orderTamperRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA, "x-forwarded-for": "10.97.0.1" },
      body: JSON.stringify({
        recipientName: "<script>alert(1)</script> Buyer",
        recipientPhone: "01099990001",
        governorateId: gov.id,
        areaCity: "الزقازيق",
        addressLine: "شارع الاختبار 123 — اختبار أمني",
        customerNotes: "<script>alert(1)</script>",
        // Attempted price, status, and payment forgery:
        priceMinor: 1,
        subtotalMinor: 1,
        discountMinor: 999999,
        shippingFeeMinor: 0,
        entryTotalMinor: 1,
        collectedTotalMinor: 0,
        shipmentStatus: "DELIVERED",
        status: "PAID",
        isPaid: true,
        paymentMethod: "CARD_PAID",
        paymentRecordId: "forged-rec-id",
        items: [{ productId: monaliza.id, variantId: testVariant.id, quantity: 3 }],
      }),
    });
    const orderTamperBody = await orderTamperRes.json();
    if (!orderTamperRes.ok) {
      throw new Error(`orderTamperRes failed ${orderTamperRes.status}: ${JSON.stringify(orderTamperBody)}`);
    }
    const orderA = orderTamperBody.order;
    if (orderA?.orderNumber) cleanupOrderNumbers.push(orderA.orderNumber);

    // 2. IDOR
    {
      const bOrderApi = await fetch(`${BASE}/api/orders/${orderA.orderNumber}`, { headers: { Cookie: cookieB } });
      const bAddrPatch = await fetch(`${BASE}/api/account/addresses/${addrA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({ city: "Hacked" }),
      });
      const bAddrDel = await fetch(`${BASE}/api/account/addresses/${addrA.id}`, {
        method: "DELETE",
        headers: { Cookie: cookieB },
      });
      const bOrderPage = await fetch(`${BASE}/order-confirmation/${orderA.orderNumber}`, {
        headers: { Cookie: cookieB },
        redirect: "manual",
      });
      const ok =
        bOrderApi.status === 403 &&
        bAddrPatch.status === 404 &&
        bAddrDel.status === 404 &&
        bOrderPage.status === 404;
      record(
        2,
        "IDOR Protection",
        ok,
        `OrderAPI=${bOrderApi.status}, AddrPATCH=${bAddrPatch.status}, AddrDELETE=${bAddrDel.status}, ConfirmPage=${bOrderPage.status}`
      );
    }

    // 3. Browser API Keys & Secrets Leak
    {
      const scanFiles = [
        ...walkFiles(path.join(ROOT, "src/components"), [".ts", ".tsx", ".js", ".jsx"]),
        ...walkFiles(path.join(ROOT, ".next/static"), [".js", ".css", ".map"]),
      ];
      const forbidden = /DATABASE_URL|ADMIN_SESSION_SECRET|SESSION_SECRET|postgres:\/\/|postgresql:\/\/|prisma\+postgres:\/\/|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
      const leaks: string[] = [];
      for (const f of scanFiles) {
        const content = fs.readFileSync(f, "utf8");
        if (forbidden.test(content)) leaks.push(path.relative(ROOT, f));
      }
      record(3, "Browser Keys & Secrets Leak", leaks.length === 0, leaks.length === 0 ? `Scanned ${scanFiles.length} files — 0 secrets leaked` : `Leaks: ${leaks.join(", ")}`);
    }

    // 4. Price Tampering
    {
      // 3-pc Monaliza bundle = 70000 + SHR shipping 5000 = 75000
      const ok =
        orderTamperRes.status === 201 &&
        orderA.subtotalMinor === 70000 &&
        orderA.discountMinor === 0 &&
        orderA.shippingFeeMinor === 5000 &&
        orderA.entryTotalMinor === 75000;
      record(4, "Price Tampering", ok, `Recomputed subtotal=${orderA.subtotalMinor}, shipping=${orderA.shippingFeeMinor}, total=${orderA.entryTotalMinor}`);
    }

    // 5. Negative / Zero / Float / Extreme Quantity
    {
      const badQtys = [-1, 0, 1.5, 999999];
      const statuses: number[] = [];
      for (const qty of badQtys) {
        const r = await fetch(`${BASE}/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookieA, "x-forwarded-for": "10.97.0.2" },
          body: JSON.stringify({
            recipientName: "Qty Test",
            recipientPhone: "01099990001",
            governorateId: gov.id,
            areaCity: "الزقازيق",
            addressLine: "شارع الاختبار 123",
            items: [{ productId: monaliza.id, variantId: testVariant.id, quantity: qty }],
          }),
        });
        statuses.push(r.status);
      }
      const ok = statuses.every((s) => s === 400);
      record(5, "Negative / Zero / Float Quantity", ok, `[-1, 0, 1.5, 999999] -> [${statuses.join(", ")}]`);
    }

    // 6. Payment & Status Forgery
    {
      const dbOrder = await prisma.order.findUnique({ where: { orderNumber: orderA.orderNumber } });
      const ok =
        dbOrder !== null &&
        dbOrder.shipmentStatus === "PENDING" &&
        dbOrder.paymentMethod === "COD" &&
        dbOrder.paymentRecordId === null &&
        dbOrder.collectedTotalMinor === dbOrder.entryTotalMinor;
      record(
        6,
        "Payment & Status Forgery",
        ok,
        `status=${dbOrder?.shipmentStatus}, method=${dbOrder?.paymentMethod}, paymentRecordId=${dbOrder?.paymentRecordId}, collected=${dbOrder?.collectedTotalMinor}`
      );
    }

    // 7. Coupon Abuse & Race Condition
    {
      const reuseCode = `SECREUSE${runId.toUpperCase()}`;
      const raceCode = `SECRACE${runId.toUpperCase()}`;
      cleanupCouponCodes.push(reuseCode, raceCode);
      await prisma.coupon.create({
        data: { code: reuseCode, discountType: "FIXED", discountValue: 5000, maxUses: 10, isActive: true },
      });
      await prisma.coupon.create({
        data: { code: raceCode, discountType: "FIXED", discountValue: 5000, maxUses: 1, isActive: true },
      });

      const makeOrder = async (cookie: string, couponCode: string, ipSuffix: number) => {
        const res = await fetch(`${BASE}/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie, "x-forwarded-for": `10.96.0.${ipSuffix}` },
          body: JSON.stringify({
            recipientName: "Coupon Test",
            recipientPhone: "01099990001",
            governorateId: gov.id,
            areaCity: "الزقازيق",
            addressLine: "شارع الاختبار 123",
            couponCode,
            items: [{ productId: monaliza.id, variantId: testVariant.id, quantity: 1 }],
          }),
        });
        const data = await res.json();
        if (data?.order?.orderNumber) cleanupOrderNumbers.push(data.order.orderNumber);
        return res.status;
      };

      // Per-user reuse test
      const r1 = await makeOrder(cookieA, reuseCode, 1);
      const r2 = await makeOrder(cookieA, reuseCode, 2);

      // Race condition test with 3 fresh users against maxUses=1
      const u1 = await registerCustomer(`race1-${runId}@example.com`, "SecPass123!");
      const u2 = await registerCustomer(`race2-${runId}@example.com`, "SecPass123!");
      const u3 = await registerCustomer(`race3-${runId}@example.com`, "SecPass123!");
      const raceStatuses = await Promise.all([
        makeOrder(u1.cookie, raceCode, 11),
        makeOrder(u2.cookie, raceCode, 12),
        makeOrder(u3.cookie, raceCode, 13),
      ]);
      const dbRaceCoupon = await prisma.coupon.findUnique({ where: { code: raceCode } });
      const wins = raceStatuses.filter((s) => s === 201).length;
      const rejects = raceStatuses.filter((s) => s === 400).length;
      const ok = r1 === 201 && r2 === 400 && wins === 1 && rejects === 2 && dbRaceCoupon?.usedCount === 1;
      record(
        7,
        "Coupon Abuse & Race Condition",
        ok,
        `reuse=[${r1},${r2}], race=[${raceStatuses.join(",")}] usedCount=${dbRaceCoupon?.usedCount}`
      );
    }

    // 8. Privilege Escalation via Registration / Profile
    {
      await fetch(`${BASE}/api/account/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookieA },
        body: JSON.stringify({ name: "Security User A", phone: "01099990001", role: "ADMIN" }),
      });
      const dbA = await prisma.user.findUnique({ where: { email: emailA } });
      const adminCheck = await fetch(`${BASE}/api/admin/products`, { headers: { Cookie: cookieA } });
      const ok = dbA?.role === "CUSTOMER" && adminCheck.status === 403;
      record(8, "Privilege Escalation", ok, `DB role=${dbA?.role}, GET /api/admin/products=${adminCheck.status}`);
    }

    // 9. Login Brute-Force Rate Limiting
    {
      const bfEmail = `bf-${runId}@example.com`;
      const bfIp = `10.95.0.${Math.floor(Math.random() * 200) + 1}`;
      cleanupRateLimitPrefixes.push(bfIp);
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const r = await fetch(`${BASE}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": bfIp },
          body: JSON.stringify({ email: bfEmail, password: "WrongPassword!" }),
        });
        statuses.push(r.status);
      }
      const ok = statuses.slice(0, 5).every((s) => s === 401) && statuses[5] === 429;
      record(9, "Login Brute-Force Rate Limit", ok, `6 attempts -> [${statuses.join(", ")}]`);
    }

    // 10. AI Prompt Injection
    {
      const apiFiles = walkFiles(path.join(ROOT, "src/app/api"), [".ts"]);
      const hasAi = apiFiles.some((f) => /openai|gemini|anthropic|\/chat|\/llm/i.test(f));
      record(10, "AI Prompt Injection", !hasAi, "N/A — no LLM/AI endpoints present in codebase");
    }

    // 11. Stored & Reflected XSS + CSP / Security Headers
    {
      const srcFiles = walkFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);
      const hasDangerous = srcFiles.some((f) => fs.readFileSync(f, "utf8").includes("dangerouslySetInnerHTML"));
      const homeRes = await fetch(`${BASE}/`);
      const csp = homeRes.headers.get("content-security-policy") || "";
      const nosniff = homeRes.headers.get("x-content-type-options") || "";
      const accHtml = await (await fetch(`${BASE}/account`, { headers: { Cookie: cookieA } })).text();
      const rawScriptInjected = accHtml.includes("<script>alert(1)</script>");
      const safeHrefOk =
        sanitizeSafeHref("javascript:alert(1)") === "/" &&
        sanitizeSafeHref("//evil.com") === "/" &&
        sanitizeSafeHref("https://example.com") === "https://example.com/";
      const ok = !hasDangerous && csp.includes("default-src") && nosniff === "nosniff" && !rawScriptInjected && safeHrefOk;
      record(
        11,
        "Stored & Reflected XSS + CSP",
        ok,
        `dangerouslySetInnerHTML=${hasDangerous}, CSP=${Boolean(csp)}, nosniff=${nosniff}, rawScript=${rawScriptInjected}, safeHref=${safeHrefOk}`
      );
    }

    // 12. Malicious File Upload
    {
      const tryUpload = async (name: string, mime: string, buf: Buffer) => {
        const fd = new FormData();
        fd.append("file", new File([new Uint8Array(buf)], name, { type: mime }));
        const r = await fetch(`${BASE}/api/admin/upload`, {
          method: "POST",
          headers: { Cookie: adminCookie },
          body: fd,
        });
        return r;
      };
      const rSvg = await tryUpload("evil.svg", "image/svg+xml", Buffer.from("<svg onload=alert(1)/>"));
      const rSvgDisguise = await tryUpload("evil.png", "image/png", Buffer.from("<svg onload=alert(1)/>"));
      const rHtml = await tryUpload("evil.html", "text/html", Buffer.from("<script>alert(1)</script>"));
      const rJs = await tryUpload("evil.js", "application/javascript", Buffer.from("alert(1)"));
      const rPhp = await tryUpload("shell.php", "image/jpeg", Buffer.from("<?php system($_GET['c']); ?>"));
      const rFakeJpg = await tryUpload("fake.jpg", "image/jpeg", Buffer.from("not-a-jpeg-file-at-all"));
      const rBig = await tryUpload("big.webp", "image/webp", Buffer.alloc(5 * 1024 * 1024 + 100));
      const rGood = await tryUpload("valid.webp", "image/webp", seedImg);
      const goodData = rGood.status === 201 ? await rGood.json() : null;
      if (goodData?.id) cleanupMediaIds.push(goodData.id);
      const served = goodData?.url ? await fetch(`${BASE}${goodData.url}`) : null;
      const ok =
        [rSvg, rSvgDisguise, rHtml, rJs, rPhp, rFakeJpg, rBig].every((r) => r.status === 400) &&
        rGood.status === 201 &&
        served?.status === 200 &&
        served.headers.get("x-content-type-options") === "nosniff" &&
        served.headers.get("content-type") === "image/webp";
      record(
        12,
        "Malicious File Upload",
        ok,
        `rejected=[${[rSvg, rSvgDisguise, rHtml, rJs, rPhp, rFakeJpg, rBig].map((r) => r.status).join(",")}], valid=${rGood.status}, served=${served?.status} (${served?.headers.get("x-content-type-options")})`
      );
    }

    // 13. .env Committed to Git
    {
      const gi = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
      const ignoresEnv = gi.includes(".env*") || (gi.includes(".env") && gi.includes(".env.local"));
      let trackedEnv = "";
      try {
        trackedEnv = execSync("git ls-files", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
          .split("\n")
          .filter((l) => /(^|\/)\.env($|\.)/.test(l) && !l.endsWith(".env.example"))
          .join(",");
      } catch {
        trackedEnv = "";
      }
      const ok = ignoresEnv && trackedEnv === "";
      record(13, ".env Committed to Git", ok, `.gitignore covers .env*=${ignoresEnv}, tracked=${trackedEnv || "none"}`);
    }

    // 14. SQL Injection
    {
      const srcFiles = walkFiles(path.join(ROOT, "src"), [".ts", ".tsx"]);
      const rawSqlHits = srcFiles.filter((f) => /\$queryRawUnsafe|\$executeRawUnsafe|\$queryRaw\b|\$executeRaw\b/.test(fs.readFileSync(f, "utf8")));
      const sqliRes = await fetch(`${BASE}/api/products?q=${encodeURIComponent("' OR '1'='1")}`);
      const sqliData = await sqliRes.json();
      const loginSqli = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.94.0.1" },
        body: JSON.stringify({ email: "'; DROP TABLE \"User\"; --@x.com", password: "x" }),
      });
      const userCount = await prisma.user.count();
      const ok = rawSqlHits.length === 0 && sqliRes.status === 200 && Array.isArray(sqliData.products) && sqliData.products.length === 0 && [400, 401].includes(loginSqli.status) && userCount >= 2;
      record(14, "SQL Injection", ok, `rawSqlHits=${rawSqlHits.length}, searchStatus=${sqliRes.status} (rows=${sqliData.products?.length}), usersIntact=${userCount}`);
    }
  } finally {
    // Cleanup ALL synthetic test artifacts
    if (cleanupOrderNumbers.length > 0) {
      await prisma.order.deleteMany({ where: { orderNumber: { in: cleanupOrderNumbers } } });
    }
    if (cleanupCouponCodes.length > 0) {
      await prisma.coupon.deleteMany({ where: { code: { in: cleanupCouponCodes } } });
    }
    if (cleanupMediaIds.length > 0) {
      await prisma.mediaAsset.deleteMany({ where: { id: { in: cleanupMediaIds } } });
    }
    if (cleanupEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: cleanupEmails } } });
    }
    await prisma.productVariant.update({ where: { id: testVariant.id }, data: { stock: initialVariantStock } });
    await prisma.rateLimitBucket.deleteMany({
      where: {
        OR: [
          { key: { startsWith: "register:10.99." } },
          { key: { startsWith: "order:" } },
          { key: { startsWith: "login-fail:10.95." } },
          { key: { startsWith: "login-ip:10.95." } },
          { key: { startsWith: "login-fail:10.94." } },
          { key: { startsWith: "login-ip:10.94." } },
          { key: { startsWith: "admin-login-fail:10.98." } },
          { key: { startsWith: "admin-login-ip:10.98." } },
        ],
      },
    });
    await prisma.$disconnect();
  }

  const failed = results.filter((r) => r.status === "FAIL");
  console.log(`\nSUMMARY: ${results.length - failed.length}/14 PASS, ${failed.length} FAIL`);
  if (failed.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
