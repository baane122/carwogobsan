"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

const bucket = "https://doxqagslabdcakbpppre.supabase.co/storage/v1/object/public/cg-images/";
type Props = Omit<ImageProps, "src" | "unoptimized"> & { src: string; original?: boolean };

// Ask the shop CDN for a responsive copy of uploaded photos. Keep pre-compressed
// local artwork and external links intact, and never rewrite the URL in the cart.
export function CatalogImage({ src, original = false, onError, alt, ...props }: Props) {
  const [retry, setRetry] = useState("");
  const resize = src.startsWith(bucket) && !original && retry !== src;
  return (
    <Image
      {...props}
      key={resize ? "resized" : "direct"}
      src={src}
      alt={alt}
      unoptimized={!resize}
      onError={(event) => {
        // An unavailable transform must not hide an otherwise readable picture.
        if (resize) setRetry(src);
        else onError?.(event);
      }}
    />
  );
}
