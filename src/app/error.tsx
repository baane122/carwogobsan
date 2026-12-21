"use client";
import { RefreshCw, Home, WifiOff } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/language-context";
import s from "./info.module.css";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const so = useLanguage().language === "so";
  return (
    <section className={"cg-width " + s.recovery} aria-live="polite">
      <div>
        <WifiOff size={35} strokeWidth={1.65} color="#d20d0d" aria-hidden />
        <h1>{so ? "Boggan ma furmin." : "We couldn’t load this page."}</h1>
        <p>{so ? "Hubi internetka oo isku day mar kale." : "Check your connection and try again."}</p>
        {error.digest && (
          <small>
            {so ? "Tixraac" : "Reference"} · {error.digest}
          </small>
        )}
        <nav>
          <button onClick={reset}>
            <RefreshCw size={17} /> {so ? "Isku day mar kale" : "Try again"}
          </button>
          <Link href="/">
            <Home size={17} />
            {so ? "Hoyga" : "Go home"}
          </Link>
        </nav>
      </div>
    </section>
  );
}
