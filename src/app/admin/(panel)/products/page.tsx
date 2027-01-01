import { prisma } from "@/lib/prisma";
import ProductsTableClient from "@/components/admin/ProductsTableClient";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      include: {
        category: { select: { id: true, nameAr: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
        variants: { select: { stock: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, nameAr: true } }),
  ]);

  return <ProductsTableClient initialProducts={products} categories={categories} />;
}
