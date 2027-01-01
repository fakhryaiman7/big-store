# Stage 3 — Complete Isolated Admin Dashboard & Total CMS Control

> **Prerequisite**: Stage 2 complete.
> **Core User Requirement**: *"أهم حاجة بعد الموقع الداش بورد — عايز تفاصيل كل عميل، تفاصيل كل منتج، رفع صور المنتج، الوصف، السعر قبل وبعد، كود خصم لو في، أنا بتحكم في أي حاجة صغيرة وكبيرة، صورة، كلام، كل كل حاجة."*

---

## 1. Dedicated Isolated Admin Shell (`src/app/admin/layout.tsx`)

- **ZERO Storefront Header/Footer**: Completely separate from the public layout using Next.js Route Groups (`(storefront)` vs `admin`).
- **Strict RBAC Guard**: Server-side check in `src/app/admin/layout.tsx` AND every `/api/admin/**` route handler verifying `session.user.role === 'ADMIN'`. Non-admins redirect to `/admin/login` (UI) or get `403 Forbidden` (API).
- **RTL Sidebar Navigation** (clean dark slate `#111827` or crisp white-with-border Shopify/Linear aesthetic, collapsible drawer on mobile):
  1. `نظرة عامة` (`/admin` — Overview & Analytics)
  2. `الطلبات والشحنات` (`/admin/orders` — Orders, Waybills & Shipment Statuses)
  3. `سجلات السداد والفواتير` (`/admin/settlements` — Built in Stage 4)
  4. `المنتجات والمخزون` (`/admin/products` — Full Catalog & Multi-Image Upload)
  5. `الأقسام` (`/admin/categories` — Categories & "قريباً" Coming Soon Toggles)
  6. `العملاء` (`/admin/customers` — Full Customer CRM)
  7. `أكواد الخصم` (`/admin/coupons` — Promo Codes CRUD)
  8. `أسعار الشحن والمحافظات` (`/admin/shipping` — 27-Governorate Shipping Matrix)
  9. `التحكم الكامل في الموقع (CMS)` (`/admin/cms` — Edit EVERY Text, Image, Banner, Logo & Setting)
- **Clean Top Bar** (zero overlapping/clipping): Current page breadcrumb, global search, `"عرض المتجر ↗"` (new tab), Admin profile badge, Logout.

---

## 2. Admin Modules Specification

### A. Overview (`/admin`)
- 5 crisp KPI cards: إجمالي المبيعات (ج.م), إجمالي الطلبات (+ الطلبات الجديدة), طلبات قيد الشحن, تنبيهات نفاذ المخزون (≤ 5), إجمالي العملاء المسجلين.
- 7-day Revenue & Orders chart (clean responsive SVG/Recharts).
- Actionable Low-Stock list (product thumbnail + variant SKU + inline `+10` / custom restock input).
- Latest 5 orders with 1-click open.

### B. Products & Inventory (`/admin/products`, `/admin/products/new`, `/admin/products/[id]`)
- **Products Table**: Product Thumbnail (48×48), Arabic & English Title, Category badge, Selling Price + Struck-through Before Price + auto `%` discount badge, Total Stock (color-coded), Active/Hidden toggle switch, Edit & Delete buttons, Search + Category + Stock filters.
- **Full Dedicated Product Editor Page** (NEVER a cramped tiny modal):
  - **Clear Arabic/English `<label>` above EVERY field**.
  - **Multi-Image Uploader**: Drag-and-drop or file picker uploading to `/api/admin/upload` (stored in `MediaAsset` / Blob) + optional URL paste, live thumbnail grid, "تعيين كصورة رئيسية" (Set Primary), reorder arrows, and Delete.
  - **Bilingual Copy**: الاسم بالعربي، الاسم بالإنجليزي، الرابط (auto-slug)، القسم، الوصف الكامل بالعربي والإنجليزي، تفاصيل الخامة والعناية.
  - **Pricing & Discounts**: السعر الحالي (`ج.م`), السعر قبل الخصم (`ج.م` — optional, shows live `"خصم X%"` badge preview), Featured toggle, On-Offer toggle, Active/Hidden toggle.
  - **Wholesale Multi-Pack Tiers Builder**: Add/remove pack deals (e.g., `3 قطع بـ 700 ج.م`, `4 قطع بـ 900 ج.م`).
  - **Variants Matrix**: Add/edit/remove rows of Size (`S..5XL`, `ONE_SIZE`), Color Name (AR/EN) + Color Picker Hex, SKU, and exact Stock quantity.

### C. Categories Manager (`/admin/categories`)
- Create/Edit/Delete/Reorder categories.
- Upload category cover image.
- **1-Click Toggles**:
  - `ظاهر في المتجر` (`isVisible`)
  - `وضع قريباً (Coming Soon)` (`isComingSoon`) — lets the owner keep **مستحضرات التجميل** as `"قريباً"` now and launch it live with 1 click later!

### D. Orders & Shipments Manager (`/admin/orders`)
- Search by Order #, Waybill # (`رقم البوليصة`), Customer Name, or Phone.
- Filter by Shipment Status (`جديد`, `مؤكد`, `تم الشحن`, `تم التسليم`, `مرتجع جزئي`, `مرتجع`, `تم التسليم المرتجع للراسل`, `ملغي`), Governorate, and Date Range.
- **Export CSV** button.
- **Slide-Over Order & Shipment Detail Drawer**:
  - Full customer info + 1-click **WhatsApp Confirmation Button** (pre-filled Arabic message with order summary).
  - Full line items with product thumbnails, size, color, qty, and unit price.
  - **Editable Shipment Logistics Fields** (used directly in Stage 4 Settlement Invoices!):
    - `رقم البوليصة` (`waybillNumber`)
    - `كود التاجر` (`merchantCode`)
    - `رقم سند بيك اب` (`pickupReceiptNumber`)
    - `شحن على` (`على المستلم` / `على الراسل`)
    - `حالة الشحنة` (Status dropdown)
    - `إجمالي الشحنة عند الإدخال` (`entryTotalMinor`)
    - `الإجمالي المحصّل` (`collectedTotalMinor` — auto-sets to `0` on full cancel/return, or custom amount on partial return / refused-paid-shipping)
    - `قيمة الشحن` (`shippingFeeMinor`)
    - `ملاحظات الشحنة` (`adminNotes` — printed directly in the invoice's `ملاحظات` column)
  - Print Order Packing Slip button.

### E. Customers CRM (`/admin/customers`)
- Searchable table of all registered customers: Name, Email, Phone (with WhatsApp icon), Governorate, Total Orders, Delivered vs. Returned count, Total Spent (EGP), Join Date.
- Clicking any customer opens a **Customer Detail Drawer** showing saved addresses, full order history, and return-rate indicator.

### F. Promo Codes Manager (`/admin/coupons`)
- Create/Edit/Delete/Toggle promo codes with: Code, Type (`نسبة مئوية %` or `مبلغ ثابت ج.م`), Value, Minimum Order (EGP), Max Uses, Expiry Date, Live Usage Counter (`usedCount / maxUses`).

### G. 27-Governorate Shipping Matrix (`/admin/shipping`)
- Clean editable table of all Egyptian governorates (including separate rows for `القاهرة`, `الجيزة`, and `أطراف القاهرة والجيزة` as seen in the client's real invoices).
- Inline quick-edit for `سعر الشحن (ج.م)`, `مدة التوصيل`, and `مفعل/معطل` toggle + **Add Custom Area/Zone** button + **Bulk Save** so the owner can paste/update all governorate prices in 2 minutes once finalized.

### H. Total Site CMS Control (`/admin/cms`) — Control EVERY Image & Word
Organize into clean tabbed panels, every field with clear Arabic labels, image uploader with live preview, and instant `"حفظ التغييرات"` (revalidating storefront cache via `revalidatePath('/')`):
1. **الهوية واللوجو (Brand & Logo)**: Store Name (AR/EN), Tagline/Bio, Upload Store Logo (used in Header, Footer & PDF Invoices), Favicon, Accent Color picker.
2. **الشريط العلوي (Announcement Bar)**: Show/Hide toggle, Arabic Text, English Text, Background & Text Color.
3. **الهيرو الرئيسي (Hero Section)**: Eyebrow, Main Headline Line 1, Highlighted Headline Line 2, Subtitle, Primary CTA Text & Link, Secondary CTA Text & Link, Floating Promo Badge Text, Upload Hero Image, 3 Trust Strip Items (Icon + Title + Subtitle).
4. **البانر الإعلاني الأوسط (Mid-Page Promo Banner)**: Show/Hide toggle, Eyebrow, Headline, Description, CTA Text & Link, Upload Banner Product Image, Stat 1 (`+10K` / `عميل سعيد`), Stat 2 (`4.8` / `متوسط التقييم`).
5. **التواصل والسوشيال والسياسات (Contact, Social & Policies)**: WhatsApp Number, Phone Number, Facebook Page URL, Instagram URL, Shipping Policy text, Exchange/Return Policy text, Footer copyright text.
6. **إعدادات الفواتير والسداد (Invoice Settings)**: Default Client/Store Name on Settlement Invoices (e.g. `هاني عشم الله ( BIG STORE )`), Default Payment Method Label (e.g. `إنستا باي / فودافون كاش`), Invoice Logo Upload, Default `سداد من` / `سداد إلى` labels.

---

## 3. Stage 3 Verification Gate

Verify `npx tsc --noEmit` and confirm via Playwright MCP that editing the Hero Headline in `/admin/cms` immediately updates `/` on reload, and uploading a product image in `/admin/products` renders cleanly in both `/admin/products` and `/shop`.
