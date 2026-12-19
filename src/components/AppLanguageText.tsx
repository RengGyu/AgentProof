"use client";

import { useEffect, useState } from "react";
import { onAppLanguageChange, readAppLanguage, type AppLanguage } from "@/lib/app-language";

/** The app language for a screen: English on the server and the first client render (so they match), then this device's choice as it changes. */
export function useAppLanguage(): AppLanguage {
  const [language, setLanguage] = useState<AppLanguage>("en");
  useEffect(() => {
    setLanguage(readAppLanguage());
    return onAppLanguageChange(setLanguage);
  }, []);
  return language;
}

/** One phrase in the app language, for server-rendered pages. */
export function AppLanguageText({ en, ko }: { en: string; ko: string }) {
  return <>{useAppLanguage() === "ko" ? ko : en}</>;
}

/** Keeps <html lang> on the app language. The server writes "en" so pages stay static and cacheable; the
 *  stored choice exists only on the device, so it is applied after mount and on every change. */
export function DocumentLanguage() {
  const language = useAppLanguage();
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return null;
}
