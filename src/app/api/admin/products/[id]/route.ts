import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/cms";
import { safeSlugify } from "@/lib/format";

const patchSchema = z.object({
  titleAr: z.string().trim().min(2).optional(),
  titleEn: z.string().trim().optional(),
  slug: z.string().trim().optional(),
  categoryId: z.string().min(1).optional(),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  fabricCareAr: z.string().optional().nullable(),
  fabricCareEn: z.string().optional().nullable(),
  priceMinor: z.number().int().min(100).optional(),
  compareAtPriceMinor: z.number().int().min(0).optional().nullable(),
  costPriceMinor: z.number().int().min(0).optional(),
  sizeGuideJson: z
    .array(
      z.object({
        size: z.string().trim().min(1),
        weightAr: z.string().trim().min(1),
        weightEn: z.string().trim().optional().default(""),
      })
    )
    .optional()
    .nullable(),
  isFeatured: z.boolean().optional(),
  isOnOffer: z.boolean().optional(),
  isActive: z.boolean().optional(),
  images: z
    .array(
      z.object({
        url: z.string().min(1),
        altAr: z.string().optional().default(""),
        altEn: z.string().optional().default(""),
        isPrimary: z.boolean().optional().default(false),
      })
    )
    .optional(),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        sku: z.string().trim().min(1),
        size: z.string().trim().min(1),
        colorNameAr: z.string().trim().min(1),
        colorNameEn: z.string().trim().optional().default(""),
        colorHex: z.string().trim().optional().default("#18181B"),
        stock: z.number().int().min(0),
        priceMinor: z.number().int().min(100).optional().nullable(),
        costPriceMinor: z.number().int().min(0).optional().nullable(),
      })
    )
    .optional(),
  packTiers: z
    .array(
      z.object({
        minQuantity: z.number().int().min(2),
        packPriceMinor: z.number().int().min(100),
        labelAr: z.string().trim().min(1),
        labelEn: z.string().trim().optional().default(""),
        isActive: z.boolean().optional().default(true),
      })
    )
    .optional(),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      variants: { orderBy: { sku: "asc" } },
      packTiers: { orderBy: { minQuantity: "asc" } },
    },
  });
  if (!product) return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "بيانات غير صالحة" }, { status: 400 });
  }
  const d = parsed.data;

  if (d.variants) {
    const seenPairs = new Set<string>();
    for (const v of d.variants) {
      const key = `${v.size.trim().toLowerCase()}::${v.colorNameAr.trim().toLowerCase()}`;
      if (seenPairs.has(key)) {
        return NextResponse.json(
          { error: `لا يمكن تكرار نفس اللون (${v.colorNameAr}) داخل نفس المقاس (${v.size})` },
          { status: 400 }
        );
      }
      seenPairs.add(key);
    }
  }

  try {
    const product = await prisma.$transaction(async (tx) => {
      if (d.images) {
        const hasPrimary = d.images.some((i) => i.isPrimary);
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (d.images.length > 0) {
          await tx.productImage.createMany({
            data: d.images.map((img, idx) => ({
              productId: id,
              url: img.url,
              altAr: img.altAr || d.titleAr || "",
              altEn: img.altEn || d.titleEn || "",
              isPrimary: hasPrimary ? img.isPrimary : idx === 0,
              sortOrder: idx,
            })),
          });
        }
      }

      if (d.variants) {
        const existingVariants = await tx.productVariant.findMany({
          where: { productId: id },
          select: { id: true, sku: true },
        });
        const existingIdSet = new Set(existingVariants.map((ev) => ev.id));
        const incomingExistingIds = d.variants
          .map((v) => v.id)
          .filter((vid): vid is string => Boolean(vid && existingIdSet.has(vid)));

        // Delete ONLY variants removed from the product (preserves OrderItem.variantId links on kept variants)
        await tx.productVariant.deleteMany({
          where: {
            productId: id,
            ...(incomingExistingIds.length > 0 ? { id: { notIn: incomingExistingIds } } : {}),
          },
        });

        // Temporarily rename SKUs for existing variants being updated to avoid transient unique collisions
        const existingToUpdate = d.variants.filter(
          (v): v is typeof v & { id: string } => Boolean(v.id && existingIdSet.has(v.id))
        );
        const skuMap = new Map(existingVariants.map((ev) => [ev.id, ev.sku]));
        const stamp = Date.now().toString(36);
        for (let i = 0; i < existingToUpdate.length; i++) {
          const v = existingToUpdate[i];
          if (skuMap.get(v.id) !== v.sku) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: { sku: `__tmp_${stamp}_${i}_${v.id.slice(-6)}` },
            });
          }
        }

        // Update existing variants in-place
        for (const v of existingToUpdate) {
          await tx.productVariant.update({
            where: { id: v.id },
            data: {
              sku: v.sku,
              size: v.size,
              colorNameAr: v.colorNameAr,
              colorNameEn: v.colorNameEn || v.colorNameAr,
              colorHex: v.colorHex || "#18181B",
              stock: v.stock,
              priceMinor: v.priceMinor ?? null,
              costPriceMinor: v.costPriceMinor ?? null,
            },
          });
        }

        // Create newly added variants
        const newVariants = d.variants.filter((v) => !v.id || !existingIdSet.has(v.id));
        for (const v of newVariants) {
          await tx.productVariant.create({
            data: {
              productId: id,
              sku: v.sku,
              size: v.size,
              colorNameAr: v.colorNameAr,
              colorNameEn: v.colorNameEn || v.colorNameAr,
              colorHex: v.colorHex || "#18181B",
              stock: v.stock,
              priceMinor: v.priceMinor ?? null,
              costPriceMinor: v.costPriceMinor ?? null,
            },
          });
        }
      }

      if (d.packTiers) {
        await tx.productPackTier.deleteMany({ where: { productId: id } });
        if (d.packTiers.length > 0) {
          await tx.productPackTier.createMany({
            data: d.packTiers.map((t) => ({
              productId: id,
              minQuantity: t.minQuantity,
              packPriceMinor: t.packPriceMinor,
              labelAr: t.labelAr,
              labelEn: t.labelEn || t.labelAr,
              isActive: t.isActive,
            })),
          });
        }
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(d.titleAr !== undefined ? { titleAr: d.titleAr } : {}),
          ...(d.titleEn !== undefined ? { titleEn: d.titleEn } : {}),
          ...(d.slug !== undefined ? { slug: safeSlugify(d.slug) } : {}),
          ...(d.categoryId !== undefined ? { categoryId: d.categoryId } : {}),
          ...(d.descriptionAr !== undefined ? { descriptionAr: d.descriptionAr } : {}),
          ...(d.descriptionEn !== undefined ? { descriptionEn: d.descriptionEn } : {}),
          ...(d.fabricCareAr !== undefined ? { fabricCareAr: d.fabricCareAr } : {}),
          ...(d.fabricCareEn !== undefined ? { fabricCareEn: d.fabricCareEn } : {}),
          ...(d.priceMinor !== undefined ? { priceMinor: d.priceMinor } : {}),
          ...(d.compareAtPriceMinor !== undefined
            ? { compareAtPriceMinor: d.compareAtPriceMinor && d.compareAtPriceMinor > 0 ? d.compareAtPriceMinor : null }
            : {}),
          ...(d.costPriceMinor !== undefined ? { costPriceMinor: d.costPriceMinor } : {}),
          ...(d.sizeGuideJson !== undefined
            ? { sizeGuideJson: d.sizeGuideJson && d.sizeGuideJson.length > 0 ? d.sizeGuideJson : [] }
            : {}),
          ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
          ...(d.isOnOffer !== undefined ? { isOnOffer: d.isOnOffer } : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
        },
        include: { images: true, variants: true, packTiers: true, category: true },
      });
    });

    revalidateStorefront();
    return NextResponse.json({ product });
  } catch (e) {
    console.error("Update product error:", e);
    return NextResponse.json({ error: "تعذر تحديث المنتج" }, { status: 400 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdminApi();
  if (error) return error;
  const { id } = await params;

  await prisma.product.delete({ where: { id } });
  revalidateStorefront();
  return NextResponse.json({ ok: true });
}
