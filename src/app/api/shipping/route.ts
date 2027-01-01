import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const governorates = await prisma.shippingGovernorate.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { nameAr: "asc" }],
  });
  return NextResponse.json({ governorates });
}
