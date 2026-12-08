import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

const LanguageContext = createContext(null);
const STORAGE_KEY = "jarvis-as-language";

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "nl", label: "Nederlands" },
];

const NL = {
  "nav.home": "Start",
  "nav.chat": "AI Chat",
  "nav.builder": "PC Builder",
  "nav.compare": "Vergelijken",
  "nav.images": "Beeld AI",
  "nav.models": "3D Modellen",
  "nav.search": "Zoeken",
  "nav.notifications": "Meldingen",
  "nav.settings": "Instellingen",
  "nav.owner": "Owner Portaal",
  "nav.recent": "Recente chats",
  "nav.collapse": "Zijbalk inklappen",
  "nav.expand": "Zijbalk uitklappen",
  "common.signOut": "Uitloggen",
  "common.newChat": "Nieuwe chat",
  "common.send": "Versturen",
  "common.cancel": "Annuleren",
  "common.save": "Opslaan",
  "common.delete": "Verwijderen",
  "common.rename": "Hernoemen",
  "common.loading": "Laden",
  "common.error": "Er ging iets mis",
  "common.upgrade": "Upgrade naar Pro",
  "common.pro": "Pro",
  "common.free": "Free",
  "common.search": "Zoeken",
  "common.close": "Sluiten",
  "home.status": "Systeem online",
  "home.persona": "Persona",
  "home.title": "JARVIS AS 2.0",
  "home.subtitle": "Je persoonlijke AI-besturingssysteem voor gaming, hardware en creatie.",
  "home.placeholder": "Geef JARVIS een opdracht…",
  "home.quickActions": "Snelle acties",
  "home.telemetry": "Systeemtelemetrie",
  "home.mode": "Actieve modus",
  "home.plan": "Abonnement",
  "home.model": "AI-model",
  "home.openConsole": "Open console",
  "chat.title": "AI Chat",
  "chat.empty": "Begin een gesprek. Geschiedenis wordt opgeslagen.",
  "chat.thinking": "AI analyseert…",
  "builder.title": "AI Gaming PC Builder",
  "builder.budget": "Budget",
  "builder.generate": "Bouw mijn PC",
  "compare.title": "Technologie Vergelijking",
  "images.title": "Beeld AI",
  "models.title": "3D Modellen",
  "settings.title": "Instellingen",
  "settings.profile": "Profiel",
  "settings.language": "Taal",
  "settings.aiMode": "AI-modus",
  "settings.subscription": "Abonnement",
  "settings.security": "Beveiliging",
  "settings.notifications": "Meldingen",
  "owner.title": "Owner Dashboard",
};

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState("en");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "nl") setLanguageState(stored);
  }, []);

  const setLanguage = useCallback((next) => {
    setLanguageState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    base44.auth.updateMe({ preferred_language: next }).catch(() => {});
  }, []);

  const t = useCallback(
    (key, fallback) => {
      if (language === "nl" && NL[key]) return NL[key];
      return fallback ?? key;
    },
    [language],
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}
