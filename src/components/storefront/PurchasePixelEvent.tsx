"use client";

import { useEffect } from "react";
import { trackMetaEvent } from "@/lib/meta-pixel";

export default function PurchasePixelEvent({
  orderNumber,
  valueEgp,
  numItems,
}: {
  orderNumber: string;
  valueEgp: number;
  numItems: number;
}) {
  useEffect(() => {
    const key = `bs_px_purchase_${orderNumber}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // ignore storage errors
    }
    trackMetaEvent("Purchase", {
      value: Number(valueEgp.toFixed(2)),
      currency: "EGP",
      num_items: numItems,
      content_type: "product",
      order_id: orderNumber,
    });
  }, [orderNumber, valueEgp, numItems]);

  return null;
}
