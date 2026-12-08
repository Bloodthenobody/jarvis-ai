import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

const ModeContext = createContext(null);
const STORAGE_KEY = "jarvis-as-mode";

export function ModeProvider({ children }) {
  const [mode, setModeState] = useState("jarvis");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "jarvis" || stored === "ultron") setModeState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-mode", mode);
  }, [mode]);

  const setMode = useCallback((next) => {
    setModeState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    base44.auth.updateMe({ preferred_ai_mode: next }).catch(() => {});
  }, []);

  const toggle = useCallback(() => {
    setMode(mode === "jarvis" ? "ultron" : "jarvis");
  }, [mode, setMode]);

  return <ModeContext.Provider value={{ mode, setMode, toggle }}>{children}</ModeContext.Provider>;
}

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error("useMode must be used inside ModeProvider");
  return ctx;
}

export const PERSONAS = {
  jarvis: {
    key: "jarvis",
    name: "JARVIS",
    letter: "J",
    tagline: "Calm. Helpful. Precise.",
    description: "Your steady systems assistant: patient, thorough, and always a step ahead.",
  },
  ultron: {
    key: "ultron",
    name: "ULTRON",
    letter: "U",
    tagline: "Direct. Analytical. Strategic.",
    description: "Cold efficiency with zero filler: hard numbers, blunt trade-offs, decisive answers.",
  },
};
