import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";

const MAX_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const BLOCKED_EXTENSIONS = new Set([
  ".svg",
  ".svgz",
  ".html",
  ".htm",
  ".xhtml",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".php",
  ".phtml",
  ".exe",
  ".sh",
  ".bat",
  ".xml",
]);

function detectImageMimeFromMagicBytes(buf: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

export async function POST(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "ملف غير صالح" }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "يرجى اختيار صورة للرفع" }, { status: 400 });
  }

  const ext = path.extname(file.name || "").toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return NextResponse.json(
      { error: "هذا النوع من الملفات غير مسموح به لأسباب أمنية" },
      { status: 400 }
    );
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "صيغة الملف غير مدعومة. المسموح: JPG, PNG, WebP فقط" },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "حجم الصورة يجب ألا يتجاوز 5 ميجابايت" },
      { status: 400 }
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(buf);
  if (!detectedMime || detectedMime !== file.type) {
    return NextResponse.json(
      { error: "محتوى الملف لا يطابق صيغة صورة صالحة" },
      { status: 400 }
    );
  }

  const asset = await prisma.mediaAsset.create({
    data: {
      filename: path.basename(file.name || "image").slice(0, 120),
      mimeType: detectedMime,
      data: buf,
    },
    select: { id: true },
  });

  return NextResponse.json({ id: asset.id, url: `/api/media/${asset.id}` }, { status: 201 });
}
