import { prisma } from "@/lib/prisma";
import CategoriesManagerClient from "@/components/admin/CategoriesManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return <CategoriesManagerClient initial={categories} />;
}
