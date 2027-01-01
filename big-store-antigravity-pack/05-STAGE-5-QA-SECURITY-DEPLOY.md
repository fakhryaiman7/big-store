# Stage 5 — Security Hardening, Playwright MCP E2E Audit & Vercel Deployment

> **Prerequisite**: Stages 1–4 complete.
> **Skills**: Follow `vercel-react-best-practices`, `web-design-guidelines`, and `deploy-to-vercel`.
> **MCPs**: Use **Playwright MCP** and **Vercel MCP** (plus **GitHub MCP** if configured).

---

## 1. Security & Integrity Checklist (Verify Every Item)

1. **Authentication & RBAC**:
   - Unauthenticated `POST /api/orders` returns `401 Unauthorized`.
   - Logged-in `CUSTOMER` accessing `/admin` redirects away; calling `/api/admin/**` returns `403 Forbidden`.
   - `GET /api/orders/[id]` and `/api/account/orders` enforce `userId: session.userId` (zero IDOR).
2. **Server-Side Pricing & Atomic Stock**:
   - Tampering with `priceMinor`, `shippingFeeMinor`, or `discountMinor` in `POST /api/orders` body is completely ignored — server recomputes all values from PostgreSQL.
   - Multi-pack tiers (e.g. 3 pcs = 700, 4 pcs = 900) are calculated server-side.
   - Variant stock decrements inside `prisma.$transaction` with `stock >= quantity` guard.
3. **Upload & Input Validation**:
   - `/api/admin/upload` requires `ADMIN` session, enforces image MIME types (`image/jpeg`, `image/png`, `image/webp`) and max 5MB size.
   - Zod validation on all API request bodies.
   - Rate limiting active on `/api/auth/login`, `/api/auth/register`, and `/api/orders`.
4. **Zero Storefront Leak**:
   - Confirm no public link to `/admin` exists in the storefront header or footer.
   - Confirm `/admin/*` never renders storefront navbar/cart/footer.

---

## 2. Full Playwright MCP End-to-End Verification

Run automated Playwright verification covering:
1. **Storefront & Cosmetics Toggle**:
   - Load `/` in Arabic RTL (1440px desktop + 390px mobile) — verify zero broken images, zero horizontal overflow, Glowora warm aesthetic intact, and `مستحضرات التجميل` displays `"قريباً"`.
   - Toggle language to `EN` — verify `dir="ltr"` switches cleanly.
2. **Multi-Pack & Authenticated Checkout**:
   - Open Monaliza men's warmer → select 3-piece pack (700 EGP) → Add to Cart → click Checkout while logged out → verify redirect to `/login?next=/checkout`.
   - Log in as `customer@bigstore.eg` → verify cart preserved → select Governorate (`الشرقية` = 50 EGP) → apply coupon `BIG10` → complete order → verify order appears in `/account`.
3. **Admin Total CMS & Product Upload**:
   - Log in to `/admin/login` as `admin@bigstore.eg`.
   - Edit Hero Headline in `/admin/cms` → reload `/` and confirm the new headline appears live.
   - Create a product in `/admin/products/new` with an uploaded image, before/after prices, and 2 size variants → confirm thumbnail & product appear on `/shop`.
   - Update a governorate shipping fee in `/admin/shipping` → confirm `/checkout` reflects the new fee.
4. **Settlement Records & 13-Column Invoice**:
   - Open `/admin/settlements` → verify 8-column table + upload a receipt image in `صورة التحويل`.
   - Click `طباعة فاتورة` on `#4494` → verify all 13 columns, summary total (`8,365.00`), payment method, and signature lines fit cleanly on A4 with zero horizontal clipping.

---

## 3. Production Build & Vercel MCP Deployment

1. Run `npx tsc --noEmit` and `npm run build` — fix every error or warning until both exit with code `0`.
2. Deploy to Vercel via **Vercel MCP** (ensuring `DATABASE_URL`, `SESSION_SECRET`, and any storage env vars are configured in Vercel project settings and migrations + seed are applied to the hosted Postgres DB).
3. Smoke-test the live deployed Vercel URL on both `/` and `/admin` via Playwright MCP.
4. Output a concise final handoff summary containing:
   - Live Storefront URL
   - Live Admin URL (`/admin`)
   - Seeded Admin & Demo Customer credentials
   - Confirmation of all passed checks.
