import { PrismaClient } from "@prisma/client";

interface CosmeticsSeedItem {
  slug: string;
  sku: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  stock: number;
  costPriceMinor: number;
}

const COSMETICS_ITEMS: CosmeticsSeedItem[] = [
  {
    slug: "cos-001-cleopatra-rose-water-250ml",
    sku: "COS-001",
    titleAr: "كليوباترا ماء ورد سبراي 250 مل",
    titleEn: "Cleopatra Rose Water Spray 250ml",
    descriptionAr: "سبراي ماء ورد طبيعي لإنعاش وترطيب البشرة يومياً.",
    descriptionEn: "Refreshing rose water spray for daily skin hydration and toning.",
    stock: 2,
    costPriceMinor: 3500,
  },
  {
    slug: "cos-002-elvive-hyaluron-shampoo-600ml",
    sku: "COS-002",
    titleAr: "إلفيف شامبو هيالورونيك 600 مل",
    titleEn: "Elvive Hyaluron Moisture Shampoo 600ml",
    descriptionAr: "شامبو غني بحمض الهيالورونيك لترطيب الشعر الجاف وزيادة نعومته.",
    descriptionEn: "Hyaluronic acid shampoo that deeply hydrates dry hair without weighing it down.",
    stock: 1,
    costPriceMinor: 19500,
  },
  {
    slug: "cos-003-dove-shampoo-conditioner-set",
    sku: "COS-003",
    titleAr: "دوف عرض شامبو 350 مل + بلسم 350 مل",
    titleEn: "Dove Shampoo 350ml + Conditioner 350ml Set",
    descriptionAr: "عرض متكامل من دوف شامبو وبلسم لتغذية الشعر وحمايته من التقصف.",
    descriptionEn: "Complete Dove shampoo and conditioner duo for nourished, smooth hair.",
    stock: 1,
    costPriceMinor: 23000,
  },
  {
    slug: "cos-004-dorco-green-razors-10pcs",
    sku: "COS-004",
    titleAr: "دوركو كيس ماكينات حلاقة أخضر 10 قطع",
    titleEn: "Dorco Green Disposable Razors Pack (10 pcs)",
    descriptionAr: "عبوة اقتصادية تحتوي على 10 ماكينات حلاقة دوركو عملية للاستخدام اليومي.",
    descriptionEn: "Value pack of 10 Dorco disposable razors for a clean, easy shave.",
    stock: 3,
    costPriceMinor: 2400,
  },
  {
    slug: "cos-005-doush-shower-gel-1800ml",
    sku: "COS-005",
    titleAr: "دوش شاور جل نسيم عطري 1800 مل",
    titleEn: "Doush Aromatic Breeze Shower Gel 1800ml",
    descriptionAr: "شاور جل بحجم عائلي كبير 1800 مل برائحة منعشة وتنظيف لطيف للبشرة.",
    descriptionEn: "Family-size 1800ml shower gel with a fresh aromatic scent for gentle cleansing.",
    stock: 1,
    costPriceMinor: 13000,
  },
  {
    slug: "cos-006-eva-optimum-body-lotion-berry-370ml",
    sku: "COS-006",
    titleAr: "إيفا أوبتيمم لوشن للجسم برائحة التوت 370 مل",
    titleEn: "Eva Optimum Body Lotion Berry 370ml",
    descriptionAr: "لوشن مرطب سريع الامتصاص برائحة التوت يترك البشرة ناعمة وعطرة.",
    descriptionEn: "Fast-absorbing berry-scented body lotion for soft, hydrated skin.",
    stock: 3,
    costPriceMinor: 12500,
  },
  {
    slug: "cos-007-eva-hand-cream-60ml",
    sku: "COS-007",
    titleAr: "إيفا كريم اليدين للترطيب الفعال 60 مل",
    titleEn: "Eva Intensive Moisturizing Hand Cream 60ml",
    descriptionAr: "كريم يدين مركز لترطيب وحماية اليدين الجافتين طوال اليوم.",
    descriptionEn: "Concentrated hand cream for intensive hydration and protection against dryness.",
    stock: 1,
    costPriceMinor: 5500,
  },
  {
    slug: "cos-008-eva-cracked-heel-cream-60ml",
    sku: "COS-008",
    titleAr: "إيفا كريم تشققات الكعبين 60 مل",
    titleEn: "Eva Cracked Heel Repair Cream 60ml",
    descriptionAr: "كريم فعال لعلاج وترطيب تشققات الكعبين والخشونة بسرعة.",
    descriptionEn: "Targeted repair cream that softens rough skin and heals cracked heels.",
    stock: 4,
    costPriceMinor: 5800,
  },
  {
    slug: "cos-009-avona-rose-water-mist-290g",
    sku: "COS-009",
    titleAr: "أفونا ماء ورد بخاخ 290 جم",
    titleEn: "Avona Rose Water Mist 290g",
    descriptionAr: "بخاخ ماء ورد ناعم لإزالة الإرهاق وإنعاش البشرة في أي وقت.",
    descriptionEn: "Gentle rose water mist spray to refresh and soothe skin anytime.",
    stock: 2,
    costPriceMinor: 2000,
  },
  {
    slug: "cos-010-eva-optimum-berry-conditioner-350ml",
    sku: "COS-010",
    titleAr: "إيفا أوبتيمم كير ريسبي بلسم بالتوت 350 مل",
    titleEn: "Eva Optimum Care Recipe Berry Conditioner 350ml",
    descriptionAr: "بلسم مغذي برائحة التوت لفك تشابك الشعر ومنحه لمعاناً ونعومة.",
    descriptionEn: "Nourishing berry-scented conditioner that detangles and adds shine.",
    stock: 2,
    costPriceMinor: 8000,
  },
  {
    slug: "cos-011-hr-company-metal-tweezers",
    sku: "COS-011",
    titleAr: "ملقاط اتش ار كومباني بصمة معدن",
    titleEn: "HR Company Metal Precision Tweezers",
    descriptionAr: "ملقاط معدن متين بقبضة ثابتة ودقة عالية للعناية اليومية.",
    descriptionEn: "Durable metal tweezers with a textured grip for precise grooming.",
    stock: 1,
    costPriceMinor: 2000,
  },
  {
    slug: "cos-012-anina-microfiber-hair-towel-4061",
    sku: "COS-012",
    titleAr: "أنينا فوطة مايكروفايبر فيونكة للشعر 4061",
    titleEn: "Anina Microfiber Hair Towel Wrap 4061",
    descriptionAr: "فوطة شعر مايكروفايبر فائقة الامتصاص بتصميم فيونكة لتجفيف لطيف وسريع.",
    descriptionEn: "Ultra-absorbent bow microfiber towel wrap for gentle, quick hair drying.",
    stock: 2,
    costPriceMinor: 3000,
  },
  {
    slug: "cos-013-valin-4in1-hair-care-set",
    sku: "COS-013",
    titleAr: "فالين مجموعة العناية بالشعر الجاف والتالف 4×1",
    titleEn: "Valin 4-in-1 Dry & Damaged Hair Care Set",
    descriptionAr: "روتين متكامل 4 قطع لإصلاح وترطيب وتغذية الشعر الجاف والتالف.",
    descriptionEn: "Complete 4-piece hair care set designed to repair and nourish dry, damaged hair.",
    stock: 2,
    costPriceMinor: 38000,
  },
  {
    slug: "cos-014-eva-natural-glow-cream-wash-set",
    sku: "COS-014",
    titleAr: "إيفا ناتشورال جلو عرض كريم نهاري + غسول",
    titleEn: "Eva Natural Glow Day Cream + Face Wash Set",
    descriptionAr: "ثنائي إيفا ناتشورال جلو لتنظيف البشرة وتفتيحها وإشراقتها اليومية.",
    descriptionEn: "Eva Natural Glow duo combining daily face wash and brightening day cream.",
    stock: 2,
    costPriceMinor: 8000,
  },
  {
    slug: "cos-015-eva-optimum-berry-shampoo-600ml",
    sku: "COS-015",
    titleAr: "إيفا أوبتيمم كير ريسبي شامبو بالتوت 600 مل",
    titleEn: "Eva Optimum Care Recipe Berry Shampoo 600ml",
    descriptionAr: "شامبو مغذي برائحة التوت ينظف الشعر بلطف ويمنحه حيوية ونعومة.",
    descriptionEn: "Nourishing berry shampoo for gentle cleansing and vibrant, soft hair.",
    stock: 1,
    costPriceMinor: 12500,
  },
  {
    slug: "cos-016-starky-vitamin-e-hair-serum-50ml",
    sku: "COS-016",
    titleAr: "ستاركي سيروم شعر بفيتامين E 50 مل",
    titleEn: "Starky Vitamin E Hair Serum 50ml",
    descriptionAr: "سيروم خفيف بفيتامين E لتقليل الهيشان وحماية الأطراف وإضفاء لمعان.",
    descriptionEn: "Lightweight Vitamin E serum that tames frizz, protects ends, and boosts shine.",
    stock: 2,
    costPriceMinor: 9000,
  },
  {
    slug: "cos-017-headway-skin-glycerin-100ml",
    sku: "COS-017",
    titleAr: "هيدواي جليسرين للبشرة 100 مل",
    titleEn: "Headway Skin Glycerin 100ml",
    descriptionAr: "جليسرين نقي لترطيب البشرة الجافة والمحافظة على نعومتها.",
    descriptionEn: "Pure glycerin for deep skin moisture and lasting softness.",
    stock: 2,
    costPriceMinor: 2000,
  },
  {
    slug: "cos-018-farida-moonlight-shower-gel-650ml",
    sku: "COS-018",
    titleAr: "فريدة شاور جل مون لايت 650 مل",
    titleEn: "Farida Moonlight Shower Gel 650ml",
    descriptionAr: "شاور جل بعطر مون لايت المميز لرغوة غنية وانتعاش يدوم.",
    descriptionEn: "Moonlight-scented shower gel offering rich lather and lasting freshness.",
    stock: 2,
    costPriceMinor: 7700,
  },
  {
    slug: "cos-019-555-eau-de-cologne-130ml",
    sku: "COS-019",
    titleAr: "خمس خمسات كولونيا سبراي 130 مل",
    titleEn: "555 Eau de Cologne Spray 130ml",
    descriptionAr: "كولونيا خمس خمسات الكلاسيكية المنعشة بعبوة سبراي عملية 130 مل.",
    descriptionEn: "Classic refreshing 555 Eau de Cologne in a convenient 130ml spray bottle.",
    stock: 1,
    costPriceMinor: 3500,
  },
  {
    slug: "cos-020-active-man-shaving-foam-200ml",
    sku: "COS-020",
    titleAr: "أكتيف مان فوم حلاقة 200 مل",
    titleEn: "Active Man Shaving Foam 200ml",
    descriptionAr: "رغوة حلاقة كثيفة تنعم الشعر وتحمي البشرة من التهيج.",
    descriptionEn: "Rich shaving foam that softens bristles and helps protect skin from irritation.",
    stock: 1,
    costPriceMinor: 3500,
  },
  {
    slug: "cos-021-pepito-loofah-sponge-set",
    sku: "COS-021",
    titleAr: "بيبيتو لوف شاور (1 قطعة + إسفنج)",
    titleEn: "Pepito Bath Loofah + Sponge Set",
    descriptionAr: "طقم استحمام عملي يضم لوفة شاور مع إسفنجة ناعمة لتنظيف مثالي.",
    descriptionEn: "Practical bath duo featuring a shower loofah and soft bath sponge.",
    stock: 2,
    costPriceMinor: 2500,
  },
  {
    slug: "cos-022-desorde-lip-balm-10ml",
    sku: "COS-022",
    titleAr: "ديزوردي ليب بالم مرطب شفاه أنبوبة 10 مل",
    titleEn: "Desorde Lip Balm Tube 10ml",
    descriptionAr: "مرطب شفاه في أنبوبة عملية لحماية الشفاه من الجفاف والتشقق.",
    descriptionEn: "Hydrating lip balm tube that soothes and protects against dry, chapped lips.",
    stock: 2,
    costPriceMinor: 3500,
  },
  {
    slug: "cos-023-indian-herbs-clove-7seeds-oil-280ml",
    sku: "COS-023",
    titleAr: "أعشاب الهند زيت القرنفل و7 بذور 280 مل",
    titleEn: "Indian Herbs Clove & 7 Seeds Hair Oil 280ml",
    descriptionAr: "زيت شعر طبيعي بخلاصة القرنفل و7 بذور لتقوية الجذور وتغذية الشعر.",
    descriptionEn: "Herbal hair oil infused with clove and 7 seeds to nourish and strengthen roots.",
    stock: 1,
    costPriceMinor: 11500,
  },
  {
    slug: "cos-024-indian-herbs-rosemary-7seeds-oil-280ml",
    sku: "COS-024",
    titleAr: "أعشاب الهند زيت إكليل الجبل و7 بذور 280 مل",
    titleEn: "Indian Herbs Rosemary & 7 Seeds Hair Oil 280ml",
    descriptionAr: "زيت طبيعي بإكليل الجبل و7 بذور لدعم كثافة الشعر ونعومته.",
    descriptionEn: "Rosemary and 7-seed hair oil formulated to support fuller, healthier hair.",
    stock: 1,
    costPriceMinor: 11500,
  },
  {
    slug: "cos-025-worood-body-splash-250ml-2pcs",
    sku: "COS-025",
    titleAr: "ورود بدي سبلاش 250 مل (عرض 2 قطعة)",
    titleEn: "Worood Body Splash 250ml (2-Piece Offer)",
    descriptionAr: "عرض قطعتين بدي سبلاش معطر للجسم 250 مل لانتعاش وعطر يدوم.",
    descriptionEn: "2-piece offer of 250ml body splash for long-lasting floral freshness.",
    stock: 2,
    costPriceMinor: 20000,
  },
];

async function main() {
  // Pre-flight assertions
  if (COSMETICS_ITEMS.length !== 25) {
    throw new Error(`Expected 25 items, got ${COSMETICS_ITEMS.length}`);
  }
  const slugs = new Set(COSMETICS_ITEMS.map((i) => i.slug));
  const skus = new Set(COSMETICS_ITEMS.map((i) => i.sku));
  if (slugs.size !== 25 || skus.size !== 25) {
    throw new Error("Duplicate slug or SKU detected in COSMETICS_ITEMS");
  }
  const expectedUnits = COSMETICS_ITEMS.reduce((acc, i) => acc + i.stock, 0);
  const expectedValueMinor = COSMETICS_ITEMS.reduce(
    (acc, i) => acc + i.stock * i.costPriceMinor,
    0
  );
  if (expectedUnits !== 44 || expectedValueMinor !== 387800) {
    throw new Error(
      `Receipt totals mismatch: units=${expectedUnits} (expected 44), valueMinor=${expectedValueMinor} (expected 387800)`
    );
  }

  const prisma = new PrismaClient();
  try {
    const cosmetics = await prisma.category.findUnique({
      where: { slug: "cosmetics" },
      select: { id: true, slug: true, nameAr: true },
    });
    if (!cosmetics) {
      throw new Error('Category "cosmetics" not found in database.');
    }

    let createdCount = 0;
    let updatedCount = 0;

    for (let idx = 0; idx < COSMETICS_ITEMS.length; idx++) {
      const item = COSMETICS_ITEMS[idx];
      const existing = await prisma.product.findUnique({
        where: { slug: item.slug },
        select: { id: true },
      });

      const product = await prisma.product.upsert({
        where: { slug: item.slug },
        create: {
          slug: item.slug,
          categoryId: cosmetics.id,
          titleAr: item.titleAr,
          titleEn: item.titleEn,
          descriptionAr: item.descriptionAr,
          descriptionEn: item.descriptionEn,
          priceMinor: 0,
          costPriceMinor: item.costPriceMinor,
          isFeatured: false,
          isOnOffer: false,
          isActive: false,
          sortOrder: idx + 1,
        },
        update: {
          categoryId: cosmetics.id,
          titleAr: item.titleAr,
          titleEn: item.titleEn,
          descriptionAr: item.descriptionAr,
          descriptionEn: item.descriptionEn,
          costPriceMinor: item.costPriceMinor,
          sortOrder: idx + 1,
        },
        select: { id: true },
      });

      if (existing) {
        updatedCount += 1;
      } else {
        createdCount += 1;
      }

      await prisma.productVariant.upsert({
        where: { sku: item.sku },
        create: {
          productId: product.id,
          sku: item.sku,
          size: "ONE_SIZE",
          colorNameAr: "قياسي",
          colorNameEn: "Standard",
          colorHex: "#D6C3A5",
          stock: item.stock,
          costPriceMinor: item.costPriceMinor,
          priceMinor: null,
        },
        update: {
          productId: product.id,
          size: "ONE_SIZE",
          colorNameAr: "قياسي",
          colorNameEn: "Standard",
          colorHex: "#D6C3A5",
          stock: item.stock,
          costPriceMinor: item.costPriceMinor,
        },
      });
    }

    const [cosmeticsProducts, otherProductsCount] = await Promise.all([
      prisma.product.findMany({
        where: { categoryId: cosmetics.id },
        select: {
          id: true,
          slug: true,
          isActive: true,
          priceMinor: true,
          variants: { select: { stock: true, costPriceMinor: true } },
        },
      }),
      prisma.product.count({ where: { categoryId: { not: cosmetics.id } } }),
    ]);

    const activeCosmeticsCount = cosmeticsProducts.filter((p) => p.isActive).length;
    let totalUnits = 0;
    let totalValueMinor = 0;
    for (const p of cosmeticsProducts) {
      for (const v of p.variants) {
        totalUnits += v.stock;
        totalValueMinor += v.stock * (v.costPriceMinor ?? 0);
      }
    }

    console.log(
      JSON.stringify(
        {
          createdCount,
          updatedCount,
          cosmeticsProductsCount: cosmeticsProducts.length,
          activeCosmeticsCount,
          totalCosmeticsUnits: totalUnits,
          totalCosmeticsWholesaleValueEgp: totalValueMinor / 100,
          otherProductsUntouched: otherProductsCount,
        },
        null,
        2
      )
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("SEED FAILED:", err);
  process.exit(1);
});
