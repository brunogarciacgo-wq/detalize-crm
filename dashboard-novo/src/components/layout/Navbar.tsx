import { Bell, Search, Sun, Moon, Menu } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "../../hooks/useTheme";
import PortalNotificationsBell from "../PortalNotificationsBell";

interface NavbarProps {
  title: string;
  subtitle?: string;
  onMenuToggle?: () => void;
}

export default function Navbar({ title, subtitle, onMenuToggle }: NavbarProps) {
  const { isDark, toggle } = useTheme();

  const bg = isDark ? "rgba(4,4,4,0.88)" : "rgba(248,248,244,0.92)";
  const border = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
  const titleColor = isDark ? "#fff" : "#0a0a0a";
  const subtitleColor = isDark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.4)";
  const btnBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)";
  const btnBorder = isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.09)";
  const iconColor = isDark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.45)";
  const searchText = isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.3)";
  const kbdBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";

  return (
    <header
      className="sticky top-0 z-20 flex items-center justify-between px-6 py-4"
      style={{
        background: bg,
        backdropFilter: "blur(20px)",
        borderBottom: `1px solid ${border}`,
        transition: "background 0.3s, border-color 0.3s",
      }}
    >
      {/* Left: hamburger + page title */}
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <button
            onClick={onMenuToggle}
            className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors"
            style={{ background: btnBg, border: `1px solid ${btnBorder}` }}
          >
            <Menu className="w-5 h-5" style={{ color: iconColor }} />
          </button>
        )}
        <div>
        <h1
          className="text-lg font-black"
          style={{ fontFamily: "'Space Grotesk', sans-serif", color: titleColor, transition: "color 0.3s" }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs mt-0.5" style={{ color: subtitleColor, transition: "color 0.3s" }}>
            {subtitle}
          </p>
        )}
        </div>
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-2">
        {/* Search */}
        <div
          className="hidden md:flex items-center gap-2 px-3 py-2 rounded-lg"
          style={{
            background: btnBg,
            border: `1px solid ${btnBorder}`,
            transition: "background 0.3s, border-color 0.3s",
          }}
        >
          <Search className="w-3.5 h-3.5" style={{ color: searchText }} />
          <span className="text-xs" style={{ color: searchText, fontFamily: "'Inter', sans-serif" }}>
            Buscar...
          </span>
          <kbd
            className="text-xs px-1.5 py-0.5 rounded"
            style={{ background: kbdBg, color: searchText, fontFamily: "monospace" }}
          >
            Ctrl+K
          </kbd>
        </div>

        {/* Theme toggle */}
        <motion.button
          onClick={toggle}
          whileTap={{ scale: 0.9 }}
          className="relative w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden"
          style={{
            background: isDark ? "rgba(255,240,0,0.08)" : "rgba(0,0,0,0.05)",
            border: `1px solid ${isDark ? "rgba(255,240,0,0.2)" : "rgba(0,0,0,0.1)"}`,
            transition: "background 0.3s, border-color 0.3s",
          }}
          title={isDark ? "Modo claro" : "Modo escuro"}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isDark ? (
              <motion.span
                key="sun"
                initial={{ opacity: 0, rotate: -30, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 30, scale: 0.7 }}
                transition={{ duration: 0.2 }}
              >
                <Sun className="w-4 h-4" style={{ color: "#fff000" }} />
              </motion.span>
            ) : (
              <motion.span
                key="moon"
                initial={{ opacity: 0, rotate: 30, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: -30, scale: 0.7 }}
                transition={{ duration: 0.2 }}
              >
                <Moon className="w-4 h-4" style={{ color: "#0a0a0a" }} />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        {/* Notification bell */}
        <PortalNotificationsBell isDark={isDark} btnBg={btnBg} btnBorder={btnBorder} iconColor={iconColor} />

        {/* User avatar */}
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer"
          style={{ background: "#fff000", color: "#040404" }}
        >
          A
        </div>
      </div>
    </header>
  );
}
