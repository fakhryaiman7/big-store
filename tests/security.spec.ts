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

const TOTAL_CHECKS = 12;
const results: CheckResult[] = [];
const cleanupEmails: string[] = [];
const cleanupOrderNumbers: string[] = [];
const cleanupMediaIds: string[] = [];
const cleanupIpPrefixes: string[] = [];
const cleanupCouponIds: string[] = [];
let cleanupProductId: string | null = null;

function record(num: number, name: string, passed: boolean, detail: string) {
  results.push({ num, name, passed, detail });
  console.log(`[${num}/${TOTAL_CHECKS}] ${passed ? "PASS" : "FAIL"} — ${name}: ${detail}`);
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
  const rawSetCookie = res.headers.get("set-cookie") || "";
  const cookie = extractCookie(res);
  const data = await res.json();
  return { res, cookie, rawSetCookie, data };
}

async function main() {
  const runId = Date.now().toString(36);
  const sampleWebp = fs.readFileSync(path.join(ROOT, "public/seed/cat-mens-warmers.webp"));

  // Lookup SHR governorate + a visible non-coming-soon category
  const [gov, cat] = await Promise.all([
    prisma.shippingGovernorate.findUnique({ where: { code: "SHR" } }),
    prisma.category.findFirst({ where: { isVisible: true, isComingSoon: false }, orderBy: { sortOrder: "asc" } }),
  ]);
  if (!gov || !cat) {
    throw new Error("Missing seeded SHR governorate or active category");
  }

  // Create isolated self-contained QA product (never touches real products!)
  const qaProduct = await prisma.product.create({
    data: {
      slug: `qa-sec-prod-${runId}`,
      categoryId: cat.id,
      titleAr: `منتج أمان مؤقت ${runId}`,
      titleEn: `QA Security Product ${runId}`,
      descriptionAr: "منتج مؤقت لاختبارات الأمان",
      descriptionEn: "Temporary QA security test product",
      priceMinor: 25000,
      costPriceMinor: 12000,
      isActive: true,
      variants: {
        create: [
          {
            sku: `QASEC-${runId}-L`,
            size: "L",
            colorNameAr: "أسود",
            colorNameEn: "Black",
            colorHex: "#111111",
            stock: 15,
            priceMinor: null,
            costPriceMinor: 12500,
          },
          {
            sku: `QASEC-${runId}-XL`,
            size: "XL",
            colorNameAr: "كحلي",
            colorNameEn: "Navy",
            colorHex: "#1B2A4A",
            stock: 15,
            priceMinor: null,
            costPriceMinor: 13000,
          },
          {
            sku: `QASEC-${runId}-SP`,
            size: "مقاس خاص",
            colorNameAr: "أسود",
            colorNameEn: "Black",
            colorHex: "#111111",
            stock: 15,
            priceMinor: 32000,
            costPriceMinor: 16000,
          },
        ],
      },
      packTiers: {
        create: [
          {
            minQuantity: 3,
            packPriceMinor: 70000,
            labelAr: "3 قطع بـ 700 ج.م",
            labelEn: "3 pcs — 700 EGP",
            isActive: true,
          },
        ],
      },
    },
    include: { variants: true },
  });
  cleanupProductId = qaProduct.id;

  const vL = qaProduct.variants.find((v) => v.size === "L")!;
  const vSP = qaProduct.variants.find((v) => v.size === "مقاس خاص")!;

  // Create isolated valid & expired coupons
  const validCouponCode = `QAV${runId}`.toUpperCase().slice(0, 14);
  const expiredCouponCode = `QAE${runId}`.toUpperCase().slice(0, 14);
  const [validCoupon, expiredCoupon] = await Promise.all([
    prisma.coupon.create({
      data: {
        code: validCouponCode,
        discountType: "FIXED",
        discountValue: 5000, // 50 EGP
        minOrderMinor: 20000,
        maxUses: 5,
        usedCount: 0,
        isActive: true,
      },
    }),
    prisma.coupon.create({
      data: {
        code: expiredCouponCode,
        discountType: "PERCENT",
        discountValue: 10,
        expiresAt: new Date(Date.now() - 86400 * 1000),
        isActive: true,
      },
    }),
  ]);
  cleanupCouponIds.push(validCoupon.id, expiredCoupon.id);

  // Register Customer A (attempting role: "ADMIN" privilege escalation) & Customer B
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

  // Admin login
  const adminIp = "10.87.0.1";
  cleanupIpPrefixes.push(adminIp);
  const adminLogin = await fetch(`${BASE}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": adminIp },
    body: JSON.stringify({ email: "admin@bigstore.eg", password: "Admin123!" }),
  });
  const adminCookie = extractCookie(adminLogin);
  if (adminLogin.status !== 200 || !adminCookie) {
    throw new Error(`Admin login failed: ${adminLogin.status}`);
  }

  let customerBOrderNumber = "";
  let customerBOrderRawText = "";
  let customerAOrderRawText = "";

  try {
    // 1. Admin RBAC (API + print routes)
    {
      const adminEndpoints = [
        "/api/admin/orders",
        "/api/admin/orders/live-status",
        "/api/admin/products",
        "/api/admin/customers",
        "/api/admin/cms",
        "/api/admin/profit",
      ];
      const unauthStatuses: number[] = [];
      const custStatuses: number[] = [];
      for (const ep of adminEndpoints) {
        const u = await fetch(`${BASE}${ep}`);
        const c = await fetch(`${BASE}${ep}`, { headers: { Cookie: regA.cookie } });
        unauthStatuses.push(u.status);
        custStatuses.push(c.status);
      }
      const slipsUnauth = await fetch(`${BASE}/admin/orders/slips`, { redirect: "manual" });
      const passed =
        unauthStatuses.every((s) => s === 401) &&
        custStatuses.every((s) => s === 403) &&
        slipsUnauth.status === 307;
      record(
        1,
        "Admin RBAC Protection",
        passed,
        `unauth=[${unauthStatuses.join(",")}], customer=[${custStatuses.join(",")}], slips=${slipsUnauth.status}`
      );
    }

    // 2. IDOR / Horizontal Isolation
    {
      const orderBRes = await fetch(`${BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: regB.cookie, "x-forwarded-for": "10.88.0.12" },
        body: JSON.stringify({
          recipientName: "Customer B",
          recipientPhone: "01055551111",
          governorateId: gov.id,
          areaCity: "الزقازيق",
          addressLine: "شارع خاص بالعميل ب 12",
          items: [{ productId: qaProduct.id, variantId: vL.id, quantity: 1 }],
        }),
      });
      customerBOrderRawText = await orderBRes.text();
      const orderBData = JSON.parse(customerBOrderRawText);
      customerBOrderNumber = orderBData.order?.orderNumber || "";
      if (customerBOrderNumber) cleanupOrderNumbers.push(customerBOrderNumber);

      const addrBRes = await fetch(`${BASE}/api/account/addresses`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: regB.cookie },
        body: JSON.stringify({
          label: "B Home",
          governorateId: gov.id,
          city: "الزقازيق",
          street: "عنوان سري للعميل ب 99",
        }),
      });
      const addrBId = (await addrBRes.json()).address?.id;

      const idorOrder = await fetch(`${BASE}/api/orders/${customerBOrderNumber}`, {
        headers: { Cookie: regA.cookie },
      });
      const idorAddrPatch = await fetch(`${BASE}/api/account/addresses/${addrBId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: regA.cookie },
        body: JSON.stringify({ street: "Hacked" }),
      });
      const idorAddrDel = await fetch(`${BASE}/api/account/addresses/${addrBId}`, {
        method: "DELETE",
        headers: { Cookie: regA.cookie },
      });
      const passed =
        orderBRes.status === 201 &&
        (idorOrder.status === 403 || idorOrder.status === 404) &&
        (idorAddrPatch.status === 403 || idorAddrPatch.status === 404) &&
        (idorAddrDel.status === 403 || idorAddrDel.status === 404);
      record(
        2,
        "IDOR Horizontal Isolation",
        passed,
        `A->B order=${idorOrder.status}, addrPatch=${idorAddrPatch.status}, addrDel=${idorAddrDel.status}`
      );
    }

    // 3. Strict Quantity Input Validation & Stock Over-Allocation Guard
    {
      const badQtys = [0, -1, 1.5, 999999];
      const statuses: number[] = [];
      for (const qty of badQtys) {
        const res = await fetch(`${BASE}/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: regA.cookie, "x-forwarded-for": "10.88.0.13" },
          body: JSON.stringify({
            recipientName: "Qty Tester",
            recipientPhone: "01044442222",
            governorateId: gov.id,
            areaCity: "الزقازيق",
            addressLine: "شارع التحقق 5",
            items: [{ productId: qaProduct.id, variantId: vL.id, quantity: qty }],
          }),
        });
        statuses.push(res.status);
      }
      // Over-allocation (current stock < 50)
      const overRes = await fetch(`${BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: regA.cookie, "x-forwarded-for": "10.88.0.13" },
        body: JSON.stringify({
          recipientName: "Over Stock",
          recipientPhone: "01044442222",
          governorateId: gov.id,
          areaCity: "الزقازيق",
          addressLine: "شارع المخزون 5",
          items: [{ productId: qaProduct.id, variantId: vL.id, quantity: 45 }],
        }),
      });
      const vAfter = await prisma.productVariant.findUnique({ where: { id: vL.id }, select: { stock: true } });
      const passed =
        statuses.every((s) => s === 400) &&
        overRes.status === 409 &&
        (vAfter?.stock ?? -1) >= 0;
      record(
        3,
        "Quantity Validation & Stock Guard",
        passed,
        `badQty=[${statuses.join(",")}], overStock=${overRes.status}, remainingStock=${vAfter?.stock}`
      );
    }

    // 4. Server-Side Pricing, Special Size Override, Mixed Pack Delta, Cost Snapshot & Status Integrity
    {
      const tamperRes = await fetch(`${BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: regA.cookie, "x-forwarded-for": "10.88.0.14" },
        body: JSON.stringify({
          recipientName: "Tamper Tester",
          recipientPhone: "01033334444",
          governorateId: gov.id,
          areaCity: "الزقازيق",
          addressLine: "شارع التسعير 9",
          // Malicious client-supplied overrides (must be ignored!)
          subtotalMinor: 100,
          discountMinor: 50000,
          shippingFeeMinor: 0,
          entryTotalMinor: 100,
          collectedTotalMinor: 999999,
          shipmentStatus: "DELIVERED",
          paymentMethod: "PAID_ONLINE",
          paymentRecordId: "forged-id",
          items: [
            { productId: qaProduct.id, variantId: vL.id, quantity: 2, unitPriceMinor: 100 },
            { productId: qaProduct.id, variantId: vSP.id, quantity: 1, unitPriceMinor: 100 },
          ],
        }),
      });
      customerAOrderRawText = await tamperRes.text();
      const tOrder = JSON.parse(customerAOrderRawText).order;
      if (tOrder?.orderNumber) cleanupOrderNumbers.push(tOrder.orderNumber);

      const dbItems = tOrder?.id
        ? await prisma.orderItem.findMany({ where: { orderId: tOrder.id } })
        : [];
      const lCost = dbItems.find((i) => i.size === "L")?.unitCostMinor;
      const spCost = dbItems.find((i) => i.size === "مقاس خاص")?.unitCostMinor;

      const passed =
        tamperRes.status === 201 &&
        tOrder.subtotalMinor === 77000 && // 70000 pack + 7000 special size delta
        tOrder.shippingFeeMinor === gov.shippingFeeMinor &&
        tOrder.discountMinor === 0 &&
        tOrder.entryTotalMinor === 77000 + gov.shippingFeeMinor &&
        tOrder.shipmentStatus === "PENDING" &&
        tOrder.paymentMethod === "COD" &&
        lCost === 12500 &&
        spCost === 16000;
      record(
        4,
        "Server Pricing, Pack Delta & Status",
        passed,
        `subtotal=${tOrder?.subtotalMinor}, ship=${tOrder?.shippingFeeMinor}, status=${tOrder?.shipmentStatus}, L.cost=${lCost}, SP.cost=${spCost}`
      );
    }

    // 5. Registration Whitelisting & Localized Arabic Validation
    {
      const badPhoneRes = await fetch(`${BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.88.0.15" },
        body: JSON.stringify({
          name: "Bad Phone",
          email: `badphone-${runId}@example.com`,
          phone: "email-in-phone@example.com",
          password: "Password123!",
        }),
      });
      cleanupIpPrefixes.push("10.88.0.15");
      const badPhoneJson = await badPhoneRes.json();
      const hasArabicErr = /[\u0600-\u06FF]/.test(badPhoneJson.error || "") && !(badPhoneJson.error || "").includes("Too big");
      const passed = regA.data.user?.role === "CUSTOMER" && badPhoneRes.status === 400 && hasArabicErr;
      record(
        5,
        "Register Whitelist & Arabic Errors",
        passed,
        `role=${regA.data.user?.role}, badPhone=${badPhoneRes.status} (${badPhoneJson.error})`
      );
    }

    // 6. Upload Magic-Byte Validation
    {
      const rejectedStatuses: number[] = [];
      for (const [name, content, mime] of [
        ["evil.svg", "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "image/svg+xml"],
        ["evil.html", "<html><script>alert(1)</script></html>", "text/html"],
        ["fake.png", "not-actually-a-png-file", "image/png"],
      ] as const) {
        const fd = new FormData();
        fd.append("file", new Blob([content], { type: mime }), name);
        const r = await fetch(`${BASE}/api/admin/upload`, {
          method: "POST",
          headers: { Cookie: adminCookie },
          body: fd,
        });
        rejectedStatuses.push(r.status);
      }
      const fdValid = new FormData();
      fdValid.append("file", new Blob([sampleWebp], { type: "image/webp" }), "qa-ok.webp");
      const rValid = await fetch(`${BASE}/api/admin/upload`, {
        method: "POST",
        headers: { Cookie: adminCookie },
        body: fdValid,
      });
      const validData = await rValid.json();
      if (validData.id) cleanupMediaIds.push(validData.id);
      const served = validData.id ? await fetch(`${BASE}/api/media/${validData.id}`) : null;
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
        `rejected=[${rejectedStatuses.join(",")}], valid=${rValid.status}, served=${served?.status} (${served?.headers.get("content-type")})`
      );
    }

    // 7. Security Headers & Session Cookie Flags
    {
      const homeRes = await fetch(`${BASE}/`);
      const nosniff = homeRes.headers.get("x-content-type-options") || "";
      const frame = homeRes.headers.get("x-frame-options") || "";
      const hsts = homeRes.headers.get("strict-transport-security") || "";
      const refPolicy = homeRes.headers.get("referrer-policy") || "";
      const csp = homeRes.headers.get("content-security-policy") || "";
      const hasHttpOnly = /httponly/i.test(regA.rawSetCookie);
      const hasSameSite = /samesite=lax/i.test(regA.rawSetCookie);
      const passed =
        nosniff === "nosniff" &&
        (frame === "SAMEORIGIN" || frame === "DENY") &&
        hsts.includes("max-age=") &&
        Boolean(refPolicy) &&
        csp.includes("default-src 'self'") &&
        hasHttpOnly &&
        hasSameSite;
      record(
        7,
        "Security Headers & Cookie Flags",
        passed,
        `nosniff=${nosniff}, hsts=${Boolean(hsts)}, ref=${refPolicy}, httpOnly=${hasHttpOnly}, sameSite=${hasSameSite}`
      );
    }

    // 8. Login Brute-Force Rate Limiting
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

    // 9. Sensitive Data Zero-Leak Audit
    {
      const [homeHtml, apiProds, custOrderGet, acctOrders] = await Promise.all([
        fetch(`${BASE}/`).then((r) => r.text()),
        fetch(`${BASE}/api/products`).then((r) => r.text()),
        fetch(`${BASE}/api/orders/${customerBOrderNumber}`, { headers: { Cookie: regB.cookie } }).then((r) => r.text()),
        fetch(`${BASE}/api/account/orders`, { headers: { Cookie: regA.cookie } }).then((r) => r.text()),
      ]);
      const publicBlob = homeHtml + apiProds;
      const orderBlob = customerAOrderRawText + customerBOrderRawText + custOrderGet + acctOrders;
      const publicForbidden = ["costPriceMinor", "unitCostMinor", "passwordHash", "01050602695", "botToken"];
      const orderForbidden = ["costPriceMinor", "unitCostMinor", "passwordHash", "adminNotes", "merchantCode", "pickupReceiptNumber", "paymentRecordId", "collectedTotalMinor"];
      const leakedPublic = publicForbidden.filter((k) => publicBlob.includes(k));
      const leakedOrder = orderForbidden.filter((k) => orderBlob.includes(k));
      const passed = leakedPublic.length === 0 && leakedOrder.length === 0;
      record(
        9,
        "Sensitive Data Zero-Leak Audit",
        passed,
        `publicLeaks=[${leakedPublic.join(",")}], orderLeaks=[${leakedOrder.join(",")}]`
      );
    }

    // 10. Order Tracking Verification
    {
      const wrongPhone = await fetch(`${BASE}/api/track-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.88.0.20" },
        body: JSON.stringify({ orderNumber: customerBOrderNumber, phone: "01000009999" }),
      });
      const goodPhone = await fetch(`${BASE}/api/track-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.88.0.20" },
        body: JSON.stringify({ orderNumber: customerBOrderNumber, phone: "01055551111" }),
      });
      cleanupIpPrefixes.push("10.88.0.20");
      const goodText = await goodPhone.text();
      const noLeak =
        !goodText.includes("adminNotes") &&
        !goodText.includes("unitCostMinor") &&
        !goodText.includes("01055551111");
      const passed = wrongPhone.status === 404 && goodPhone.status === 200 && noLeak;
      record(
        10,
        "Order Tracking Verification",
        passed,
        `wrongPhone=${wrongPhone.status}, goodPhone=${goodPhone.status}, noPiiOrCostLeak=${noLeak}`
      );
    }

    // 11. Coupon Validation & Single-Use Enforcement
    {
      const validRes = await fetch(`${BASE}/api/coupons/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.88.0.21" },
        body: JSON.stringify({ code: validCouponCode, subtotalMinor: 30000 }),
      });
      const expiredRes = await fetch(`${BASE}/api/coupons/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.88.0.21" },
        body: JSON.stringify({ code: expiredCouponCode, subtotalMinor: 30000 }),
      });
      const missingRes = await fetch(`${BASE}/api/coupons/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.88.0.21" },
        body: JSON.stringify({ code: "NO-SUCH-CODE", subtotalMinor: 30000 }),
      });
      cleanupIpPrefixes.push("10.88.0.21");

      const firstUse = await fetch(`${BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: regB.cookie, "x-forwarded-for": "10.88.0.22" },
        body: JSON.stringify({
          recipientName: "Coupon Tester",
          recipientPhone: "01055551111",
          governorateId: gov.id,
          areaCity: "الزقازيق",
          addressLine: "شارع الكوبون 1",
          couponCode: validCouponCode,
          items: [{ productId: qaProduct.id, variantId: vL.id, quantity: 1 }],
        }),
      });
      const firstJson = await firstUse.json();
      if (firstJson.order?.orderNumber) cleanupOrderNumbers.push(firstJson.order.orderNumber);

      const secondUse = await fetch(`${BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: regB.cookie, "x-forwarded-for": "10.88.0.22" },
        body: JSON.stringify({
          recipientName: "Coupon Tester",
          recipientPhone: "01055551111",
          governorateId: gov.id,
          areaCity: "الزقازيق",
          addressLine: "شارع الكوبون 2",
          couponCode: validCouponCode,
          items: [{ productId: qaProduct.id, variantId: vL.id, quantity: 1 }],
        }),
      });
      cleanupIpPrefixes.push("10.88.0.22");
      const passed =
        validRes.status === 200 &&
        expiredRes.status === 400 &&
        missingRes.status === 400 &&
        firstUse.status === 201 &&
        firstJson.order?.discountMinor === 5000 &&
        secondUse.status === 400;
      record(
        11,
        "Coupon Validation & Single-Use",
        passed,
        `valid=${validRes.status}, expired=${expiredRes.status}, missing=${missingRes.status}, use1=${firstUse.status}(disc=${firstJson.order?.discountMinor}), use2=${secondUse.status}`
      );
    }

    // 12. Admin Duplicate Variant Guard
    {
      const dupRes = await fetch(`${BASE}/api/admin/products/${qaProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          variants: [
            { sku: `D1-${runId}`, size: "L", colorNameAr: "أسود", stock: 5 },
            { sku: `D2-${runId}`, size: "L", colorNameAr: "أسود", stock: 5 },
          ],
        }),
      });
      record(12, "Admin Duplicate Variant Guard", dupRes.status === 400, `duplicate (L, أسود) -> ${dupRes.status}`);
    }
  } finally {
    if (cleanupOrderNumbers.length > 0) {
      await prisma.order.deleteMany({ where: { orderNumber: { in: cleanupOrderNumbers } } });
    }
    if (cleanupCouponIds.length > 0) {
      await prisma.coupon.deleteMany({ where: { id: { in: cleanupCouponIds } } });
    }
    if (cleanupMediaIds.length > 0) {
      await prisma.mediaAsset.deleteMany({ where: { id: { in: cleanupMediaIds } } });
    }
    if (cleanupEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: cleanupEmails } } });
    }
    if (cleanupProductId) {
      await prisma.product.deleteMany({ where: { id: cleanupProductId } });
    }
    const rlOrFilters = cleanupIpPrefixes.flatMap((ip) => [
      { key: { startsWith: `register:${ip}` } },
      { key: { startsWith: `login-fail:${ip}` } },
      { key: { startsWith: `login-ip:${ip}` } },
      { key: { startsWith: `admin-login-fail:${ip}` } },
      { key: { startsWith: `admin-login-ip:${ip}` } },
      { key: { startsWith: `order:` } },
      { key: { startsWith: `track-order:${ip}` } },
      { key: { startsWith: `coupon-validate:${ip}` } },
      { key: { startsWith: `review:` } },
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
