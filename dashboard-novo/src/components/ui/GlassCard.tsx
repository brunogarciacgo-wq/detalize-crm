import { useState } from "react";
import { motion } from "framer-motion";

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  isDark?: boolean;
  hover?: boolean;
  glow?: boolean;
  padding?: string;
}

export function GlassCard({
  children, className = "", style = {}, isDark = true, hover = false, glow = false, padding,
}: GlassCardProps) {
  const [hovered, setHovered] = useState(false);

  const shadowBase = isDark
    ? "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)"
    : "0 1px 0 rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.05)";
  const shadowHover = isDark
    ? "0 0 0 1px rgba(255,240,0,0.15), 0 8px 40px rgba(0,0,0,0.5), 0 0 30px rgba(255,240,0,0.06)"
    : "0 2px 8px rgba(0,0,0,0.06), 0 12px 32px rgba(0,0,0,0.1), 0 0 0 1px rgba(200,170,0,0.18)";

  return (
    <motion.div
      className={className}
      whileHover={hover ? { y: -3, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } } : undefined}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      style={{
        background: isDark ? "rgba(255,255,255,0.028)" : "#ffffff",
        border: `1px solid ${
          hovered && glow
            ? isDark ? "rgba(255,240,0,0.14)" : "rgba(200,170,0,0.22)"
            : isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)"
        }`,
        borderRadius: 16,
        backdropFilter: isDark ? "blur(24px)" : "none",
        boxShadow: hovered && glow ? shadowHover : shadowBase,
        transition: "background 0.3s, border-color 0.25s, box-shadow 0.3s, transform 0.22s",
        padding,
        ...style,
      }}
    >
      {children}
    </motion.div>
  );
}
