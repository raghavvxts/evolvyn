"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { appearanceKey, parseAppearance, type Appearance } from "./theme";
type ThemeState = {
  appearance: Appearance;
  resolved: "light" | "dark";
  choose: (appearance: Appearance) => void;
};
const ThemeContext = createContext<ThemeState | null>(null);
function apply(mode: Appearance) {
  const resolved =
    mode === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : mode;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.appearance = mode;
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) => {
      meta.content = resolved === "dark" ? "#151517" : "#f5f4f1";
    });
  return resolved;
}
export function AppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [appearance, setAppearance] = useState<Appearance>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");
  const choose = useCallback((mode: Appearance) => {
    setAppearance(mode);
    setResolved(apply(mode));
    try {
      if (mode === "system") localStorage.removeItem(appearanceKey);
      else localStorage.setItem(appearanceKey, mode);
    } catch {
      /* Appearance still works in memory when browser storage is unavailable. */
    }
  }, []);
  useEffect(() => {
    let mode: Appearance = "system";
    try {
      mode = parseAppearance(localStorage.getItem(appearanceKey));
    } catch {
      /* System appearance is the safe fallback when storage is unavailable. */
    }
    setAppearance(mode);
    setResolved(apply(mode));
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const systemChanged = () => {
      if (document.documentElement.dataset.appearance === "system")
        setResolved(apply("system"));
    };
    const storageChanged = (event: StorageEvent) => {
      if (event.key !== appearanceKey && event.key !== null) return;
      const next = parseAppearance(event.newValue);
      setAppearance(next);
      setResolved(apply(next));
    };
    media.addEventListener("change", systemChanged);
    window.addEventListener("storage", storageChanged);
    return () => {
      media.removeEventListener("change", systemChanged);
      window.removeEventListener("storage", storageChanged);
    };
  }, []);
  return (
    <ThemeContext.Provider value={{ appearance, resolved, choose }}>
      {children}
    </ThemeContext.Provider>
  );
}
export function useAppearance() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("AppearanceProvider required");
  return context;
}
