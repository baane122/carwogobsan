"use client";
import { createContext, useContext, useEffect, useRef, type MutableRefObject } from "react";
import type { Draft } from "@/lib/whatsapp";

type Source = () => Draft | null;
export const ChatSource = createContext<MutableRefObject<Source | null> | null>(null);

// Keep the bottom WhatsApp tab in sync with the current product, quantity
// or checkout selection. Contact details stay in the form until the user taps.
export function useWhatsAppSource(source: Source) {
  const slot = useContext(ChatSource);
  const current = useRef(source);
  useEffect(() => {
    current.current = source;
  });
  useEffect(() => {
    if (!slot) return;
    const read = () => current.current();
    slot.current = read;
    return () => {
      if (slot.current === read) slot.current = null;
    };
  }, [slot]);
}

export const DraftPreview = createContext<((draft: Draft) => void) | null>(null);
export function useDraftPreview() {
  const preview = useContext(DraftPreview);
  if (!preview) throw new Error("No storefront preview");
  return preview;
}
