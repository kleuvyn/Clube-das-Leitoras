import { Sun, Moon, Sparkles } from "lucide-react";

export const THEMES = {
  light: {
    primary: "#2E6F73",
    bg: "#F2FAF9",
    text: "#122D34",
    card: "#FFFFFF",
    name: "Aqua",
    icon: Sun,
  },
  dark: {
    primary: "#2E6F73",
    bg: "#F2FAF9",
    text: "#122D34",
    card: "#FFFFFF",
    name: "Aqua",
    icon: Moon,
  },
  purple: {
    primary: "#2E6F73",
    bg: "#F2FAF9",
    text: "#122D34",
    card: "#FFFFFF",
    name: "Aqua",
    icon: Sparkles,
  },
} as const;

export type ThemeKey = keyof typeof THEMES;
