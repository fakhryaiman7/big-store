import { prisma } from "@/lib/prisma";
import ProductEditorClient from "@/components/admin/ProductEditorClient";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameAr: true },
  });
  return <ProductEditorClient categories={categories} />;
}
