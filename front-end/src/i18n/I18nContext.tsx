import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Direction, Language } from "@/types";
import { dictionaries } from "./dictionaries";
import type { TranslationKey } from "./dictionaries";

interface I18nContextValue {
  language: Language;
  direction: Direction;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;
}

const STORAGE_KEY = "attribution.language";

export const I18nContext = createContext<I18nContextValue | null>(null);

function resolveInitialLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "fa" || stored === "en" ? stored : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(resolveInitialLanguage);

  const direction: Direction = language === "fa" ? "rtl" : "ltr";

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [language, direction]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === "en" ? "fa" : "en"));
  }, []);

  const t = useCallback(
    (key: TranslationKey) => dictionaries[language][key] ?? key,
    [language],
  );

  const value = useMemo(
    () => ({ language, direction, setLanguage, toggleLanguage, t }),
    [language, direction, setLanguage, toggleLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
