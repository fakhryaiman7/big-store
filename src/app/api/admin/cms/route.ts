import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminApi } from "@/lib/auth";
import {
  CONTACT_SETTING_KEYS,
  getSiteSettings,
  revalidateStorefront,
  SETTING_KEY_META,
  type AllSiteSettings,
} from "@/lib/cms";
import { sanitizeSafeHref } from "@/lib/format";

const cmsUpdateSchema = z.object({
  section: z.enum(["brand", "announcement", "hero", "promoBanner", "contact", "footer", "invoice", "sizeGuide"]),
  value: z.record(z.string(), z.unknown()),
});

function sanitizeCmsUrls(value: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "string" && (k.endsWith("Href") || k.endsWith("Url")) && v.trim() !== "") {
      out[k] = sanitizeSafeHref(v, "/");
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function GET() {
  const { error } = await requireAdminApi();
  if (error) return error;
  const settings = await getSiteSettings();
  return NextResponse.json({ settings });
}

export async function PUT(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = cmsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "بيانات الإعدادات غير صالحة" }, { status: 400 });
  }

  const section = parsed.data.section as keyof AllSiteSettings;
  const meta = SETTING_KEY_META[section];
  const sanitized = sanitizeCmsUrls(parsed.data.value);
  if (section === "contact") {
    const rawPixel = typeof sanitized.metaPixelId === "string" ? sanitized.metaPixelId.trim() : "";
    if (rawPixel && !/^\d{5,25}$/.test(rawPixel)) {
      return NextResponse.json(
        { error: "معرّف Meta Pixel يجب أن يتكون من أرقام فقط (5 إلى 25 رقماً)" },
        { status: 400 }
      );
    }
    if ("metaPixelId" in sanitized) {
      sanitized.metaPixelId = rawPixel;
    }
  }
  const valueToSave =
    section === "contact"
      ? Object.fromEntries(
          CONTACT_SETTING_KEYS.filter((k) => k in sanitized).map((k) => [k, sanitized[k]])
        )
      : sanitized;

  await prisma.siteSetting.upsert({
    where: { key: meta.key },
    update: { group: meta.group, valueJson: valueToSave as object },
    create: { key: meta.key, group: meta.group, valueJson: valueToSave as object },
  });

  revalidateStorefront();
  const settings = await getSiteSettings();
  return NextResponse.json({ ok: true, settings });
}
