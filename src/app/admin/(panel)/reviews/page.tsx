import { prisma } from "@/lib/prisma";
import ReviewsManagerClient from "@/components/admin/ReviewsManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const [reviews, products] = await Promise.all([
    prisma.review.findMany({
      orderBy: [{ isApproved: "asc" }, { createdAt: "desc" }],
      include: { product: { select: { id: true, titleAr: true, slug: true } } },
      take: 200,
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }],
      select: { id: true, titleAr: true },
    }),
  ]);

  return (
    <ReviewsManagerClient
      initialReviews={reviews.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
      products={products}
    />
  );
}
