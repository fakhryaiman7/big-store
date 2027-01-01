# Stage 4 — Payment Records («سجلات السداد») & Exact 13-Column Printable/PDF Invoice («فاتورة سداد عميل»)

> **Prerequisite**: Stage 3 complete.
> **Reference Spec**: Follow `specs/PAYMENT-RECORDS-AND-INVOICE-SPEC.md` down to every single column header, badge color, alignment, and summary field.
> **MCP Requirement**: Use **Context7 MCP** if using a PDF library, or build a dedicated high-precision A4 print/PDF route (`/admin/settlements/[id]/print`) + server-side PDF download endpoint (`/api/admin/settlements/[id]/pdf`) so Arabic RTL text shaping and ligatures are 100% crisp with zero broken characters!

---

## 1. Payment Records Page (`/admin/settlements` — «سجلات السداد»)

Match the reference screen (`sharqiaexpress.com/clientspaymentrecords`) cleanly inside the Admin Dashboard:

- **Header Bar**: Title `سجلات السداد` on the right + primary button `+ إنشاء سجل سداد جديد` (`Create New Settlement`).
- **Search & Filter Bar**: Full-width search input (`ابحث هنا ...` — searches by `كود`, `التاريخ`, `ملاحظات`, or linked waybill #) + Date range filter.
- **Exact 8-Column RTL Table** (Dark header bar `#1F2937` / `#222222` with bold white text, alternating subtle light rows, clean borders):
  1. `كود` — Settlement code (e.g., `4494`, `4422`, auto-incrementing or custom).
  2. `التاريخ` — Formatted `DD/MM/YYYY` (e.g., `30/12/2026`).
  3. `سداد من` — Soft mint/teal pill badge (`#D1FAE5` bg, `#065F46` text): `من الشركة`.
  4. `سداد إلى` — Soft mint/teal pill badge (`#D1FAE5` bg, `#065F46` text): `للعميل`.
  5. `قيمة السداد` — Soft sky-blue pill badge (`#DBEAFE` bg, `#1D4ED8` bold tabular-nums): e.g., `8,365.00`.
  6. `ملاحظات` — e.g., `تم - 18` (auto-formatted with count of included shipments, editable).
  7. `صورة التحويل` — If uploaded: clickable thumbnail opening a full-size receipt lightbox modal + Replace button. If empty: quick `"رفع إيصال"` upload button right in the row!
  8. `طباعة فاتورة` — Soft teal-grey button with printer icon (`🖨️ طباعة فاتورة`) + subtle dropdown/secondary icon for `"تحميل PDF"` and `"تعديل"`.

---

## 2. Create / Edit Settlement Workflow (`+ إنشاء سجل سداد جديد`)

Make creating real settlement batches effortless:
- **Step 1 — Pick Shipments**: Displays all unsettled orders (filterable by date range & status: `تم التسليم`, `مرتجع`, `مرتجع جزئي`, `تم التسليم المرتجع للراسل`) with checkboxes + `"تحديد الكل"`. Also allows adding a manual shipment row if needed.
- **Step 2 — Live Settlement Calculation**:
  - Automatically computes `إجمالي قيمة السداد` across selected orders using the exact net formula from `specs/PAYMENT-RECORDS-AND-INVOICE-SPEC.md` (and displays a transparent breakdown: `إجمالي المحصّل` − `إجمالي الشحن` = `صافي السداد`, with an optional manual adjustment/override note if needed).
- **Step 3 — Settlement Details**:
  - `كود السداد` (auto-next integer, editable), `تاريخ الفاتورة`, `سداد من` (default `من الشركة`), `سداد إلى` (default `للعميل`), `طريقة السداد` (e.g. `إنستا باي — هاني عشم الله`), `ملاحظات` (auto-defaults to `تم - {count}`), and **Upload `صورة التحويل`** (InstaPay / Vodafone Cash / Bank transfer screenshot).
- Saving creates the `PaymentRecord` and links all selected `Order` records to `paymentRecordId` inside a `prisma.$transaction`.

---

## 3. Exact 13-Column Printable & PDF Invoice (`/admin/settlements/[id]/print`)

Clicking **`طباعة فاتورة`** opens a dedicated, clean white A4 RTL document page (NO admin sidebar or buttons printed — wrap action toolbar in `print:hidden` with two buttons: **`🖨️ طباعة الفاتورة`** and **`⬇️ تحميل PDF`**):

### Exact Layout (Match Reference PDF `#4494`):
1. **Top Header Row**:
   - **Left side**: Store Logo (from CMS `SiteSetting`, fallback to crisp `BIG STORE` emblem).
   - **Center**: Bold title `فاتورة سداد عميل` and directly underneath `( # {record.code} )`.
2. **Metadata Banner Strip** (light grey `#F3F4F6` rounded bar):
   - **Right side**: `فاتورة سداد للسيد / {record.clientDisplayName}` (e.g. `هاني عشم الله ( BIG STORE )`).
   - **Left side**: `تاريخ الفاتورة : {DD/MM/YYYY}`.
3. **Exact 13-Column RTL Table** (Right to Left, thin crisp `#E5E7EB` grid borders, repeating `thead` on every printed page via `thead { display: table-header-group; }`, `tr { break-inside: avoid; }`):
   1. `م` (1, 2, 3...)
   2. `التاريخ` (`DD/MM/YYYY`)
   3. `كود التاجر`
   4. `رقم البوليصة`
   5. `المستلم` (Name on line 1, phone number(s) on line 2)
   6. `العنوان` (Area + Governorate)
   7. `شحن على` (`على المستلم` or `على الراسل`)
   8. `حالة الشحنة` (`تم التسليم` / `مرتجع` / `مرتجع جزئي` / `تم التسليم المرتجع للراسل`)
   9. `إجمالي الشحنة عند الإدخال` (2 decimals, e.g., `975.00`)
   10. `الإجمالي` (2 decimals, e.g., `950.00` or `0.00`)
   11. `قيمة الشحن` (2 decimals, e.g., `50.00`, `75.00`, `85.00`, `90.00`, `110.00`, `140.00`)
   12. `رقم سند بيك اب`
   13. `ملاحظات`
4. **Summary Footer Card** (light grey `#F3F4F6` rounded block, `break-inside: avoid`):
   - **Right side**: Label `إجمالي قيمة السداد` + large bold red (`#DC2626`) number formatted with commas & 2 decimals (e.g. `8,365.00`).
   - **Left side**: Label `طريقة السداد` + bold red (`#DC2626`) payment method & recipient text.
5. **Bottom Signature Block** (right-aligned, dotted lines):
   - `الاسم : ............................................................`
   - `التوقيع : ..........................................................`

### Print CSS & PDF Reliability:
- Configure `@media print { @page { size: A4 portrait; margin: 8mm; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`.
- Keep table font size at `9px–10px` Cairo in print mode so all 13 columns fit comfortably across A4 portrait width (`194mm` printable width) with zero horizontal clipping or overflow!
- **Direct PDF Download**: Provide a `"تحميل PDF"` button that either triggers clean browser PDF generation (`window.print()` with document `<title>` set to `{clientDisplayName} - فاتورة رقم - {code}` so the saved PDF filename matches automatically) OR renders a crisp server-side PDF via Playwright/Chromium if available. Never use a PDF library that breaks Arabic RTL character joining (like raw jsPDF without Arabic shaping)!

---

## 4. Stage 4 Verification Gate

Open `/admin/settlements` and `/admin/settlements/[id]/print` via **Playwright MCP**:
1. Verify all 8 columns render cleanly on `/admin/settlements` with RTL alignment.
2. Upload a test transfer receipt image (`صورة التحويل`) and confirm preview opens.
3. Open Invoice `#4494` print view, verify all 13 columns fit inside A4 width with zero horizontal scrollbar/clipping, verify Arabic text joins cleanly, and generate a Playwright PDF snapshot to verify pagination across 2 pages.
