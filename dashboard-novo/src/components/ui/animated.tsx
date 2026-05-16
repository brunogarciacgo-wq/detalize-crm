import { useEffect, useRef, useState, useMemo, type ReactNode, type CSSProperties } from "react";
import { motion, useInView, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

// ─── Stagger container ───────────────────────────────────────────
const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

export const StaggerContainer = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <motion.div
    variants={staggerContainer}
    initial="hidden"
    animate="show"
    className={className}
  >
    {children}
  </motion.div>
);

// ─── Fade-in item (used inside StaggerContainer) ────────────────
const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 20, filter: "blur(4px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] },
  },
};

export const FadeInItem = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <motion.div variants={fadeInUp} className={className}>
    {children}
  </motion.div>
);

// ─── Animated page wrapper ──────────────────────────────────────
export const AnimatedPage = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -8 }}
    transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
    className={className}
  >
    {children}
  </motion.div>
);

// ─── Glow card (hover-reactive gradient border) ─────────────────
export const GlowCard = ({
  children,
  className = "",
  glowColor = "hsl(56 100% 50%)",
}: {
  children: ReactNode;
  className?: string;
  glowColor?: string;
}) => (
  <motion.div
    whileHover={{ scale: 1.01, y: -1 }}
    transition={{ duration: 0.25, ease: "easeOut" }}
    className={`relative group ${className}`}
  >
    {/* Glow layer */}
    <div
      className="absolute -inset-[1px] rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-sm"
      style={{ background: `linear-gradient(135deg, ${glowColor}40, ${glowColor}10, ${glowColor}40)` }}
    />
    {/* Card content */}
    <div className="relative bg-card border border-border/50 rounded-xl overflow-hidden">
      {children}
    </div>
  </motion.div>
);

// ─── Animated counter ───────────────────────────────────────────
export const AnimatedCounter = ({
  value,
  duration = 1.5,
  prefix = "",
  suffix = "",
  className = "",
  decimals = 0,
}: {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  decimals?: number;
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    const start = 0;
    const end = value;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + (end - start) * eased);
      if (progress < 1) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }, [isInView, value, duration]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
      {suffix}
    </span>
  );
};

// ─── Shimmer text effect ────────────────────────────────────────
export const ShimmerText = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <span
    className={`inline-block bg-clip-text text-transparent bg-[length:200%_auto] animate-shimmer ${className}`}
    style={{
      backgroundImage:
        "linear-gradient(90deg, hsl(56 100% 50%) 0%, hsl(56 100% 70%) 40%, hsl(0 0% 100%) 50%, hsl(56 100% 70%) 60%, hsl(56 100% 50%) 100%)",
    }}
  >
    {children}
  </span>
);

// ─── Pulse dot (status indicator) ───────────────────────────────
export const PulseDot = ({
  color = "bg-[#fff000]",
  size = "h-2.5 w-2.5",
}: {
  color?: string;
  size?: string;
}) => (
  <span className="relative flex">
    <span
      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${color}`}
    />
    <span className={`relative inline-flex rounded-full ${size} ${color}`} />
  </span>
);

// ─── Floating particles background ──────────────────────────────
// Pre-computed stable values to avoid React strict mode issues
const PARTICLE_CONFIGS = [
  { w: 180, h: 180, l: 10, t: 15, xMove: 30, yMove: -20, dur: 18 },
  { w: 120, h: 120, l: 70, t: 40, xMove: -40, yMove: 25, dur: 22 },
  { w: 200, h: 200, l: 30, t: 75, xMove: 45, yMove: -30, dur: 20 },
  { w: 90, h: 90, l: 85, t: 10, xMove: -25, yMove: 35, dur: 25 },
  { w: 150, h: 150, l: 50, t: 60, xMove: 35, yMove: -15, dur: 17 },
  { w: 110, h: 110, l: 20, t: 85, xMove: -30, yMove: 20, dur: 23 },
  { w: 160, h: 160, l: 65, t: 25, xMove: 40, yMove: -35, dur: 19 },
  { w: 130, h: 130, l: 45, t: 50, xMove: -20, yMove: 30, dur: 21 },
];

export const FloatingParticles = ({ count = 6 }: { count?: number }) => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    {PARTICLE_CONFIGS.slice(0, count).map((p, i) => (
      <motion.div
        key={i}
        className="absolute rounded-full bg-[#fff000]/[0.04]"
        style={{
          width: p.w,
          height: p.h,
          left: `${p.l}%`,
          top: `${p.t}%`,
        }}
        animate={{
          x: [0, p.xMove, 0],
          y: [0, p.yMove, 0],
          scale: [1, 1.15, 1],
          opacity: [0.03, 0.08, 0.03],
        }}
        transition={{
          duration: p.dur,
          repeat: Infinity,
          ease: "easeInOut",
          delay: i * 1.5,
        }}
      />
    ))}
  </div>
);

// ─── Gradient border wrapper ────────────────────────────────────
export const GradientBorder = ({
  children,
  className = "",
  from = "hsl(56 100% 50%)",
  to = "hsl(56 80% 35%)",
}: {
  children: ReactNode;
  className?: string;
  from?: string;
  to?: string;
}) => (
  <div className={`relative p-[1px] rounded-xl ${className}`}>
    <div
      className="absolute inset-0 rounded-xl"
      style={{
        background: `linear-gradient(135deg, ${from}, transparent 50%, ${to})`,
      }}
    />
    <div className="relative bg-card rounded-xl overflow-hidden">{children}</div>
  </div>
);

// ─── Accent Card (figma-app style: yellow top line + glassmorphism) ──
// Matches the Stats Bar card in figma-app: rounded-[20px], gradient bg,
// yellow accent line at top, subtle border rgba(255,255,255,0.08)
export const AccentCard = ({
  children,
  className = "",
  accentColor,
  hover = false,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  accentColor?: string;
  hover?: boolean;
  onClick?: () => void;
}) => (
  <div
    onClick={onClick}
    className={cn(
      "relative rounded-2xl overflow-hidden",
      "border border-white/[0.06]",
      onClick && "cursor-pointer hover:border-[#fff000]/10 transition-colors",
      className
    )}
    style={{
      background: "rgba(255,255,255,0.02)",
      backdropFilter: "blur(24px)",
      WebkitBackdropFilter: "blur(24px)",
    }}
  >
    {/* Subtle accent line at top */}
    <div
      className="absolute top-0 left-0 right-0 h-px"
      style={{
        background: "linear-gradient(to right, transparent, rgba(255,240,0,0.2), transparent)",
      }}
    />
    <div className="relative">{children}</div>
  </div>
);

// ─── Shine Button (figma-app CTA: yellow bg, sweep shine, whileTap) ──
export const ShineButton = ({
  children,
  className = "",
  onClick,
  variant = "primary",
  size = "default",
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  variant?: "primary" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
}) => {
  const baseStyles = {
    primary:
      "bg-[#fff000] text-[#040404] font-black shadow-[0_0_40px_rgba(255,240,0,0.35),0_8px_24px_rgba(255,240,0,0.15)]",
    outline:
      "bg-transparent text-[#fff000] border border-[#fff000]/30 hover:border-[#fff000]/60",
    ghost:
      "bg-white/[0.04] text-white/80 hover:text-white hover:bg-white/[0.08]",
  };

  const sizeStyles = {
    default: "h-[52px] px-6 text-[14px] rounded-2xl",
    sm: "h-[38px] px-4 text-[12px] rounded-xl",
    lg: "h-[62px] px-8 text-[16px] rounded-2xl",
  };

  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      className={cn(
        "relative overflow-hidden font-bold tracking-wide transition-all",
        baseStyles[variant],
        sizeStyles[size],
        className
      )}
    >
      <span className="relative z-10 flex items-center justify-center gap-2">
        {children}
      </span>
      {/* Shine sweep effect */}
      {variant === "primary" && (
        <motion.div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
          initial={{ x: "-100%" }}
          animate={{ x: "200%" }}
          transition={{
            repeat: Infinity,
            duration: 3,
            ease: "linear",
            repeatDelay: 2,
          }}
        />
      )}
    </motion.button>
  );
};

// ─── Section Reveal (scroll-triggered fade + slide + blur) ──────────
// Matches figma-app Framer Motion: initial={{ opacity:0, y:30, filter:"blur(10px)" }}
export const SectionReveal = ({
  children,
  className = "",
  delay = 0,
  direction = "up",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  direction?: "up" | "left" | "right";
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-60px" });

  const initial: Record<string, number | string> = {
    opacity: 0,
    filter: "blur(8px)",
  };
  const animate: Record<string, number | string> = {
    opacity: 1,
    filter: "blur(0px)",
  };

  if (direction === "up") {
    initial.y = 24;
    animate.y = 0;
  } else if (direction === "left") {
    initial.x = -24;
    animate.x = 0;
  } else {
    initial.x = 24;
    animate.x = 0;
  }

  return (
    <motion.div
      ref={ref}
      initial={initial}
      animate={isInView ? animate : initial}
      transition={{
        duration: 0.6,
        delay,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

// ─── Stat Glow Card (figma-app metric: icon circle, animated value, trend) ──
export const StatGlowCard = ({
  icon: Icon,
  label,
  value,
  prefix = "",
  suffix = "",
  trend,
  trendLabel,
  iconColor = "#fff000",
  iconBg = "rgba(255,240,0,0.1)",
  onClick,
  className = "",
  decimals = 0,
  hidden = false,
  onToggleHidden,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  trend?: number;
  trendLabel?: string;
  iconColor?: string;
  iconBg?: string;
  onClick?: () => void;
  className?: string;
  decimals?: number;
  hidden?: boolean;
  onToggleHidden?: () => void;
}) => {
  const trendUp = trend !== undefined && trend >= 0;

  return (
    <AccentCard
      className={cn("group", className)}
      onClick={onClick}
      accentColor={iconColor === "#fff000" ? "rgba(255,240,0,0.6)" : `${iconColor}60`}
    >
      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-[0.1em] text-white/40">
            {label}
          </span>
          <div
            className="flex items-center justify-center w-8 h-8 rounded-lg"
            style={{
              background: iconBg,
              boxShadow: `0 0 16px ${iconColor}30`,
            }}
          >
            <Icon className="h-4 w-4" style={{ color: iconColor }} />
          </div>
        </div>
        <div className="flex items-end justify-between">
          <div>
            {hidden ? (
              <span className="text-2xl font-black text-white/20 tracking-tight">••••</span>
            ) : (
              <AnimatedCounter
                value={value}
                prefix={prefix}
                suffix={suffix}
                decimals={decimals}
                className="text-2xl font-black text-white tracking-tight"
              />
            )}
            {trend !== undefined && (
              <div className="flex items-center gap-1 mt-1">
                <span
                  className={cn(
                    "text-[10px] font-bold px-1.5 py-0.5 rounded-md",
                    trendUp ? "text-[#fff000] bg-[#fff000]/10" : "text-red-400 bg-red-500/10"
                  )}
                >
                  {trendUp ? "↑" : "↓"} {Math.abs(trend)}%
                </span>
                {trendLabel && (
                  <span className="text-[10px] text-white/30">{trendLabel}</span>
                )}
              </div>
            )}
          </div>
          {onToggleHidden && (
            <button
              onClick={(e) => { e.stopPropagation(); onToggleHidden(); }}
              className="p-1.5 rounded-lg text-white/20 hover:text-white/50 hover:bg-white/[0.04] transition-colors"
            >
              {hidden ? (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.5 6.5m3.378 3.378L3 3m18 18l-3.378-3.378" />
                </svg>
              ) : (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>
    </AccentCard>
  );
};
