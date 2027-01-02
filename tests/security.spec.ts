import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const ROOT = process.cwd();
const dbUrlRaw = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || "";
const isRemoteDb = Boolean(dbUrlRaw) && !dbUrlRaw.includes("127.0.0.1") && !dbUrlRaw.includes("localhost");
const dbUrl =
  dbUrlRaw && isRemoteDb && !dbUrlRaw.includes("connection_limit=")
    ? `${dbUrlRaw}${dbUrlRaw.includes("?") ? "&" : "?"}connection_limit=2`
    : dbUrlRaw || undefined;

const prisma = new PrismaClient(dbUrl ? { datasources: { db: { url: dbUrl } } } : undefined);

interface CheckResult {
  num: number;
  name: string;
  passed: boolean;
  detail: string;
}

const results: CheckResult[] = [];
const cleanupEmails: string[] = [];
const cleanupOrderNumbers: string[] = [];
const cleanupMediaIds: string[] = [];
const cleanupIpPrefixes: string[] = [];

function record(num: number, name: string, passed: boolean, detail: string) {
  results.push({ num, name, passed, detail });
  console.log(`[${num}/8] ${passed ? "PASS" : "FAIL"} — ${name}: ${detail}`);
}

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/bs_session=[^;]+/);
  return match ? match[0] : "";
}

async function registerCustomer(
  email: string,
  password: string,
  ipOctet: number,
  extra: Record<string, unknown> = {}
) {
  const ip = `10.88.0.${ipOctet}`;
  cleanupEmails.push(email);
  cleanupIpPrefixes.push(ip);
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({
      name: "QA Security User",
      email,
      phone: "01099990002",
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
  const sampleWebp = fs.readFileSync(path.join(ROOT, "public/seed/cat-mens-warmers.webp"));

  const gov = await prisma.shippingGovernorate.findUnique({ where: { code: "SHR" } });
  const monaliza = await prisma.product.findUnique({
    where: { slug: "monaliza-mens-warmer" },
    include: { variants: true },
  });
  if (!gov || !monaliza || monaliza.variants.length === 0) {
    throw new Error("Missing seeded SHR governorate or monaliza-mens-warmer product");
  }
  const testVariant = monaliza.variants.find((v) => v.stock >= 10) ?? monaliza.variants[0];
  const initialVariantStock = testVariant.stock;

  const emailA = `qa-a-${runId}@example.com`;
  const emailB = `qa-b-${runId}@example.com`;
  const regA = await registerCustomer(emailA, "QaPass123!", 11, { role: "ADMIN" });
  const regB = await registerCustomer(emailB, "QaPass123!", 12);
  if (regA.res.status !== 201 || !regA.cookie) {
    throw new Error(`Failed to register Customer A: ${regA.res.status} ${JSON.stringify(regA.data)}`);
  }
  if (regB.res.status !== 201 || !regB.cookie) {
    throw new Error(`Failed to register Customer B: ${regB.res.status} ${JSON.stringify(regB.data)}`);
  }

  const adminIp = "10.87.0.1";
  cleanupIpPrefixes.push(adminIp);
  const adminLogin = await fetch(`${BASE}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": adminIp },
    body: JSON.stringify({ email: "admin@bigstore.eg", password: "Admin123!" }),
  });
  const adminCookie = extractCookie(adminLogin);
  if (adminLogin.status !== 200 || !adminCookie) {
    throw new Error(`Failed to login seeded Admin: ${adminLogin.status}`);
  }

  try {
    // 1. Access Control (RBAC)
    {
      const endpoints = [
        "/api/admin/products",
        "/api/admin/orders",
        "/api/admin/customers",
        "/api/admin/settlements",
        "/api/admin/cms",
        "/api/admin/shipping",
        "/api/admin/profit",
        "/api/admin/ad-spend",
        "/api/admin/reviews",
        "/api/admin/telegram",
        "/api/admin/orders/courier-export",
      ];
      const fails: string[] = [];
      for (const ep of endpoints) {
        const unauth = await fetch(`${BASE}${ep}`);
        if (unauth.status !== 401) fails.push(`unauth ${ep}=${unauth.status}`);
        const cust = await fetch(`${BASE}${ep}`, { headers: { Cookie: regA.cookie } });
        if (cust.status !== 403) fails.push(`customer ${ep}=${cust.status}`);
      }
      const unauthUpload = await fetch(`${BASE}/api/admin/upload`, { method: "POST" });
      if (unauthUpload.status !== 401) fails.push(`unauth upload=${unauthUpload.status}`);
      const custUpload = await fetch(`${BASE}/api/admin/upload`, {
        method: "POST",
        headers: { Cookie: regA.cookie },
      });
      if (custUpload.status !== 403) fails.push(`customer upload=${custUpload.status}`);

      const unauthManualOrder = await fetch(`${BASE}/api/admin/orders`, { method: "POST" });
      if (unauthManualOrder.status !== 401) fails.push(`unauth POST /api/admin/orders=${unauthManualOrder.status}`);
      const custManualOrder = await fetch(`${BASE}/api/admin/orders`, {
        method: "POST",
        headers: { Cookie: regA.cookie },
      });
      if (custManualOrder.status !== 403) fails.push(`customer POST /api/admin/orders=${custManualOrder.status}`);

      const unauthReset = await fetch(`${BASE}/api/admin/customers/fake-id/reset-password`, { method: "POST" });
      if (unauthReset.status !== 401) fails.push(`unauth reset-password=${unauthReset.status}`);
      const custReset = await fetch(`${BASE}/api/admin/customers/fake-id/reset-password`, {
        method: "POST",
        headers: { Cookie: regA.cookie },
      });
      if (custReset.status !== 403) fails.push(`customer reset-password=${custReset.status}`);

      const unauthAdminPage = await fetch(`${BASE}/admin`, { redirect: "manual" });
      if (
        ![302, 303, 307, 308].includes(unauthAdminPage.status) ||
        !(unauthAdminPage.headers.get("location") || "").includes("/admin/login")
      ) {
        fails.push(`unauth /admin=${unauthAdminPage.status}`);
      }
      const custAdminPage = await fetch(`${BASE}/admin`, {
        redirect: "manual",
        headers: { Cookie: regA.cookie },
      });
      if (
        ![302, 303, 307, 308].includes(custAdminPage.status) ||
        !(custAdminPage.headers.get("location") || "").includes("/admin/login")
      ) {
        fails.push(`customer /admin=${custAdminPage.status}`);
      }
      record(
        1,
        "Access Control (RBAC)",
        fails.length === 0,
        fails.length === 0
          ? "12 admin APIs + mutating admin endpoints return 401/403 and /admin redirects guests/customers to /admin/login"
          : fails.join("; ")
      );
    }

    // Create Customer A address and tampered order for checks 2, 3, 4
    const addrRes = await fetch(`${BASE}/api/account/addresses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: regA.cookie },
      body: JSON.stringify({
        label: "QA Home A",
        governorateId: gov.id,
        city: "الزقازيق",
        street: "QA Street A",
        isDefault: true,
      }),
    });
    const addrBody = await addrRes.json();
    const addrA = addrBody.address;
    if (addrRes.status !== 201 || !addrA?.id) {
      throw new Error(`Failed to create address A: ${addrRes.status} ${JSON.stringify(addrBody)}`);
    }

    const orderIp = "10.86.0.1";
    cleanupIpPrefixes.push(orderIp);
    const orderRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: regA.cookie,
        "x-forwarded-for": orderIp,
      },
      body: JSON.stringify({
        recipientName: "QA Buyer",
        recipientPhone: "01099990002",
        governorateId: gov.id,
        areaCity: "الزقازيق",
        addressLine: "شارع الاختبار 123",
        // Tampered pricing & status fields that must be ignored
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
        paymentRecordId: "forged-payment-record",
        items: [{ productId: monaliza.id, variantId: testVariant.id, quantity: 3 }],
      }),
    });
    const orderBody = await orderRes.json();
    const orderA = orderBody.order;
    if (orderRes.status !== 201 || !orderA?.orderNumber) {
      throw new Error(`Failed to create order A: ${orderRes.status} ${JSON.stringify(orderBody)}`);
    }
    cleanupOrderNumbers.push(orderA.orderNumber);

    // 2. Tenant / User Isolation (IDOR)
    {
      const readOrder = await fetch(`${BASE}/api/orders/${orderA.orderNumber}`, {
        headers: { Cookie: regB.cookie },
      });
      const patchAddr = await fetch(`${BASE}/api/account/addresses/${addrA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: regB.cookie },
        body: JSON.stringify({ city: "Unauthorized Change" }),
      });
      const deleteAddr = await fetch(`${BASE}/api/account/addresses/${addrA.id}`, {
        method: "DELETE",
        headers: { Cookie: regB.cookie },
      });
      const confirmPage = await fetch(`${BASE}/order-confirmation/${orderA.orderNumber}`, {
        headers: { Cookie: regB.cookie },
        redirect: "manual",
      });
      const passed =
        [403, 404].includes(readOrder.status) &&
        [403, 404].includes(patchAddr.status) &&
        [403, 404].includes(deleteAddr.status) &&
        [403, 404].includes(confirmPage.status);
      record(
        2,
        "Tenant/User Isolation (IDOR)",
        passed,
        `orderAPI=${readOrder.status}, addrPATCH=${patchAddr.status}, addrDELETE=${deleteAddr.status}, confirmPage=${confirmPage.status}`
      );
    }

    // 3. Strict Input Validation
    {
      const badQuantities = [0, -1, 1.5, 999999];
      const statuses: number[] = [];
      for (const quantity of badQuantities) {
        const res = await fetch(`${BASE}/api/orders`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: regA.cookie,
            "x-forwarded-for": "10.86.0.2",
          },
          body: JSON.stringify({
            recipientName: "Validation Buyer",
            recipientPhone: "01099990002",
            governorateId: gov.id,
            areaCity: "الزقازيق",
            addressLine: "شارع الاختبار 123",
            items: [{ productId: monaliza.id, variantId: testVariant.id, quantity }],
          }),
        });
        statuses.push(res.status);
      }
      const passed = statuses.every((s) => s === 400);
      record(3, "Strict Input Validation", passed, `[0, -1, 1.5, 999999] -> [${statuses.join(", ")}]`);
    }

    // 4. Server-Side Pricing, Status Integrity & COGS Privacy
    {
      const dbOrder = await prisma.order.findUnique({
        where: { orderNumber: orderA.orderNumber },
        include: { items: true },
      });
      const publicProductsText = await (await fetch(`${BASE}/api/products`)).text();
      const accountOrdersText = await (
        await fetch(`${BASE}/api/account/orders`, { headers: { Cookie: regA.cookie } })
      ).text();
      const createOrderText = JSON.stringify(orderBody);
      const leakedCost =
        publicProductsText.includes("costPriceMinor") ||
        accountOrdersText.includes("unitCostMinor") ||
        createOrderText.includes("unitCostMinor");
      const snapshotCaptured =
        dbOrder !== null &&
        dbOrder.items.length === 1 &&
        dbOrder.items[0].unitCostMinor === monaliza.costPriceMinor;
      const passed =
        dbOrder !== null &&
        dbOrder.subtotalMinor === 70000 &&
        dbOrder.discountMinor === 0 &&
        dbOrder.shippingFeeMinor === 5000 &&
        dbOrder.entryTotalMinor === 75000 &&
        dbOrder.collectedTotalMinor === 75000 &&
        dbOrder.shipmentStatus === "PENDING" &&
        dbOrder.paymentMethod === "COD" &&
        dbOrder.paymentRecordId === null &&
        snapshotCaptured &&
        !leakedCost;
      record(
        4,
        "Server-Side Pricing, Status Integrity & COGS Privacy",
        passed,
        `subtotal=${dbOrder?.subtotalMinor}, shipping=${dbOrder?.shippingFeeMinor}, total=${dbOrder?.entryTotalMinor}, status=${dbOrder?.shipmentStatus}, snapshotCost=${snapshotCaptured}, costLeaked=${leakedCost}`
      );
    }

    // 5. Registration Field Whitelisting
    {
      await fetch(`${BASE}/api/account/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: regA.cookie },
        body: JSON.stringify({ name: "QA Security User A", phone: "01099990002", role: "ADMIN" }),
      });
      const dbUserA = await prisma.user.findUnique({ where: { email: emailA } });
      const adminApiCheck = await fetch(`${BASE}/api/admin/products`, {
        headers: { Cookie: regA.cookie },
      });
      const passed = dbUserA?.role === "CUSTOMER" && adminApiCheck.status === 403;
      record(
        5,
        "Registration Field Whitelisting",
        passed,
        `dbRole=${dbUserA?.role}, adminApiStatus=${adminApiCheck.status}`
      );
    }

    // 6. Upload Validation (Magic Bytes)
    {
      const uploadFile = async (filename: string, mime: string, buf: Buffer) => {
        const fd = new FormData();
        fd.append("file", new File([new Uint8Array(buf)], filename, { type: mime }));
        return fetch(`${BASE}/api/admin/upload`, {
          method: "POST",
          headers: { Cookie: adminCookie },
          body: fd,
        });
      };

      const rSvg = await uploadFile("test.svg", "image/svg+xml", Buffer.from("<svg onload=alert(1)/>"));
      const rSvgPng = await uploadFile("fake.png", "image/png", Buffer.from("<svg onload=alert(1)/>"));
      const rHtml = await uploadFile("test.html", "text/html", Buffer.from("<script>alert(1)</script>"));
      const rFakeJpg = await uploadFile("fake.jpg", "image/jpeg", Buffer.from("not-a-valid-jpeg"));
      const rOversize = await uploadFile("big.webp", "image/webp", Buffer.alloc(5 * 1024 * 1024 + 64));
      const rValid = await uploadFile("valid.webp", "image/webp", sampleWebp);
      const validBody = rValid.status === 201 ? await rValid.json() : null;
      if (validBody?.id) cleanupMediaIds.push(validBody.id);
      const served = validBody?.url ? await fetch(`${BASE}${validBody.url}`) : null;

      const rejectedStatuses = [rSvg, rSvgPng, rHtml, rFakeJpg, rOversize].map((r) => r.status);
      const passed =
        rejectedStatuses.every((s) => s === 400) &&
        rValid.status === 201 &&
        served?.status === 200 &&
        served.headers.get("content-type") === "image/webp" &&
        served.headers.get("x-content-type-options") === "nosniff";
      record(
        6,
        "Upload Magic-Byte Validation",
        passed,
        `rejected=[${rejectedStatuses.join(",")}], valid=${rValid.status}, served=${served?.status} (${served?.headers.get("content-type")}, ${served?.headers.get("x-content-type-options")})`
      );
    }

    // 7. Security Headers
    {
      const homeRes = await fetch(`${BASE}/`);
      const nosniff = homeRes.headers.get("x-content-type-options") || "";
      const frame = homeRes.headers.get("x-frame-options") || "";
      const csp = homeRes.headers.get("content-security-policy") || "";
      const passed =
        nosniff === "nosniff" &&
        (frame === "SAMEORIGIN" || frame === "DENY") &&
        csp.includes("default-src 'self'") &&
        csp.includes("frame-ancestors");
      record(
        7,
        "Security Headers",
        passed,
        `nosniff=${nosniff}, x-frame-options=${frame}, csp=${Boolean(csp)}`
      );
    }

    // 8. Login Rate Limiting
    {
      const rlIp = "10.85.0.1";
      cleanupIpPrefixes.push(rlIp);
      const rlEmail = `ratelimit-${runId}@example.com`;
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const res = await fetch(`${BASE}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": rlIp },
          body: JSON.stringify({ email: rlEmail, password: "WrongPassword!" }),
        });
        statuses.push(res.status);
      }
      const passed = statuses.slice(0, 5).every((s) => s === 401) && statuses[5] === 429;
      record(8, "Login Rate Limiting", passed, `6 attempts -> [${statuses.join(", ")}]`);
    }
  } finally {
    if (cleanupOrderNumbers.length > 0) {
      await prisma.order.deleteMany({ where: { orderNumber: { in: cleanupOrderNumbers } } });
    }
    if (cleanupMediaIds.length > 0) {
      await prisma.mediaAsset.deleteMany({ where: { id: { in: cleanupMediaIds } } });
    }
    if (cleanupEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: cleanupEmails } } });
    }
    await prisma.productVariant.update({
      where: { id: testVariant.id },
      data: { stock: initialVariantStock },
    });
    const rlOrFilters = cleanupIpPrefixes.flatMap((ip) => [
      { key: { startsWith: `register:${ip}` } },
      { key: { startsWith: `login-fail:${ip}` } },
      { key: { startsWith: `login-ip:${ip}` } },
      { key: { startsWith: `admin-login-fail:${ip}` } },
      { key: { startsWith: `admin-login-ip:${ip}` } },
      { key: { startsWith: `order:${ip}` } },
    ]);
    if (rlOrFilters.length > 0) {
      await prisma.rateLimitBucket.deleteMany({ where: { OR: rlOrFilters } });
    }
    await prisma.$disconnect();
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\nSECURITY QA SUMMARY: ${results.length - failed.length}/${results.length} PASS, ${failed.length} FAIL`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
