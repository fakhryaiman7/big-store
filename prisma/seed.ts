import { PrismaClient, ShipmentStatus, ShippingPayer } from "@prisma/client";
import { randomBytes, scryptSync } from "crypto";
import { DEFAULT_SITE_SETTINGS, SETTING_KEY_META } from "../src/lib/cms";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

const GOVERNORATES = [
  // 50 EGP (5000)
  { code: "SHR", nameAr: "الشرقية", nameEn: "Sharqia", fee: 5000, daysAr: "", daysEn: "", isActive: true, sortOrder: 1 },
  // 75 EGP (7500)
  { code: "CAI", nameAr: "القاهرة", nameEn: "Cairo", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 2 },
  { code: "GIZ", nameAr: "الجيزة", nameEn: "Giza", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 3 },
  { code: "ALX", nameAr: "الإسكندرية", nameEn: "Alexandria", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 4 },
  { code: "PTS", nameAr: "بورسعيد", nameEn: "Port Said", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 5 },
  { code: "SUZ", nameAr: "السويس", nameEn: "Suez", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 6 },
  { code: "ISM", nameAr: "الإسماعيلية", nameEn: "Ismailia", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 7 },
  { code: "DMT", nameAr: "دمياط", nameEn: "Damietta", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 8 },
  { code: "DKH", nameAr: "الدقهلية", nameEn: "Dakahlia", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 9 },
  { code: "KFS", nameAr: "كفر الشيخ", nameEn: "Kafr El Sheikh", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 10 },
  { code: "GHR", nameAr: "الغربية", nameEn: "Gharbia", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 11 },
  { code: "MNF", nameAr: "المنوفية", nameEn: "Monufia", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 12 },
  { code: "QLB", nameAr: "القليوبية", nameEn: "Qalyubia", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 13 },
  { code: "BHR", nameAr: "البحيرة", nameEn: "Beheira", fee: 7500, daysAr: "", daysEn: "", isActive: true, sortOrder: 14 },
  // 85 EGP (8500)
  { code: "OUT", nameAr: "أطراف القاهرة والجيزة", nameEn: "Cairo & Giza Outskirts", fee: 8500, daysAr: "", daysEn: "", isActive: true, sortOrder: 15 },
  // 90 EGP (9000)
  { code: "FYM", nameAr: "الفيوم", nameEn: "Faiyum", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 16 },
  { code: "BNS", nameAr: "بني سويف", nameEn: "Beni Suef", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 17 },
  { code: "MNY", nameAr: "المنيا", nameEn: "Minya", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 18 },
  { code: "AST", nameAr: "أسيوط", nameEn: "Asyut", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 19 },
  { code: "SOH", nameAr: "سوهاج", nameEn: "Sohag", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 20 },
  { code: "QNA", nameAr: "قنا", nameEn: "Qena", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 21 },
  { code: "LXR", nameAr: "الأقصر", nameEn: "Luxor", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 22 },
  { code: "ASW", nameAr: "أسوان", nameEn: "Aswan", fee: 9000, daysAr: "", daysEn: "", isActive: true, sortOrder: 23 },
  // 140 EGP (14000)
  { code: "RDS", nameAr: "الغردقة (البحر الأحمر)", nameEn: "Hurghada / Red Sea", fee: 14000, daysAr: "", daysEn: "", isActive: true, sortOrder: 24 },
  { code: "SSN", nameAr: "شرم الشيخ (جنوب سيناء)", nameEn: "Sharm El Sheikh / South Sinai", fee: 14000, daysAr: "", daysEn: "", isActive: true, sortOrder: 25 },
  { code: "WGD", nameAr: "الوادي الجديد", nameEn: "New Valley", fee: 14000, daysAr: "", daysEn: "", isActive: true, sortOrder: 26 },
  { code: "NCS", nameAr: "الساحل الشمالي", nameEn: "North Coast", fee: 14000, daysAr: "", daysEn: "", isActive: true, sortOrder: 27 },
  { code: "MTR", nameAr: "مرسى مطروح", nameEn: "Marsa Matrouh", fee: 14000, daysAr: "", daysEn: "", isActive: true, sortOrder: 28 },
  // Inactive by default
  { code: "NSN", nameAr: "شمال سيناء", nameEn: "North Sinai", fee: 14000, daysAr: "", daysEn: "", isActive: false, sortOrder: 99 },
];

async function main() {
  console.log("Seeding BIG STORE database...");

  // 1. Users (Admin + Demo Customer)
  const admin = await prisma.user.upsert({
    where: { email: "admin@bigstore.eg" },
    update: {},
    create: {
      name: "هاني عشم الله (الإدارة)",
      email: "admin@bigstore.eg",
      phone: "01000000001",
      passwordHash: hashPassword("Admin123!"),
      role: "ADMIN",
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: "customer@bigstore.eg" },
    update: {},
    create: {
      name: "أحمد محمد",
      email: "customer@bigstore.eg",
      phone: "01012345678",
      passwordHash: hashPassword("Customer123!"),
      role: "CUSTOMER",
    },
  });
  console.log("Users seeded:", admin.email, customer.email);

  // 2. Shipping Governorates (28 active Sharqia Express rates + North Sinai inactive)
  const govMap = new Map<string, { id: string; nameAr: string; fee: number }>();
  for (const g of GOVERNORATES) {
    const row = await prisma.shippingGovernorate.upsert({
      where: { code: g.code },
      update: {
        nameAr: g.nameAr,
        nameEn: g.nameEn,
        shippingFeeMinor: g.fee,
        estimatedDaysAr: g.daysAr,
        estimatedDaysEn: g.daysEn,
        isActive: g.isActive,
        sortOrder: g.sortOrder,
      },
      create: {
        code: g.code,
        nameAr: g.nameAr,
        nameEn: g.nameEn,
        shippingFeeMinor: g.fee,
        estimatedDaysAr: g.daysAr,
        estimatedDaysEn: g.daysEn,
        isActive: g.isActive,
        sortOrder: g.sortOrder,
      },
    });
    govMap.set(g.code, { id: row.id, nameAr: row.nameAr, fee: row.shippingFeeMinor });
  }
  console.log("Shipping governorates seeded:", govMap.size);

  // Customer default address
  const shrGov = govMap.get("SHR")!;
  const existingAddr = await prisma.address.findFirst({ where: { userId: customer.id } });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        userId: customer.id,
        label: "المنزل",
        governorateId: shrGov.id,
        city: "الزقازيق",
        street: "شارع المحافظة بجوار موقف المنصورة",
        building: "عمارة 14 — الدور 3",
        notes: "الاتصال قبل الوصول بنصف ساعة",
        isDefault: true,
      },
    });
  }

  // 3. Categories (4 categories; Cosmetics isComingSoon: true)
  const catData = [
    {
      slug: "mens-warmers",
      nameAr: "دفايات رجالي",
      nameEn: "Men's Warmers",
      imageUrl: "/seed/cat-mens-warmers.webp",
      sortOrder: 1,
      isVisible: true,
      isComingSoon: false,
    },
    {
      slug: "womens-warmers",
      nameAr: "دفايات حريمي",
      nameEn: "Women's Warmers",
      imageUrl: "/seed/prod-bunny-hoodie.webp",
      sortOrder: 2,
      isVisible: true,
      isComingSoon: false,
    },
    {
      slug: "winter-apparel",
      nameAr: "ملابس شتوي",
      nameEn: "Winter Apparel",
      imageUrl: "/seed/prod-hoodie-set.webp",
      sortOrder: 3,
      isVisible: true,
      isComingSoon: false,
    },
    {
      slug: "cosmetics",
      nameAr: "مستحضرات التجميل",
      nameEn: "Cosmetics",
      imageUrl: "/seed/cat-cosmetics.webp",
      sortOrder: 4,
      isVisible: true,
      isComingSoon: true,
    },
  ];

  const catMap = new Map<string, string>();
  for (const c of catData) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        imageUrl: c.imageUrl,
        sortOrder: c.sortOrder,
        isVisible: c.isVisible,
        isComingSoon: c.isComingSoon,
      },
      create: {
        ...c,
        comingSoonBadgeAr: "قريباً",
        comingSoonBadgeEn: "Coming Soon",
      },
    });
    catMap.set(c.slug, row.id);
  }
  console.log("Categories seeded:", catMap.size);

  // 4. Products (8 authentic BIG STORE products using our 11 local WebP seed images)
  const productsSeed = [
    {
      slug: "monaliza-mens-warmer",
      categorySlug: "mens-warmers",
      titleAr: "طقم دفاية موناليزا الرجالي المبطن",
      titleEn: "Monaliza Men's Fleece-Lined Warmer Set",
      descriptionAr:
        "طقم دفاية موناليزا الرجالي الأصلي بخامة قطن ناعم مبطن فرو دافئ ومريح جداً للشتاء القارس. متوفر بأسعار الجملة مع عروض باقات التوفير 3 قطع و4 قطع.",
      descriptionEn:
        "Authentic Monaliza men's thermal warmer set crafted from soft cotton with plush fleece lining. Available at wholesale pricing with 3-piece and 4-piece bundle deals.",
      fabricCareAr: "قطن مبطن فرو حراري · يغسل على درجة 30 مئوية · لا يفضل استخدام المبيض.",
      fabricCareEn: "Thermal fleece-lined cotton · Machine wash 30°C · Do not bleach.",
      priceMinor: 25000,
      compareAtPriceMinor: 32000,
      isFeatured: true,
      isOnOffer: true,
      sortOrder: 1,
      images: [
        { url: "/seed/cat-mens-warmers.webp", altAr: "طقم دفاية موناليزا رمادي فحمي", altEn: "Monaliza Warmer Charcoal", isPrimary: true },
        { url: "/seed/promo-bundle.webp", altAr: "باقات توفير دفاية موناليزا", altEn: "Monaliza Multi-Pack Bundle", isPrimary: false },
      ],
      variants: [
        { sku: "MON-CHR-L", size: "L", colorNameAr: "رمادي فحمي", colorNameEn: "Charcoal", colorHex: "#374151", stock: 24 },
        { sku: "MON-CHR-XL", size: "XL", colorNameAr: "رمادي فحمي", colorNameEn: "Charcoal", colorHex: "#374151", stock: 30 },
        { sku: "MON-CHR-XXL", size: "XXL", colorNameAr: "رمادي فحمي", colorNameEn: "Charcoal", colorHex: "#374151", stock: 18 },
        { sku: "MON-CHR-3XL", size: "3XL", colorNameAr: "رمادي فحمي", colorNameEn: "Charcoal", colorHex: "#374151", stock: 12 },
        { sku: "MON-NVY-XL", size: "XL", colorNameAr: "كحلي", colorNameEn: "Navy", colorHex: "#1E3A5F", stock: 20 },
        { sku: "MON-BLK-XXL", size: "XXL", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 3 }, // Low stock alert
      ],
      packTiers: [
        { minQuantity: 3, packPriceMinor: 70000, labelAr: "3 قطع بـ 700 ج.م (وفر 50 ج.م)", labelEn: "3 Pieces — 700 EGP (Save 50 EGP)" },
        { minQuantity: 4, packPriceMinor: 90000, labelAr: "4 قطع بـ 900 ج.م (وفر 100 ج.م)", labelEn: "4 Pieces — 900 EGP (Save 100 EGP)" },
      ],
    },
    {
      slug: "mens-heavy-cotton-navy-warmer",
      categorySlug: "mens-warmers",
      titleAr: "دفاية رجالي قطن ثقيل مبطن كحلي",
      titleEn: "Men's Heavy Cotton Lined Navy Warmer",
      descriptionAr:
        "دفاية رجالي بخامة قطن ثقيلة عالية الجودة مبطنة من الداخل لثبات الدفء طوال اليوم دون وبر أو انكماش.",
      descriptionEn:
        "Heavyweight men's cotton warmer with cozy brushed interior lining engineered for all-day warmth without pilling.",
      fabricCareAr: "قطن مصري مخلوط ثقيل · يحافظ على الشكل بعد الغسيل المتكرر.",
      fabricCareEn: "Heavy Egyptian cotton blend · Retains shape wash after wash.",
      priceMinor: 27000,
      compareAtPriceMinor: 34000,
      isFeatured: true,
      isOnOffer: true,
      sortOrder: 2,
      images: [
        { url: "/seed/prod-mens-navy-warmer.webp", altAr: "دفاية رجالي قطن ثقيل كحلي", altEn: "Heavy Cotton Navy Warmer", isPrimary: true },
      ],
      variants: [
        { sku: "MNV-NVY-L", size: "L", colorNameAr: "كحلي", colorNameEn: "Navy", colorHex: "#1E3A5F", stock: 16 },
        { sku: "MNV-NVY-XL", size: "XL", colorNameAr: "كحلي", colorNameEn: "Navy", colorHex: "#1E3A5F", stock: 22 },
        { sku: "MNV-NVY-XXL", size: "XXL", colorNameAr: "كحلي", colorNameEn: "Navy", colorHex: "#1E3A5F", stock: 4 }, // Low stock alert
      ],
      packTiers: [],
    },
    {
      slug: "bunny-fleece-womens-hoodie",
      categorySlug: "womens-warmers",
      titleAr: "هودي فرو أرنوب حريمي ناعم",
      titleEn: "Women's Plush Bunny Fleece Hoodie",
      descriptionAr:
        "هودي فرو أرنوب ناعم جداً بملمس مخملي فخم وقصة مريحة عصرية، مناسب لأجواء الشتاء الباردة والخروجات الكاجوال أو البيت.",
      descriptionEn:
        "Ultra-soft plush sherpa bunny fleece hoodie with relaxed cozy silhouette, ideal for chilly winter days and loungewear.",
      fabricCareAr: "فرو شيربا ناعم مستورد · غسيل بارد منفصل.",
      fabricCareEn: "Imported soft sherpa fleece · Gentle cold wash.",
      priceMinor: 37000,
      compareAtPriceMinor: 45000,
      isFeatured: true,
      isOnOffer: true,
      sortOrder: 3,
      images: [
        { url: "/seed/prod-bunny-hoodie.webp", altAr: "هودي فرو أرنوب كشمير وردي وسماوي", altEn: "Plush Bunny Hoodie Rose & Sky", isPrimary: true },
      ],
      variants: [
        { sku: "BNY-ROS-M", size: "M", colorNameAr: "كشمير وردي", colorNameEn: "Cashmere Rose", colorHex: "#D99AA5", stock: 18 },
        { sku: "BNY-ROS-L", size: "L", colorNameAr: "كشمير وردي", colorNameEn: "Cashmere Rose", colorHex: "#D99AA5", stock: 25 },
        { sku: "BNY-SKY-XL", size: "XL", colorNameAr: "سماوي", colorNameEn: "Sky Blue", colorHex: "#7DA7C4", stock: 14 },
        { sku: "BNY-SKY-XXL", size: "XXL", colorNameAr: "سماوي", colorNameEn: "Sky Blue", colorHex: "#7DA7C4", stock: 9 },
      ],
      packTiers: [],
    },
    {
      slug: "velvet-plus-size-womens-pants",
      categorySlug: "womens-warmers",
      titleAr: "بنطلون قطيفة شتوي حريمي مقاسات كبيرة",
      titleEn: "Women's Winter Velvet Plus-Size Pants",
      descriptionAr:
        "بنطلون قطيفة شتوي فاخر بقصة مريحة ومقاسات خاصة حتى 5XL، خامة دافئة وانسيابية تمنحك حرية حركة وأناقة يومية.",
      descriptionEn:
        "Luxurious winter velvet wide-leg lounge pants available up to 5XL with soft stretch waist and warm drape.",
      fabricCareAr: "قطيفة تركي ثقيلة · لا يكوي على حرارة عالية.",
      fabricCareEn: "Heavy Turkish velvet · Do not iron on high heat.",
      priceMinor: 29000,
      compareAtPriceMinor: 36000,
      isFeatured: true,
      isOnOffer: true,
      sortOrder: 4,
      images: [
        { url: "/seed/prod-velvet-pants.webp", altAr: "بنطلون قطيفة شتوي حريمي", altEn: "Velvet Winter Pants", isPrimary: true },
      ],
      variants: [
        { sku: "VLV-BRG-XL", size: "XL", colorNameAr: "نبيتي", colorNameEn: "Burgundy", colorHex: "#6D2337", stock: 15 },
        { sku: "VLV-BRG-2XL", size: "2XL", colorNameAr: "نبيتي", colorNameEn: "Burgundy", colorHex: "#6D2337", stock: 19 },
        { sku: "VLV-CML-3XL", size: "3XL", colorNameAr: "جملي", colorNameEn: "Camel", colorHex: "#A67B5B", stock: 14 },
        { sku: "VLV-NVY-4XL", size: "4XL", colorNameAr: "كحلي", colorNameEn: "Navy", colorHex: "#1E3A5F", stock: 11 },
        { sku: "VLV-NVY-5XL", size: "5XL", colorNameAr: "كحلي", colorNameEn: "Navy", colorHex: "#1E3A5F", stock: 8 },
      ],
      packTiers: [],
    },
    {
      slug: "soft-womens-lined-warmer-set",
      categorySlug: "womens-warmers",
      titleAr: "طقم دفاية حريمي مبطن ناعم",
      titleEn: "Women's Soft Lined Thermal Warmer Set",
      descriptionAr:
        "طقم دفاية حريمي مبطن بنعومة فائقة يمنحك دفء مثالي تحت الملابس أو للارتداء المنزلي بألوان عصرية هادئة.",
      descriptionEn:
        "Silky-soft fleece-lined women's thermal warmer set designed for comfortable layering or cozy homewear.",
      fabricCareAr: "قطن ناعم مبطن فرو خفيف · مناسب للبشرة الحساسة.",
      fabricCareEn: "Soft cotton with brushed fleece lining · Skin-friendly.",
      priceMinor: 26000,
      compareAtPriceMinor: 33000,
      isFeatured: false,
      isOnOffer: true,
      sortOrder: 5,
      images: [
        { url: "/seed/prod-womens-warmer.webp", altAr: "طقم دفاية حريمي كشمير ناعم", altEn: "Women's Lined Warmer Set", isPrimary: true },
      ],
      variants: [
        { sku: "WWM-CSH-M", size: "M", colorNameAr: "كشمير", colorNameEn: "Cashmere", colorHex: "#C9939B", stock: 15 },
        { sku: "WWM-CSH-L", size: "L", colorNameAr: "كشمير", colorNameEn: "Cashmere", colorHex: "#C9939B", stock: 22 },
        { sku: "WWM-BLK-XL", size: "XL", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 18 },
        { sku: "WWM-MAV-XXL", size: "XXL", colorNameAr: "موف", colorNameEn: "Mauve", colorHex: "#8E6F84", stock: 12 },
      ],
      packTiers: [],
    },
    {
      slug: "winter-hoodie-sweatpants-set",
      categorySlug: "winter-apparel",
      titleAr: "طقم هودي وسويت بانتس شتوي مبطن",
      titleEn: "Winter Fleece Hoodie & Sweatpants Set",
      descriptionAr:
        "طقم خروج شتوي كامل (هودي + سويت بانتس) بخامة ميلتون مبطنة ثقيلة وتفاصيل عصرية تليق بالاستخدام اليومي.",
      descriptionEn:
        "Complete heavyweight fleece hoodie and matching sweatpants set crafted for sleek everyday winter wear.",
      fabricCareAr: "ميلتون ثقيل مبطن 100% مقاوم للوبر.",
      fabricCareEn: "Heavy anti-pill brushed melton fleece.",
      priceMinor: 75000,
      compareAtPriceMinor: 95000,
      isFeatured: true,
      isOnOffer: true,
      sortOrder: 6,
      images: [
        { url: "/seed/prod-hoodie-set.webp", altAr: "طقم هودي وسويت بانتس أسود", altEn: "Winter Hoodie Tracksuit Set", isPrimary: true },
      ],
      variants: [
        { sku: "HST-BLK-M", size: "M", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 12 },
        { sku: "HST-BLK-L", size: "L", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 18 },
        { sku: "HST-BLK-XL", size: "XL", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 16 },
        { sku: "HST-GRY-XXL", size: "XXL", colorNameAr: "رمادي فاتح", colorNameEn: "Light Grey", colorHex: "#9CA3AF", stock: 10 },
      ],
      packTiers: [],
    },
    {
      slug: "oversize-melton-sweatshirt",
      categorySlug: "winter-apparel",
      titleAr: "سويت شيرت أوفرسايز مبطن ميلتون",
      titleEn: "Oversized Lined Melton Sweatshirt",
      descriptionAr:
        "سويت شيرت أوفرسايز بقصة واسعة مريحة وخامة ميلتون ثقيلة مبطنة من الداخل، سهل التنسيق مع الجينز أو السويت بانتس.",
      descriptionEn:
        "Relaxed oversized crewneck sweatshirt in heavyweight lined melton fabric for effortless winter layering.",
      fabricCareAr: "قطن ميلتون مبطن · يحافظ على لونه.",
      fabricCareEn: "Lined melton cotton · Colorfast finish.",
      priceMinor: 42000,
      compareAtPriceMinor: 52000,
      isFeatured: true,
      isOnOffer: true,
      sortOrder: 7,
      images: [
        { url: "/seed/prod-oversize-sweatshirt.webp", altAr: "سويت شيرت أوفرسايز بيج", altEn: "Oversized Beige Sweatshirt", isPrimary: true },
      ],
      variants: [
        { sku: "OVS-BGE-M", size: "M", colorNameAr: "بيج", colorNameEn: "Sand Beige", colorHex: "#D6C4AE", stock: 14 },
        { sku: "OVS-BGE-L", size: "L", colorNameAr: "بيج", colorNameEn: "Sand Beige", colorHex: "#D6C4AE", stock: 21 },
        { sku: "OVS-BLK-XL", size: "XL", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 17 },
        { sku: "OVS-BLK-XXL", size: "XXL", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 9 },
      ],
      packTiers: [],
    },
    {
      slug: "practical-padded-winter-jacket",
      categorySlug: "winter-apparel",
      titleAr: "جاكيت شتوي مبطن عملي",
      titleEn: "Practical Insulated Winter Jacket",
      descriptionAr:
        "جاكيت شتوي عملي مقاوم للهواء والبرد مبطن بعناية لخفة الوزن وأقصى دفء يومي في السفر والمشاوير.",
      descriptionEn:
        "Wind-resistant padded winter jacket designed for lightweight daily warmth and durability.",
      fabricCareAr: "تنظيف جاف أو غسيل يدوي بماء بارد.",
      fabricCareEn: "Dry clean or cold gentle wash.",
      priceMinor: 89000,
      compareAtPriceMinor: 115000,
      isFeatured: true,
      isOnOffer: true,
      sortOrder: 8,
      images: [
        { url: "/seed/prod-winter-jacket.webp", altAr: "جاكيت شتوي مبطن أسود", altEn: "Insulated Winter Jacket", isPrimary: true },
      ],
      variants: [
        { sku: "JKT-BLK-L", size: "L", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 10 },
        { sku: "JKT-BLK-XL", size: "XL", colorNameAr: "أسود", colorNameEn: "Black", colorHex: "#18181B", stock: 14 },
        { sku: "JKT-OLV-XXL", size: "XXL", colorNameAr: "زيتوني", colorNameEn: "Olive", colorHex: "#4B553A", stock: 7 },
      ],
      packTiers: [],
    },
  ];

  const estimateCostMinor = (priceMinor: number) => Math.round((priceMinor * 0.62) / 500) * 500;
  const productLookup = new Map<
    string,
    { id: string; titleAr: string; titleEn: string; imageUrl: string; priceMinor: number; costPriceMinor: number }
  >();

  for (const p of productsSeed) {
    const categoryId = catMap.get(p.categorySlug)!;
    const costPriceMinor = estimateCostMinor(p.priceMinor);
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        categoryId,
        titleAr: p.titleAr,
        titleEn: p.titleEn,
        descriptionAr: p.descriptionAr,
        descriptionEn: p.descriptionEn,
        fabricCareAr: p.fabricCareAr,
        fabricCareEn: p.fabricCareEn,
        priceMinor: p.priceMinor,
        compareAtPriceMinor: p.compareAtPriceMinor,
        costPriceMinor,
        isFeatured: p.isFeatured,
        isOnOffer: p.isOnOffer,
        isActive: true,
        sortOrder: p.sortOrder,
      },
      create: {
        slug: p.slug,
        categoryId,
        titleAr: p.titleAr,
        titleEn: p.titleEn,
        descriptionAr: p.descriptionAr,
        descriptionEn: p.descriptionEn,
        fabricCareAr: p.fabricCareAr,
        fabricCareEn: p.fabricCareEn,
        priceMinor: p.priceMinor,
        compareAtPriceMinor: p.compareAtPriceMinor,
        costPriceMinor,
        isFeatured: p.isFeatured,
        isOnOffer: p.isOnOffer,
        isActive: true,
        sortOrder: p.sortOrder,
      },
    });

    // Replace images idempotently
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.createMany({
      data: p.images.map((img, idx) => ({
        productId: product.id,
        url: img.url,
        altAr: img.altAr,
        altEn: img.altEn,
        isPrimary: img.isPrimary,
        sortOrder: idx,
      })),
    });

    // Upsert variants by SKU
    for (const v of p.variants) {
      await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: {
          productId: product.id,
          size: v.size,
          colorNameAr: v.colorNameAr,
          colorNameEn: v.colorNameEn,
          colorHex: v.colorHex,
          stock: v.stock,
        },
        create: {
          productId: product.id,
          sku: v.sku,
          size: v.size,
          colorNameAr: v.colorNameAr,
          colorNameEn: v.colorNameEn,
          colorHex: v.colorHex,
          stock: v.stock,
        },
      });
    }

    // Replace pack tiers idempotently
    await prisma.productPackTier.deleteMany({ where: { productId: product.id } });
    if (p.packTiers.length > 0) {
      await prisma.productPackTier.createMany({
        data: p.packTiers.map((t) => ({
          productId: product.id,
          minQuantity: t.minQuantity,
          packPriceMinor: t.packPriceMinor,
          labelAr: t.labelAr,
          labelEn: t.labelEn,
          isActive: true,
        })),
      });
    }

    productLookup.set(p.slug, {
      id: product.id,
      titleAr: p.titleAr,
      titleEn: p.titleEn,
      imageUrl: p.images[0].url,
      priceMinor: p.priceMinor,
      costPriceMinor,
    });
  }
  console.log("Products seeded:", productLookup.size);

  // 5. Coupons
  await prisma.coupon.upsert({
    where: { code: "BIG10" },
    update: { discountType: "PERCENT", discountValue: 10, isActive: true },
    create: {
      code: "BIG10",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderMinor: 20000,
      maxUses: 500,
      usedCount: 14,
      isActive: true,
    },
  });

  await prisma.coupon.upsert({
    where: { code: "SAVE50" },
    update: { discountType: "FIXED", discountValue: 5000, minOrderMinor: 50000, isActive: true },
    create: {
      code: "SAVE50",
      discountType: "FIXED",
      discountValue: 5000,
      minOrderMinor: 50000,
      maxUses: 200,
      usedCount: 6,
      isActive: true,
    },
  });
  console.log("Coupons seeded: BIG10, SAVE50");

  // 6. Payment Records (#4494 = 8,365.00 EGP across 18 rows; #4422 = 4,250.00 EGP across 6 rows)
  const rec4494 = await prisma.paymentRecord.upsert({
    where: { code: 4494 },
    update: {
      recordDate: new Date("2026-12-30T10:00:00Z"),
      paidFrom: "من الشركة",
      paidTo: "للعميل",
      amountMinor: 836500,
      notes: "تم - 18",
      paymentMethodLabel: "إنستا باي — هاني عشم الله",
      clientDisplayName: "هاني عشم الله ( BIG STORE )",
    },
    create: {
      code: 4494,
      recordDate: new Date("2026-12-30T10:00:00Z"),
      paidFrom: "من الشركة",
      paidTo: "للعميل",
      amountMinor: 836500,
      notes: "تم - 18",
      paymentMethodLabel: "إنستا باي — هاني عشم الله",
      clientDisplayName: "هاني عشم الله ( BIG STORE )",
    },
  });

  const rows4494: Array<{
    orderNumber: string;
    date: string;
    merchantCode: string;
    waybill: string;
    name: string;
    phone: string;
    phoneAlt?: string;
    govCode: string;
    area: string;
    payer: ShippingPayer;
    status: ShipmentStatus;
    entry: number;
    collected: number;
    shipping: number;
    pickup: string;
    notes: string;
  }> = [
    { orderNumber: "BS-4494-01", date: "2026-12-29", merchantCode: "", waybill: "116481", name: "وائل سلامه", phone: "01004905220", govCode: "SHR", area: "منيا القمح", payer: "RECIPIENT", status: "DELIVERED", entry: 95000, collected: 95000, shipping: 5000, pickup: "", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-02", date: "2026-12-29", merchantCode: "BS-02", waybill: "116482", name: "محمود السيد", phone: "01223456789", govCode: "SHR", area: "الزقازيق", payer: "RECIPIENT", status: "DELIVERED", entry: 75000, collected: 75000, shipping: 5000, pickup: "PK-901", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-03", date: "2026-12-29", merchantCode: "", waybill: "116483", name: "كريم حسن", phone: "01145678901", govCode: "CAI", area: "مدينة نصر", payer: "RECIPIENT", status: "DELIVERED", entry: 77500, collected: 77500, shipping: 7500, pickup: "", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-04", date: "2026-12-29", merchantCode: "", waybill: "116484", name: "سارة إبراهيم", phone: "01098765432", govCode: "GIZ", area: "الدقي", payer: "RECIPIENT", status: "DELIVERED", entry: 77500, collected: 77500, shipping: 7500, pickup: "", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-05", date: "2026-12-28", merchantCode: "", waybill: "116485", name: "عمر فاروق", phone: "01551234567", govCode: "OUT", area: "6 أكتوبر", payer: "RECIPIENT", status: "DELIVERED", entry: 78500, collected: 78500, shipping: 8500, pickup: "", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-06", date: "2026-12-28", merchantCode: "", waybill: "116486", name: "يوسف عادل", phone: "01011223344", govCode: "ALX", area: "سموحة", payer: "RECIPIENT", status: "RETURNED", entry: 77500, collected: 7500, shipping: 7500, pickup: "", notes: "رفض الاستلام ودفع الشحن فقط" },
    { orderNumber: "BS-4494-07", date: "2026-12-28", merchantCode: "", waybill: "116487", name: "هشام نبيل", phone: "01299887766", govCode: "MNY", area: "ملوي", payer: "RECIPIENT", status: "RETURNED_TO_SENDER", entry: 79000, collected: 0, shipping: 0, pickup: "", notes: "لم يرد — تم التسليم المرتجع للراسل" },
    { orderNumber: "BS-4494-08", date: "2026-12-28", merchantCode: "", waybill: "116488", name: "منى عبد الله", phone: "01022334455", govCode: "CAI", area: "المعادي", payer: "RECIPIENT", status: "DELIVERED", entry: 77500, collected: 77500, shipping: 7500, pickup: "PK-902", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-09", date: "2026-12-28", merchantCode: "", waybill: "116489", name: "طارق رشيد", phone: "01133445566", govCode: "AST", area: "وسط البلد", payer: "RECIPIENT", status: "DELIVERED", entry: 79000, collected: 79000, shipping: 9000, pickup: "", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-10", date: "2026-12-28", merchantCode: "", waybill: "116490", name: "إيمان صلاح", phone: "01044556677", phoneAlt: "01244556677", govCode: "GHR", area: "طنطا", payer: "RECIPIENT", status: "PARTIAL_RETURN", entry: 95000, collected: 67500, shipping: 7500, pickup: "", notes: "مرتجع جزئي — تم استلام قطعتين" },
    { orderNumber: "BS-4494-11", date: "2026-12-27", merchantCode: "", waybill: "116491", name: "خالد جمال", phone: "01055667788", govCode: "DMT", area: "دمياط الجديدة", payer: "RECIPIENT", status: "DELIVERED", entry: 77500, collected: 77500, shipping: 7500, pickup: "", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-12", date: "2026-12-27", merchantCode: "BS-12", waybill: "116492", name: "رامي شكري", phone: "01166778899", govCode: "ISM", area: "الشيخ زايد الإسماعيلية", payer: "RECIPIENT", status: "DELIVERED", entry: 134000, collected: 134000, shipping: 7500, pickup: "PK-903", notes: "تم التسليم — باقة 4 قطع + هودي" },
    { orderNumber: "BS-4494-13", date: "2026-12-27", merchantCode: "", waybill: "116493", name: "ندى مجدي", phone: "01077889900", govCode: "SSN", area: "شرم الشيخ", payer: "RECIPIENT", status: "DELIVERED", entry: 84000, collected: 84000, shipping: 14000, pickup: "", notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4494-14", date: "2026-12-27", merchantCode: "", waybill: "116494", name: "مصطفى كامل", phone: "01288990011", govCode: "OUT", area: "العاشر من رمضان", payer: "RECIPIENT", status: "RETURNED", entry: 50000, collected: 8500, shipping: 8500, pickup: "", notes: "تم دفع الشحن فقط وإرجاع القطعة" },
    { orderNumber: "BS-4494-15", date: "2026-12-27", merchantCode: "", waybill: "116495", name: "حسام الدين", phone: "01099001122", govCode: "PTS", area: "بورفؤاد", payer: "RECIPIENT", status: "RETURNED", entry: 75000, collected: 0, shipping: 0, pickup: "", notes: "تأجيل ثم إلغاء" },
    { orderNumber: "BS-4494-16", date: "2026-12-27", merchantCode: "", waybill: "116496", name: "آية محمود", phone: "01100112233", govCode: "BNS", area: "الواسطى", payer: "RECIPIENT", status: "RETURNED_TO_SENDER", entry: 97500, collected: 0, shipping: 0, pickup: "", notes: "تم التسليم المرتجع للراسل" },
    { orderNumber: "BS-4494-17", date: "2026-12-27", merchantCode: "", waybill: "116497", name: "زياد طارق", phone: "01211223344", govCode: "MTR", area: "مرسى مطروح", payer: "RECIPIENT", status: "RETURNED", entry: 45000, collected: 11000, shipping: 11000, pickup: "", notes: "رفض المقاس ودفع الشحن" },
    { orderNumber: "BS-4494-18", date: "2026-12-27", merchantCode: "", waybill: "116498", name: "دينا فتحي", phone: "01033221100", govCode: "MNF", area: "شبين الكوم", payer: "SENDER", status: "CANCELLED", entry: 70000, collected: 0, shipping: 0, pickup: "", notes: "ملغي قبل الشحن" },
  ];

  // Verify exact math before seeding
  const sum4494 = rows4494.reduce((acc, r) => acc + (r.collected - r.shipping), 0);
  if (sum4494 !== 836500) {
    throw new Error(`Invoice #4494 sum mismatch: expected 836500, got ${sum4494}`);
  }

  const monaliza = productLookup.get("monaliza-mens-warmer")!;
  for (const r of rows4494) {
    const gov = govMap.get(r.govCode)!;
    const order = await prisma.order.upsert({
      where: { orderNumber: r.orderNumber },
      update: {
        paymentRecordId: rec4494.id,
        shipmentStatus: r.status,
        entryTotalMinor: r.entry,
        collectedTotalMinor: r.collected,
        shippingFeeMinor: r.shipping,
        adminNotes: r.notes,
        waybillNumber: r.waybill,
      },
      create: {
        orderNumber: r.orderNumber,
        userId: customer.id,
        merchantCode: r.merchantCode || null,
        waybillNumber: r.waybill,
        pickupReceiptNumber: r.pickup || null,
        recipientName: r.name,
        recipientPhone: r.phone,
        recipientPhoneAlt: r.phoneAlt || null,
        governorateId: gov.id,
        governorateNameAr: gov.nameAr,
        areaCity: r.area,
        addressLine: `${r.area} — ${gov.nameAr}`,
        shippingPayer: r.payer,
        shipmentStatus: r.status,
        subtotalMinor: Math.max(0, r.entry - r.shipping),
        discountMinor: 0,
        entryTotalMinor: r.entry,
        collectedTotalMinor: r.collected,
        shippingFeeMinor: r.shipping,
        paymentMethod: "COD",
        adminNotes: r.notes,
        paymentRecordId: rec4494.id,
        createdAt: new Date(`${r.date}T12:00:00Z`),
      },
    });
    const itemCount = await prisma.orderItem.count({ where: { orderId: order.id } });
    if (itemCount === 0) {
      const unitPrice = Math.max(0, r.entry - r.shipping);
      await prisma.orderItem.create({
        data: {
          orderId: order.id,
          productId: monaliza.id,
          titleAr: monaliza.titleAr,
          titleEn: monaliza.titleEn,
          size: "XL",
          colorNameAr: "رمادي فحمي",
          quantity: 1,
          unitPriceMinor: unitPrice,
          unitCostMinor: unitPrice === monaliza.priceMinor ? monaliza.costPriceMinor : estimateCostMinor(unitPrice),
          lineTotalMinor: unitPrice,
          imageUrl: monaliza.imageUrl,
        },
      });
    }
  }

  // Payment Record #4422 (6 orders, net = 4,250.00 EGP)
  const rec4422 = await prisma.paymentRecord.upsert({
    where: { code: 4422 },
    update: {
      recordDate: new Date("2026-12-23T10:00:00Z"),
      paidFrom: "من الشركة",
      paidTo: "للعميل",
      amountMinor: 425000,
      notes: "تم - 6",
      paymentMethodLabel: "فودافون كاش — هاني عشم الله",
      clientDisplayName: "هاني عشم الله ( BIG STORE )",
    },
    create: {
      code: 4422,
      recordDate: new Date("2026-12-23T10:00:00Z"),
      paidFrom: "من الشركة",
      paidTo: "للعميل",
      amountMinor: 425000,
      notes: "تم - 6",
      paymentMethodLabel: "فودافون كاش — هاني عشم الله",
      clientDisplayName: "هاني عشم الله ( BIG STORE )",
    },
  });

  const rows4422 = [
    { orderNumber: "BS-4422-01", date: "2026-12-22", waybill: "115201", name: "سامح فؤاد", phone: "01020001111", govCode: "SHR", area: "بلبيس", status: "DELIVERED" as ShipmentStatus, entry: 95000, collected: 95000, shipping: 5000, notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4422-02", date: "2026-12-22", waybill: "115202", name: "علي رضا", phone: "01220002222", govCode: "CAI", area: "مصر الجديدة", status: "DELIVERED" as ShipmentStatus, entry: 92500, collected: 92500, shipping: 7500, notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4422-03", date: "2026-12-21", waybill: "115203", name: "رنا حسين", phone: "01120003333", govCode: "GIZ", area: "المهندسين", status: "DELIVERED" as ShipmentStatus, entry: 97500, collected: 97500, shipping: 7500, notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4422-04", date: "2026-12-21", waybill: "115204", name: "محمد شريف", phone: "01020004444", govCode: "DKH", area: "المنصورة", status: "DELIVERED" as ShipmentStatus, entry: 87000, collected: 87000, shipping: 7000, notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4422-05", date: "2026-12-20", waybill: "115205", name: "وليد سمير", phone: "01520005555", govCode: "ALX", area: "محطة الرمل", status: "DELIVERED" as ShipmentStatus, entry: 87500, collected: 87500, shipping: 7500, notes: "تم تسليم الشحنة للمستلم" },
    { orderNumber: "BS-4422-06", date: "2026-12-20", waybill: "115206", name: "فاطمة علي", phone: "01020006666", govCode: "QLB", area: "بنها", status: "RETURNED" as ShipmentStatus, entry: 45000, collected: 0, shipping: 0, notes: "مرتجع كامل" },
  ];

  for (const r of rows4422) {
    const gov = govMap.get(r.govCode)!;
    const order = await prisma.order.upsert({
      where: { orderNumber: r.orderNumber },
      update: { paymentRecordId: rec4422.id },
      create: {
        orderNumber: r.orderNumber,
        userId: customer.id,
        waybillNumber: r.waybill,
        recipientName: r.name,
        recipientPhone: r.phone,
        governorateId: gov.id,
        governorateNameAr: gov.nameAr,
        areaCity: r.area,
        addressLine: `${r.area} — ${gov.nameAr}`,
        shippingPayer: "RECIPIENT",
        shipmentStatus: r.status,
        subtotalMinor: Math.max(0, r.entry - r.shipping),
        discountMinor: 0,
        entryTotalMinor: r.entry,
        collectedTotalMinor: r.collected,
        shippingFeeMinor: r.shipping,
        paymentMethod: "COD",
        adminNotes: r.notes,
        paymentRecordId: rec4422.id,
        createdAt: new Date(`${r.date}T14:00:00Z`),
      },
    });
    const itemCount = await prisma.orderItem.count({ where: { orderId: order.id } });
    if (itemCount === 0) {
      const unitPrice = Math.max(0, r.entry - r.shipping);
      await prisma.orderItem.create({
        data: {
          orderId: order.id,
          productId: monaliza.id,
          titleAr: monaliza.titleAr,
          titleEn: monaliza.titleEn,
          size: "L",
          colorNameAr: "رمادي فحمي",
          quantity: 1,
          unitPriceMinor: unitPrice,
          unitCostMinor: unitPrice === monaliza.priceMinor ? monaliza.costPriceMinor : estimateCostMinor(unitPrice),
          lineTotalMinor: unitPrice,
          imageUrl: monaliza.imageUrl,
        },
      });
    }
  }

  // 7. 3 Unsettled live orders (ready for Admin Orders & creating new settlements)
  const bunny = productLookup.get("bunny-fleece-womens-hoodie")!;
  const jacket = productLookup.get("practical-padded-winter-jacket")!;
  const unsettled = [
    { orderNumber: "BS-1001", waybill: "117001", govCode: "SHR", area: "الزقازيق", status: "PENDING" as ShipmentStatus, product: monaliza, qty: 3, sub: 70000, ship: 5000, notes: "طلب جديد — باقة 3 قطع" },
    { orderNumber: "BS-1002", waybill: "117002", govCode: "CAI", area: "التجمع الخامس", status: "CONFIRMED" as ShipmentStatus, product: bunny, qty: 2, sub: 74000, ship: 7500, notes: "تم التأكيد هاتفياً" },
    { orderNumber: "BS-1003", waybill: "117003", govCode: "GIZ", area: "الشيخ زايد", status: "DELIVERED" as ShipmentStatus, product: jacket, qty: 1, sub: 89000, ship: 7500, notes: "جاهز للتسوية المالية" },
  ];

  for (const u of unsettled) {
    const gov = govMap.get(u.govCode)!;
    const order = await prisma.order.upsert({
      where: { orderNumber: u.orderNumber },
      update: {},
      create: {
        orderNumber: u.orderNumber,
        userId: customer.id,
        waybillNumber: u.waybill,
        recipientName: customer.name,
        recipientPhone: customer.phone,
        governorateId: gov.id,
        governorateNameAr: gov.nameAr,
        areaCity: u.area,
        addressLine: `${u.area} — ${gov.nameAr}`,
        shippingPayer: "RECIPIENT",
        shipmentStatus: u.status,
        subtotalMinor: u.sub,
        discountMinor: 0,
        entryTotalMinor: u.sub + u.ship,
        collectedTotalMinor: u.sub + u.ship,
        shippingFeeMinor: u.ship,
        paymentMethod: "COD",
        adminNotes: u.notes,
        createdAt: new Date(),
      },
    });
    const itemCount = await prisma.orderItem.count({ where: { orderId: order.id } });
    if (itemCount === 0) {
      const unitPrice = Math.round(u.sub / u.qty);
      await prisma.orderItem.create({
        data: {
          orderId: order.id,
          productId: u.product.id,
          titleAr: u.product.titleAr,
          titleEn: u.product.titleEn,
          size: "XL",
          colorNameAr: "أساسي",
          quantity: u.qty,
          unitPriceMinor: unitPrice,
          unitCostMinor: u.product.costPriceMinor,
          lineTotalMinor: u.sub,
          imageUrl: u.product.imageUrl,
        },
      });
    }
  }

  // 8. SiteSetting CMS defaults
  for (const section of Object.keys(SETTING_KEY_META) as Array<keyof typeof SETTING_KEY_META>) {
    const meta = SETTING_KEY_META[section];
    await prisma.siteSetting.upsert({
      where: { key: meta.key },
      update: {},
      create: {
        key: meta.key,
        group: meta.group,
        valueJson: DEFAULT_SITE_SETTINGS[section] as object,
      },
    });
  }

  console.log("Seed completed successfully! PaymentRecord #4494 net verified = 8,365.00 EGP.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
