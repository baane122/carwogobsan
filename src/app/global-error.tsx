"use client";

import { useEffect, useState } from "react";

// Remain usable even if the application shell, stylesheet or language provider fails.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [so, setSomali] = useState(false);
  useEffect(() => {
    try {
      setSomali(localStorage.getItem("cg-lang") === "so");
    } catch {}
  }, []);
  return (
    <html lang={so ? "so" : "en"}>
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          color: "#171615",
          background: "#faf7f3",
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
        }}
      >
        <main style={{ margin: "24px", maxWidth: 410, lineHeight: 1.55 }}>
          <strong style={{ color: "#cb0808", letterSpacing: ".12em" }}>CARWO GOBSAN</strong>
          <h1 style={{ fontSize: 34, lineHeight: 1.12, letterSpacing: "-.05em" }}>
            {so ? "Dukaanka ma furmin." : "We couldn’t open the shop."}
          </h1>
          <p>{so ? "Hubi internetka oo isku day mar kale." : "Check your connection and try again."}</p>
          {error.digest && (
            <p style={{ overflowWrap: "anywhere" }}>
              <small>
                {so ? "Tixraac" : "Reference"} · {error.digest}
              </small>
            </p>
          )}
          <button
            onClick={reset}
            style={{
              background: "#d20d0d",
              color: "white",
              padding: "13px 20px",
              border: 0,
              borderRadius: "40px",
              fontSize: 15,
              fontWeight: 650,
              cursor: "pointer",
            }}
          >
            {so ? "Isku day mar kale" : "Try again"}
          </button>
          <a
            href="/"
            style={{ display: "inline-block", color: "#171615", padding: "12px 15px", fontWeight: 600 }}
          >
            {so ? "Hoyga" : "Go home"}
          </a>
        </main>
      </body>
    </html>
  );
}
