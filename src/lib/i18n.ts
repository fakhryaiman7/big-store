import { cookies } from "next/headers";
import type { Locale } from "./format";
export { UI_DICT } from "./dict";

export async function getLocale(): Promise<Locale> {
  try {
    const cookieStore = await cookies();
    const val = cookieStore.get("bs_locale")?.value;
    return val === "en" ? "en" : "ar";
  } catch {
    return "ar";
  }
}
