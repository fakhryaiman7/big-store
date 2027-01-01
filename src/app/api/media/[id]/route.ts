import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const ALLOWED_MEDIA_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (!ALLOWED_MEDIA_TYPES.has(asset.mimeType)) {
    return new NextResponse("Unsupported Media Type", { status: 415 });
  }
  return new NextResponse(new Uint8Array(asset.data), {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
