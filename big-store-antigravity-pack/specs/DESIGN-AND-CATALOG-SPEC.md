# Reference Specification — BIG STORE Brand, Glowora Design Tokens & Catalog

---

## 1. Brand Identity (From Official Facebook Page)

- **Store Name**: `BIG STORE` / `بيج ستور`
- **Official Tagline / Bio**: `كل ماهو جديد في مجال الملابس ومستحضرات التجميل والعطور والمنظفات بسعر الجملة من أول قطعة`
- **Storefront Positioning**: Authentic wholesale prices from the very first piece, clean warm editorial presentation (never cluttered or spammy), fast Cash-on-Delivery across all 27 Egyptian governorates with inspection before payment (`معاينة قبل الاستلام`).
- **Currency**: Egyptian Pound (`ج.م` / `EGP`).
- **Default Locale**: `ar-EG` (RTL) + instant `en` (LTR) toggle.

---

## 2. Visual Design Tokens (Glowora-Inspired Editorial Aesthetic)

- **Backgrounds**:
  - Primary Page Canvas: `#FFFFFF`
  - Secondary Soft Surface / Card Backdrop: `#FAF6F4`
  - Hero & Mid-Page Banner Gradient: `linear-gradient(135deg, #FDF4F1 0%, #F7E4DF 100%)`
- **Ink & Accents**:
  - Primary Heading & Body Ink: `#1C1917`
  - Secondary Muted Text: `#6B6560`
  - Signature Editorial Accent: `#B86B77` (warm dusty rose-terracotta)
  - Discount / Alert Crimson: `#DC2626`
  - Primary Pill CTA: `#18181B` background, `#FFFFFF` text, `rounded-full`
- **Radius & Elevation**:
  - Cards & Banners: `rounded-2xl` (`16px`–`20px`), subtle `1px solid #F0E6E2` border, soft hover elevation.
  - Buttons & Badges: `rounded-full`.
- **Fonts**:
  - Arabic: `Cairo` (400, 600, 700, 800)
  - English Headings: `Playfair Display` (600, 700)
  - English Body: `Plus Jakarta Sans` (400, 500, 600, 700)

---

## 3. Initial Seed Catalog (Authentic BIG STORE Products — Cap Seed Generation at ≤ 12 Images)

1. **دفايات رجالي (Men's Warmers)**:
   - `طقم دفاية موناليزا الرجالي المبطن` — Price: `250 ج.م` (Before: `320 ج.م`) | **Multi-Pack Tiers**: `3 قطع بـ 700 ج.م` · `4 قطع بـ 900 ج.م` | Colors: رمادي فحمي، كحلي، أسود | Sizes: `L, XL, XXL, 3XL`.
   - `دفاية رجالي قطن ثقيل مبطن كحلي` — Price: `270 ج.م` (Before: `340 ج.م`) | Sizes: `L, XL, XXL`.
2. **دفايات حريمي (Women's Warmers & Loungewear)**:
   - `هودي فرو أرنوب حريمي ناعم` — Price: `370 ج.م` (Before: `450 ج.م`) | Colors: سماوي، كشمير وردي | Sizes: `M, L, XL, XXL`.
   - `بنطلون قطيفة شتوي حريمي مقاسات كبيرة` — Price: `290 ج.م` (Before: `360 ج.م`) | Colors: نبيتي، جملي، كحلي | Sizes: `XL, 2XL, 3XL, 4XL, 5XL`.
   - `طقم دفاية حريمي مبطن ناعم` — Price: `260 ج.م` (Before: `330 ج.م`) | Colors: كشمير، أسود، موف | Sizes: `M, L, XL, XXL`.
3. **ملابس شتوي (Winter Apparel)**:
   - `طقم هودي وسويت بانتس شتوي مبطن` — Price: `750 ج.م` (Before: `950 ج.م`) | Colors: أسود، رمادي فاتح | Sizes: `M, L, XL, XXL`.
   - `سويت شيرت أوفرسايز مبطن ميلتون` — Price: `420 ج.م` (Before: `520 ج.م`) | Colors: أسود، بيج | Sizes: `M, L, XL, XXL`.
   - `جاكيت شتوي مبطن عملي` — Price: `890 ج.م` (Before: `1,150 ج.م`) | Colors: أسود، زيتوني | Sizes: `L, XL, XXL`.
4. **مستحضرات التجميل (Cosmetics — `isComingSoon: true` by Default)**:
   - Category visible on homepage with `"قريباً"` badge. Admin can flip `isComingSoon = false` in `/admin/categories` at any time to launch cosmetics (e.g., Valine Argan Oil & Eva Hair Clinic Keratin sets).

---

## 4. Initial 27 Egyptian Governorates + Outskirts Shipping Seed (100% Editable in `/admin/shipping`)

Pre-seed with real observed rates from the client's invoice + standard defaults (all editable in Admin):
- `الشرقية`: 50 ج.م (1-2 يوم)
- `القاهرة`: 75 ج.م (1-2 يوم)
- `الجيزة`: 75 ج.م (1-2 يوم)
- `أطراف القاهرة والجيزة (أكتوبر / حدائق الأهرام / الشروق / العاشر)`: 85 ج.م (2-3 أيام)
- `الإسكندرية`: 75 ج.م (2-3 أيام)
- `القليوبية`: 65 ج.م (1-2 يوم)
- `الدقهلية`: 70 ج.م (2-3 أيام)
- `الغربية`: 75 ج.م (2-3 أيام)
- `المنوفية`: 70 ج.م (2-3 أيام)
- `البحيرة`: 75 ج.م (2-3 أيام)
- `كفر الشيخ`: 75 ج.م (2-3 أيام)
- `دمياط`: 75 ج.م (2-3 أيام)
- `بورسعيد`: 75 ج.م (2-3 أيام)
- `الإسماعيلية`: 75 ج.م (2-3 أيام)
- `السويس`: 75 ج.م (2-3 أيام)
- `الفيوم`: 85 ج.م (2-4 أيام)
- `بني سويف`: 85 ج.م (2-4 أيام)
- `المنيا`: 90 ج.م (3-4 أيام)
- `أسيوط`: 90 ج.م (3-4 أيام)
- `سوهاج`: 90 ج.م (3-4 أيام)
- `قنا`: 90 ج.م (3-5 أيام)
- `الأقصر`: 95 ج.م (3-5 أيام)
- `أسوان`: 100 ج.م (3-5 أيام)
- `البحر الأحمر`: 120 ج.م (3-5 أيام)
- `مطروح`: 110 ج.م (3-5 أيام)
- `الوادي الجديد`: 120 ج.م (4-6 أيام)
- `شمال سيناء`: 130 ج.م (4-6 أيام)
- `جنوب سيناء (شرم الشيخ / دهب)`: 140 ج.م (3-5 أيام)
