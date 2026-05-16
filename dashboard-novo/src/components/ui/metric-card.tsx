import { type ReactNode } from "react";
import { motion } from "framer-motion";
import { type LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { AccentCard, AnimatedCounter } from "@/components/ui/animated";
import { Badge } from "@/components/ui/badge";

interface MetricCardProps {
  label: string;
  value: number;
  icon: LucideIcon;
  iconGradient?: string; // e.g. "from-primary to-yellow-600"
  glowColor?: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  animated?: boolean;
  trend?: { percent: number; label?: string };
  onClick?: () => void;
  className?: string;
}

export function MetricCard({
  label,
  value,
  icon: Icon,
  iconGradient = "from-primary to-yellow-600",
  glowColor = "hsl(56 100% 50%)",
  prefix = "",
  suffix = "",
  decimals = 0,
  animated = true,
  trend,
  onClick,
  className = "",
}: MetricCardProps) {
  const TrendIcon =
    trend && trend.percent > 0
      ? TrendingUp
      : trend && trend.percent < 0
      ? TrendingDown
      : Minus;

  const trendColor =
    trend && trend.percent > 0
      ? "text-[#fff000] bg-[#fff000]/10 border-[#fff000]/20"
      : trend && trend.percent < 0
      ? "text-red-400 bg-red-500/10 border-red-500/20"
      : "text-muted-foreground bg-muted/20 border-border/30";

  return (
    <AccentCard className={className}>
      <div
        className={`p-4 sm:p-5 ${onClick ? "cursor-pointer" : ""}`}
        onClick={onClick}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs sm:text-sm font-medium text-muted-foreground">
            {label}
          </span>
          <div
            className={`h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-gradient-to-br ${iconGradient} flex items-center justify-center shadow-lg`}
          >
            <Icon className="h-4 w-4 text-black" />
          </div>
        </div>

        <div className="flex items-end justify-between gap-2">
          <div className="text-lg sm:text-2xl font-black tracking-tight tabular-nums">
            {animated ? (
              <AnimatedCounter
                value={value}
                prefix={prefix}
                suffix={suffix}
                decimals={decimals}
                duration={1.5}
              />
            ) : (
              <>
                {prefix}
                {decimals > 0
                  ? value.toLocaleString("pt-BR", {
                      minimumFractionDigits: decimals,
                    })
                  : value.toLocaleString("pt-BR")}
                {suffix}
              </>
            )}
          </div>

          {trend && (
            <Badge
              variant="outline"
              className={`text-[10px] font-semibold tabular-nums ${trendColor}`}
            >
              <TrendIcon className="h-3 w-3 mr-0.5" />
              {Math.abs(trend.percent).toFixed(1)}%
              {trend.label && (
                <span className="ml-0.5 opacity-70">{trend.label}</span>
              )}
            </Badge>
          )}
        </div>
      </div>
    </AccentCard>
  );
}
