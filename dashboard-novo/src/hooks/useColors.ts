import { useTheme } from "./useTheme";

export function useColors() {
  const { isDark, toggle } = useTheme();
  return {
    isDark,
    toggle,
    // Text
    textPrimary:   isDark ? "#ffffff"                    : "#0a0a0a",
    textSecondary: isDark ? "rgba(255,255,255,0.55)"     : "rgba(0,0,0,0.55)",
    textMuted:     isDark ? "rgba(255,255,255,0.32)"     : "rgba(0,0,0,0.38)",
    textDim:       isDark ? "rgba(255,255,255,0.18)"     : "rgba(0,0,0,0.28)",
    // Surfaces
    pageBg:        isDark ? "#040404"                    : "#f0f0ea",
    cardBg:        isDark ? "rgba(255,255,255,0.028)"    : "#ffffff",
    cardBorder:    isDark ? "rgba(255,255,255,0.07)"     : "rgba(0,0,0,0.07)",
    cardShadow:    isDark
      ? "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)"
      : "0 1px 0 rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.08)",
    // Dividers & rows
    dividerColor:  isDark ? "rgba(255,255,255,0.07)"     : "rgba(0,0,0,0.07)",
    rowHover:      isDark ? "rgba(255,255,255,0.035)"    : "rgba(0,0,0,0.025)",
    inputBg:       isDark ? "rgba(255,255,255,0.04)"     : "rgba(0,0,0,0.04)",
    inputBorder:   isDark ? "rgba(255,255,255,0.08)"     : "rgba(0,0,0,0.09)",
    // Accent (yellow)
    accent:        isDark ? "#fff000"                    : "#b89a00",
    accentDim:     isDark ? "rgba(255,240,0,0.1)"        : "rgba(200,170,0,0.12)",
    accentBorder:  isDark ? "rgba(255,240,0,0.18)"       : "rgba(200,170,0,0.28)",
    // Icon bg
    iconBg:        isDark ? "rgba(255,240,0,0.08)"       : "rgba(255,200,0,0.12)",
    iconBorder:    isDark ? "rgba(255,240,0,0.14)"       : "rgba(255,200,0,0.22)",
    // Avatars
    avatarBg:      isDark ? "rgba(255,240,0,0.1)"        : "rgba(255,200,0,0.14)",
  };
}
