# Reference Specification — Payment Records («سجلات السداد») & Printable Invoice («فاتورة سداد عميل»)

This spec captures the exact columns, labels, statuses, and layout from the client's reference dashboard (`sharqiaexpress.com/clientspaymentrecords`) and reference invoice (`فاتورة رقم 4494`).

---

## 1. Payment Records Table («سجلات السداد») — Exact 8 Columns (RTL)

| # | Exact Arabic Header | Field Type & Styling | Example Value |
|---|---|---|---|
| 1 | `كود` | Bold numeric code | `4494` |
| 2 | `التاريخ` | Date `DD/MM/YYYY` | `30/12/2026` |
| 3 | `سداد من` | Soft teal/mint pill badge | `من الشركة` |
| 4 | `سداد إلى` | Soft teal/mint pill badge | `للعميل` |
| 5 | `قيمة السداد` | Soft blue pill badge, bold `tabular-nums`, 2 decimals | `8,365.00` |
| 6 | `ملاحظات` | Shipment count summary / note | `تم - 18` |
| 7 | `صورة التحويل` | Uploaded transfer receipt thumbnail (click to zoom) or upload button | Image / Upload |
| 8 | `طباعة فاتورة` | Action button with printer icon `🖨️ طباعة فاتورة` | Opens `/admin/settlements/[id]/print` |

---

## 2. Printable & PDF Settlement Invoice («فاتورة سداد عميل») — Exact 13 Columns (RTL)

### Header Structure
- **Top-Left**: Store Logo (editable in Admin CMS).
- **Top-Center**:
  - Title: `فاتورة سداد عميل`
  - Subtitle: `( # {code} )` (e.g., `( # 4494 )`)
- **Metadata Strip** (light grey bar `#F3F4F6`):
  - Right: `فاتورة سداد للسيد / {clientDisplayName}` (default: `هاني عشم الله ( BIG STORE )`)
  - Left: `تاريخ الفاتورة : {DD/MM/YYYY}` (e.g., `30/12/2026`)

### Table Columns (Exact Order, Right to Left)

| # | Exact Arabic Header | Source Field | Example Value |
|---|---|---|---|
| 1 | `م` | Row index (`1..N`) | `1` |
| 2 | `التاريخ` | Order/delivery date (`DD/MM/YYYY`) | `29/12/2026` |
| 3 | `كود التاجر` | `order.merchantCode` (optional) | *(blank or code)* |
| 4 | `رقم البوليصة` | `order.waybillNumber` | `116481` |
| 5 | `المستلم` | `order.recipientName` + line break + `order.recipientPhone` (and alt phone if present) | `وائل سلامه / 01004905220` |
| 6 | `العنوان` | `order.areaCity` + `order.governorateNameAr` | `منيا القمح الشرقية` |
| 7 | `شحن على` | `على المستلم` or `على الراسل` | `على المستلم` |
| 8 | `حالة الشحنة` | Exact Arabic status label (see mapping below) | `تم التسليم` |
| 9 | `إجمالي الشحنة عند الإدخال` | `order.entryTotalMinor` formatted `0.00` | `950.00` |
| 10 | `الإجمالي` | `order.collectedTotalMinor` formatted `0.00` | `950.00` |
| 11 | `قيمة الشحن` | `order.shippingFeeMinor` formatted `0.00` | `50.00` |
| 12 | `رقم سند بيك اب` | `order.pickupReceiptNumber` (optional) | *(blank or code)* |
| 13 | `ملاحظات` | `order.adminNotes` | `تم تسليم الشحنة للمستلم` |

### Exact Shipment Status Enum → Arabic Label Mapping
- `PENDING` → `جديد`
- `CONFIRMED` → `مؤكد`
- `SHIPPED` → `تم الشحن`
- `DELIVERED` → `تم التسليم`
- `PARTIAL_RETURN` → `مرتجع جزئي`
- `RETURNED` → `مرتجع`
- `RETURNED_TO_SENDER` → `تم التسليم المرتجع للراسل`
- `CANCELLED` → `ملغي`

### Net Settlement Arithmetic (Verified Against Invoice #4494)
For each shipment row in a settlement batch:
- `netForMerchant = collectedTotalMinor - shippingFeeMinor`
  - Example 1 (Delivered, `collected = 950.00`, `shipping = 50.00`): Net = `+900.00 EGP`.
  - Example 2 (Refused & paid shipping only, `collected = 85.00`, `shipping = 85.00`): Net = `0.00 EGP`.
  - Example 3 (Cancelled/returned with 0 collected & 0 shipping): Net = `0.00 EGP`.
- `PaymentRecord.amountMinor = SUM(netForMerchant)` across all linked orders in the batch.
- (Double-check from Invoice #4494: Sum of all 18 rows' `الإجمالي - قيمة الشحن` = `900 + 700 + 700 + 700 + 700 + 0 + 0 + 700 + 700 + 600 + 700 + 1265 + 700 + 0` = **`8,365.00 EGP`** — exact match to the piaster!)

### Footer Summary & Signatures
- **Summary Box** (`#F3F4F6` rounded box):
  - Right: `إجمالي قيمة السداد` → bold `#DC2626` formatted amount (e.g., `8,365.00`).
  - Left: `طريقة السداد` → bold `#DC2626` payment method & recipient name.
- **Signatures** (right-aligned below summary box):
  - `الاسم : ............................................................`
  - `التوقيع : ..........................................................`
