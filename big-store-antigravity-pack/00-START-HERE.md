# BIG STORE (بيج ستور) — Master Antigravity Build Pack

Welcome, Antigravity. This folder contains a **5-stage production blueprint** + **2 reference specs** to build the complete **BIG STORE (بيج ستور)** Egyptian e-commerce platform and enterprise-grade Admin Dashboard.

---

## Mandatory Tooling: Installed Skills & MCP Servers

Before writing a single line of code, activate and use the workspace's installed tooling throughout all 5 stages:

1. **Installed Agent Skills (Follow Strictly)**:
   - `vercel-react-best-practices` — Next.js App Router, Server Components, caching, clean data mutations, zero waterfalls.
   - `web-design-guidelines` — Visual hierarchy, accessibility, RTL alignment, responsive polish, zero clipped headers or broken layouts.
   - `deploy-to-vercel` — Production build checks, environment variables, and live Vercel deployment.

2. **Connected MCP Servers (Use Proactively)**:
   - **Context7 MCP**: Query up-to-date official documentation for Next.js (15/16 App Router), Prisma (6/7), Tailwind CSS, and `@react-pdf/renderer` or Playwright PDF before writing boilerplate so zero deprecated APIs are used.
   - **Database MCP (Supabase / Neon)** or Docker `postgres:17`: Provision and migrate the PostgreSQL database cleanly.
   - **Playwright MCP**: Run real headless browser E2E verification across storefront, checkout, customer account, admin CMS edits, product uploads, settlement records, and printable/PDF invoice rendering.
   - **Vercel MCP**: Deploy the verified build and verify live routes.
   - **GitHub MCP** (if repo connected): Commit each completed stage cleanly.

---

## Execution Order (Run Strictly Stage by Stage)

Read `specs/DESIGN-AND-CATALOG-SPEC.md` and `specs/PAYMENT-RECORDS-AND-INVOICE-SPEC.md` first, then execute in exact order:

1. **`01-STAGE-1-ARCHITECTURE-AND-DB.md`** — Planning Gate, Next.js + Prisma + PostgreSQL setup, full schema, seed data, auth/RBAC foundation.
2. **`02-STAGE-2-STOREFRONT-UI.md`** — Glowora-inspired warm editorial bilingual storefront (`ar-EG` RTL default + `en` LTR toggle), 100% CMS-driven, multi-pack pricing, Cosmetics "قريباً" toggle, customer account & checkout with 27-governorate shipping.
3. **`03-STAGE-3-ADMIN-CORE-AND-CMS.md`** — Isolated RTL Admin Shell, Total Site CMS (control every text, image, banner, logo, toggle), Product CRUD with multi-image upload & variants, Orders & Shipments Manager, Customers CRM, Promo Codes, 27-Governorate Shipping Manager.
4. **`04-STAGE-4-SETTLEMENTS-AND-PDF.md`** — Exact 8-column `سجلات السداد` module (with transfer receipt upload & preview) + exact 13-column printable & downloadable PDF `فاتورة سداد عميل` matching the reference invoice layout pixel-for-pixel.
5. **`05-STAGE-5-QA-SECURITY-DEPLOY.md`** — Security hardening, Playwright MCP full E2E verification, TypeScript & production build check, and Vercel MCP deployment.

---

## Hard Guardrails (Zero Exceptions)

- **Image Generation Quota Cap**: Generate at most **12 unique WebP seed images** total for the initial catalog/hero so you never hit HTTP 429 quota limits. Admin must support uploading unlimited real product & CMS images.
- **No Storefront Chrome in `/admin`**: `/admin/*` MUST have its own isolated layout (`src/app/admin/layout.tsx`) with an RTL sidebar and top bar — NEVER render the public storefront header, cart, or footer inside `/admin`.
- **Server-Side Money Integrity**: Store all monetary amounts in integer minor units (piasters, `Int` `*Minor`, where `100 = 1.00 EGP`) and compute all order totals, multi-pack discounts, coupon discounts, shipping fees, and settlement net totals strictly on the server.
- **Zero Fake Placeholders in Admin**: Every form input MUST have a clear Arabic/English `<label>`. Every product row MUST display a thumbnail. Every action button MUST persist to PostgreSQL.
