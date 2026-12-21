"use client";
import { createContext, useState, useEffect, useContext, useCallback, type ReactNode } from "react";
import { translations, type Language, type Translations } from "@/lib/i18n";
const LanguageContext = createContext<{
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
} | null>(null);
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, update] = useState<Language>("en");
  const setLanguage = useCallback((lang: Language) => {
    document.documentElement.lang = lang;
    update(lang);
    try {
      localStorage.setItem("cg-lang", lang);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      if (localStorage.getItem("cg-lang") === "so") setLanguage("so");
    } catch {}
  }, [setLanguage]);
  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: translations[language] as Translations }}>
      {children}
    </LanguageContext.Provider>
  );
}
export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw Error("Language provider missing");
  return ctx;
}
