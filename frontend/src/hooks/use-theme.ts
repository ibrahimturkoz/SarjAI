import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "sarjai-theme";

function readInitialTheme(): boolean {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved === "dark";
  } catch {
    // Depolama kapalıysa sistem tercihi kullanılır.
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function useTheme(): { darkMode: boolean; toggleTheme: () => void } {
  const [darkMode, setDarkMode] = useState<boolean>(readInitialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const toggleTheme = useCallback((): void => {
    const next = !darkMode;
    setDarkMode(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Tercih kaydedilemese de tema bu oturumda uygulanır.
    }
  }, [darkMode]);

  return { darkMode, toggleTheme };
}
