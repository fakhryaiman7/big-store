# Stage 2 — Glowora-Inspired Storefront UI, Customer Auth & Checkout

> **Prerequisite**: Stage 1 complete and seeded.
> **Skills**: Follow `vercel-react-best-practices` and `web-design-guidelines`.
> **Design Spec**: Follow `specs/DESIGN-AND-CATALOG-SPEC.md` for exact colors, typography, and layout rhythm.

---

## 1. Visual Aesthetic & Bilingual RTL/LTR Architecture

- **Default Language**: Egyptian Arabic (`ar-EG`, `dir="rtl"`), with an instant header toggle to English (`en`, `dir="ltr"`).
- **Typography**: Load `Cairo` (weights 400, 600, 700, 800) for Arabic + `Playfair Display` (editorial headings) & `Plus Jakarta Sans` (body) for English via `next/font/google`.
- **Palette (Warm Editorial — Glowora-Inspired)**:
  - Page canvas: `#FFFFFF` & soft warm surface `#FAF6F4`.
  - Hero & Promo Banner tint: soft blush-rose gradient `linear-gradient(135deg, #FDF4F1 0%, #F7E4DF 100%)`.
  - Primary Ink: `#1C1917` (deep charcoal-espresso).
  - Accent Hue: `#B86B77` (warm rose-terracotta) for highlighted headline words, active states, and badges.
  - Primary CTA Button: Solid `#18181B` pill (`rounded-full`) with smooth hover lift & directional arrow icon.
- **100% CMS-Driven Rendering**: Every text string, image, banner, stat, announcement bar message, WhatsApp link, and category visibility flag on the storefront MUST read dynamically from `SiteSetting` and `Category` in PostgreSQL (never hardcoded strings that the Admin cannot edit!).

---

## 2. Storefront Pages & Sections

### A. Global Storefront Shell (Public Routes Only — NEVER applied to `/admin`)
- **Announcement Bar** (CMS-editable, toggleable on/off): e.g. `"بسعر الجملة من أول قطعة · معاينة قبل الاستلام · شحن لجميع محافظات مصر"`.
- **Clean Sticky Header**:
  - Store Logo / Brand Name (`BIG STORE | بيج ستور` — editable from CMS).
  - Nav Links: `الرئيسية`, `المتجر`, `الأقسام`, `العروض`, `تواصل معنا`.
  - Action Icons: Search modal trigger, Customer Account icon (`/account` or `/login`), Language toggle (`EN / عربي`), Cart Drawer button with live item count badge.
  - **Do NOT put an "Admin / لوحة التحكم" link in the public header or footer.**

### B. Homepage (`/`) — Exact Glowora Section Rhythm
1. **Asymmetric Full-Width Editorial Hero**:
   - Soft blush-ivory background, eyebrow tag (`تشكيلة الشتاء الجديدة · سعر الجملة`), large display headline with 2nd line highlighted in `#B86B77`, concise description, primary black pill CTA (`تسوق الآن ←`) + secondary button (`تصفح العروض`), circular floating promo badge (`سعر الجملة / من أول قطعة`), 3-icon trust strip underneath (`خامات قطن وفرو أصلية`, `معاينة قبل الدفع`, `شحن لكل المحافظات`), and crisp hero product visual on the opposite side.
2. **Shop By Categories (`تسوق حسب القسم`)**:
   - Centered heading + clean rounded cards (`rounded-2xl`) with soft tinted image backdrop, category title, and live product count.
   - **Cosmetics "Coming Soon" Behavior**: When `category.isComingSoon === true`, render the card with a refined `"قريباً"` / `"Coming Soon"` pill badge and a subtle preview state (clicking shows a clean Coming Soon notice / WhatsApp notify button instead of an empty grid). When the Admin turns off `isComingSoon`, it immediately becomes a live shoppable category!
3. **Mid-Page Promo Banner**:
   - Wide rounded soft-blush card matching the Glowora banner: eyebrow, bold 2-tone headline (`دفا وراحة الشتاء / بسعر الجملة`), offer copy (e.g., Monaliza 3-piece & 4-piece bundle offer), black pill CTA, center product visual, and 2 editable social-proof stats (`+10K عميل سعيد`, `4.8 متوسط التقييم`).
4. **Our Bestsellers (`الأكثر مبيعاً`) & Offers Grid**:
   - 4-column responsive product cards (`rounded-2xl`), soft tinted image container, top-corner discount badge (`وفر 18%`) & wishlist icon, product title, star rating, bold current price (`370 ج.م`) + struck-through before price (`450 ج.م`), and 1-click Quick-Add button (opens quick size/color selector if variants exist).
5. **Clean Footer**:
   - Store bio (`كل ماهو جديد في مجال الملابس ومستحضرات التجميل والعطور والمنظفات بسعر الجملة من أول قطعة`), quick links, shipping & exchange policies, and direct WhatsApp + Facebook Page buttons (all CMS-editable).

### C. Shop & Category Catalog (`/shop`, `/offers`)
- Filter by Category, Size, Color, Price Range, and "عروض وخصومات فقط".
- Sort by: Best-selling, Lowest Price, Highest Price, Highest Discount, Newest.
- Live search modal from header.

### D. Product Detail Page (`/product/[slug]`)
- Multi-image gallery with thumbnail switcher and zoom preview.
- Clear Before & After price (`370 ج.م` with `450 ج.م` struck through + savings badge).
- **Wholesale Multi-Pack Tier Selector** (when `packTiers` exist, e.g., Monaliza warmer):
  - Clean radio cards: `قطعة واحدة — 250 ج.م` · `3 قطع — 700 ج.م (وفر 50 ج.م)` · `4 قطع — 900 ج.م (وفر 100 ج.م)`.
  - Selecting a pack automatically sets the quantity and applies the exact server-verified pack price!
- Size selector (with live out-of-stock indicators) + Color swatches + Quantity stepper + "أضف للسلة" + "اطلب الآن" + Direct WhatsApp inquiry button.

### E. Mandatory Customer Auth & Account Portal (`/login`, `/register`, `/account`)
- **Frictionless Browsing, Authenticated Checkout**:
  - Guests can browse and add items to cart freely (persisted in `localStorage`).
  - Clicking "إتمام الطلب" (`/checkout`) while logged out redirects to `/login?next=/checkout` (with 1-click tab switch to `/register`: Full Name, Email, Egyptian Phone, Password).
  - On login/register, automatically merge guest cart and redirect to `/checkout`.
- **Customer Account Page (`/account`)**:
  - **طلباتي (My Orders)**: Full order history with Order #, Waybill #, items, total, and live shipment status badge synced with Admin.
  - **عناويني (Saved Addresses)**: Add/edit/delete addresses with Governorate dropdown and "Set as Default".
  - **حسابي (Profile)**: Update Name, Phone, and Password.

### F. Checkout (`/checkout` — Protected Route)
- Pre-fills Customer Name, Phone, and Default Address.
- **Live 27-Governorate Shipping Selector**: Choosing any governorate dynamically fetches its `shippingFeeMinor` and `estimatedDaysAr` from PostgreSQL and updates the order summary immediately.
- **Promo Code Input**: Validates against `/api/coupons/validate` on the server and displays exact discount.
- **Payment**: Cash on Delivery (`الدفع عند الاستلام مع حق المعاينة`).
- **Atomic Order Creation (`POST /api/orders`)**:
  - Requires active authenticated session (`401` if guest).
  - Recomputes every price, multi-pack tier, coupon discount, and governorate shipping fee strictly on the server inside `prisma.$transaction`.
  - Atomically decrements variant stock (fails cleanly with `409` if out of stock) and generates sequential `orderNumber` + initial `waybillNumber`.
  - Redirects to `/order-confirmation/[orderNumber]` with order summary and WhatsApp confirmation button.

---

## 3. Stage 2 Verification Gate

Verify `npx tsc --noEmit` and visually inspect `/`, `/shop`, `/product/[slug]`, `/login`, `/checkout`, and `/account` on both Desktop (1440px) and Mobile (390px) via Playwright MCP before moving to Stage 3.
