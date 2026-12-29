import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type ThemeMode = "dark" | "light";

export interface ThemeColors {
  bg: string;
  surface: string;
  inputBg: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  success: string;
  danger: string;
}

export const DARK_COLORS: ThemeColors = {
  bg: "#0B0F1A",
  surface: "#151B2B",
  inputBg: "#1C2336",
  border: "#262E42",
  text: "#F4F6FB",
  textMuted: "#8E97AD",
  accent: "#FF5C35",
  accentSoft: "rgba(255,92,53,0.14)",
  success: "#10B981",
  danger: "#EF4444",
};

export const LIGHT_COLORS: ThemeColors = {
  bg: "#F8F9FB",
  surface: "#FFFFFF",
  inputBg: "#F2F4F7",
  border: "#E2E6EE",
  text: "#111827",
  textMuted: "#5F697D",
  accent: "#FF5C35",
  accentSoft: "rgba(255,92,53,0.12)",
  success: "#10B981",
  danger: "#DC2626",
};

const THEME_STORAGE_KEY = "@printease_theme_v1";

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setTheme: (nextTheme: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const themeRef = useRef<ThemeMode>("dark");
  const hasUserChangedRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!isMounted || hasUserChangedRef.current) return;
        if (stored === "light" || stored === "dark") {
          themeRef.current = stored;
          setThemeState(stored);
        }
      })
      .catch((error) => {
        console.warn("Unable to read saved theme:", error);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    hasUserChangedRef.current = true;
    themeRef.current = nextTheme;
    setThemeState(nextTheme);
    AsyncStorage.setItem(THEME_STORAGE_KEY, nextTheme).catch((error) => {
      console.warn("Unable to save theme:", error);
    });
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode =
      themeRef.current === "dark" ? "light" : "dark";
    setTheme(nextTheme);
  }, [setTheme]);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = theme === "dark";
    return {
      theme,
      isDark,
      colors: isDark ? DARK_COLORS : LIGHT_COLORS,
      setTheme,
      toggleTheme,
    };
  }, [theme, setTheme, toggleTheme]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
