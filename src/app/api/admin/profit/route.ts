import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { getProfitReport, normalizeProfitRange } from "@/lib/profit";

export async function GET(req: Request) {
  const { error } = await requireAdminApi();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const range = normalizeProfitRange(searchParams.get("range"));
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const report = await getProfitReport({ range, from, to });
  return NextResponse.json({ report });
}
