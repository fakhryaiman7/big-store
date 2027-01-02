"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { isValidMetaPixelId, trackMetaEvent } from "@/lib/meta-pixel";

export default function MetaPixel({ pixelId }: { pixelId?: string | null }) {
  const pathname = usePathname();
  const initializedRef = useRef<string | null>(null);
  const validId = isValidMetaPixelId(pixelId) ? pixelId.trim() : null;

  useEffect(() => {
    if (!validId) return;

    if (!window.fbq) {
      const fbqFn = function (...args: unknown[]) {
        if (fbqFn.callMethod) {
          fbqFn.callMethod(...args);
        } else {
          fbqFn.queue?.push(args);
        }
      } as NonNullable<Window["fbq"]>;
      fbqFn.queue = [];
      fbqFn.loaded = true;
      fbqFn.version = "2.0";
      window.fbq = fbqFn;
      window._fbq = fbqFn;

      const script = document.createElement("script");
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(script);
    }

    if (initializedRef.current !== validId) {
      window.fbq("init", validId);
      initializedRef.current = validId;
    }

    trackMetaEvent("PageView");
  }, [validId, pathname]);

  return null;
}
