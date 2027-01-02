"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { calculateProductLinesTotal, type PackTierInput } from "@/lib/pricing";
import { trackMetaEvent } from "@/lib/meta-pixel";

export interface CartItem {
  key: string; // productId::variantId
  productId: string;
  slug: string;
  variantId: string | null;
  titleAr: string;
  titleEn: string;
  size: string;
  colorNameAr: string;
  colorNameEn: string;
  imageUrl: string;
  unitPriceMinor: number;
  basePriceMinor?: number;
  compareAtPriceMinor: number | null;
  quantity: number;
  maxStock: number;
  packTiers: PackTierInput[];
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, "key">) => void;
  updateQty: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  totalCount: number;
  subtotalMinor: number;
  regularTotalMinor: number;
  bundleSavingsMinor: number;
}

const STORAGE_KEY = "bigstore_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items, hydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((incoming: Omit<CartItem, "key">) => {
    trackMetaEvent("AddToCart", {
      content_ids: [incoming.productId],
      content_name: incoming.titleEn || incoming.titleAr,
      content_type: "product",
      value: Number(((incoming.unitPriceMinor * incoming.quantity) / 100).toFixed(2)),
      currency: "EGP",
      num_items: incoming.quantity,
    });
    const key = `${incoming.productId}::${incoming.variantId ?? "base"}`;
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(existing.maxStock || 50, existing.quantity + incoming.quantity);
        return prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i));
      }
      return [...prev, { ...incoming, key }];
    });
    setIsOpen(true);
  }, []);

  const updateQty = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.key === key ? { ...i, quantity: Math.min(i.maxStock || 50, quantity) } : i
      )
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totals = useMemo(() => {
    const byProd = new Map<
      string,
      {
        basePriceMinor: number;
        lines: Array<{ unitPriceMinor: number; quantity: number }>;
        tiers: PackTierInput[];
      }
    >();
    let totalCount = 0;
    let regularTotalMinor = 0;

    for (const item of items) {
      totalCount += item.quantity;
      regularTotalMinor += item.unitPriceMinor * item.quantity;
      const entry = byProd.get(item.productId);
      if (entry) {
        entry.lines.push({ unitPriceMinor: item.unitPriceMinor, quantity: item.quantity });
      } else {
        byProd.set(item.productId, {
          basePriceMinor: item.basePriceMinor ?? item.unitPriceMinor,
          lines: [{ unitPriceMinor: item.unitPriceMinor, quantity: item.quantity }],
          tiers: item.packTiers ?? [],
        });
      }
    }

    let subtotalMinor = 0;
    for (const entry of byProd.values()) {
      subtotalMinor += calculateProductLinesTotal(
        entry.basePriceMinor,
        entry.lines,
        entry.tiers
      ).totalMinor;
    }

    return {
      totalCount,
      subtotalMinor,
      regularTotalMinor,
      bundleSavingsMinor: Math.max(0, regularTotalMinor - subtotalMinor),
    };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        openCart,
        closeCart,
        addItem,
        updateQty,
        removeItem,
        clearCart,
        ...totals,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
