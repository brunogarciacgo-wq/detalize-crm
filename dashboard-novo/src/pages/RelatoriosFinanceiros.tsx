import { useState, useMemo } from "react";
import { BarChart3, TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { StaggerContainer, FadeInItem, AccentCard, AnimatedCounter } from "@/components/ui/animated";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

// ── Helpers ─────────────────────────────────────────────────────────────────
type PeriodKey = "this_month" | "last_month" | "last_3" | "custom";

function getPeriodDates(key: PeriodKey): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (key) {
    case "this_month":
      return {
        from: new Date(y, m, 1).toISOString(),
        to: new Date(y, m + 1, 0, 23, 59, 59).toISOString(),
      };
    case "last_month":
      return {
        from: new Date(y, m - 1, 1).toISOString(),
        to: new Date(y, m, 0, 23, 59, 59).toISOString(),
      };
    case "last_3":
      return {
        from: new Date(y, m - 2, 1).toISOString(),
        to: new Date(y, m + 1, 0, 23, 59, 59).toISOString(),
      };
    default:
      return {
        from: new Date(y, m, 1).toISOString(),
        to: new Date(y, m + 1, 0, 23, 59, 59).toISOString(),
      };
  }
}

function fmtBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const PERIOD_LABELS: Record<PeriodKey, string> = {
  this_month: "Este Mes",
  last_month: "Mes Anterior",
  last_3: "Ultimos 3 Meses",
  custom: "Personalizado",
};

// ── Page ────────────────────────────────────────────────────────────────────
export default function RelatoriosFinanceiros() {
  const [period, setPeriod] = useState<PeriodKey>("this_month");
  const [reportType, setReportType] = useState("all");

  const { from, to } = useMemo(() => getPeriodDates(period), [period]);

  // Fetch revenue from services
  const { data: revenue, isLoading: loadingRevenue } = useQuery({
    queryKey: ["financial-revenue", from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("value")
        .gte("created_at", from)
        .lte("created_at", to);
      if (error) throw error;
      return (data ?? []).reduce((sum, row) => sum + (Number(row.value) || 0), 0);
    },
  });

  // Fetch expenses
  const { data: expenses, isLoading: loadingExpenses } = useQuery({
    queryKey: ["financial-expenses", from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("expenses")
        .select("valor")
        .gte("created_at", from)
        .lte("created_at", to);
      if (error) throw error;
      return (data ?? []).reduce((sum, row) => sum + (Number(row.valor) || 0), 0);
    },
  });

  const totalRevenue = revenue ?? 0;
  const totalExpenses = expenses ?? 0;
  const profit = totalRevenue - totalExpenses;
  const loading = loadingRevenue || loadingExpenses;

  const summaryCards = [
    {
      label: "Total Receitas",
      value: totalRevenue,
      color: "#22c55e",
      bg: "rgba(34,197,94,0.08)",
      border: "rgba(34,197,94,0.15)",
      icon: TrendingUp,
      show: reportType === "all" || reportType === "revenue",
    },
    {
      label: "Total Despesas",
      value: totalExpenses,
      color: "#ef4444",
      bg: "rgba(239,68,68,0.08)",
      border: "rgba(239,68,68,0.15)",
      icon: TrendingDown,
      show: reportType === "all" || reportType === "expenses",
    },
    {
      label: "Lucro",
      value: profit,
      color: "#fff000",
      bg: "rgba(255,240,0,0.06)",
      border: "rgba(255,240,0,0.12)",
      icon: DollarSign,
      show: reportType === "all" || reportType === "profit",
    },
  ];

  return (
    <StaggerContainer className="px-6 py-6 space-y-6">
      {/* Header */}
      <FadeInItem>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#fff000]/10 border border-[#fff000]/20">
            <BarChart3 className="w-5 h-5 text-[#fff000]" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight">
              Relatorios Financeiros
            </h1>
            <p className="text-xs text-white/40">
              Visao geral de receitas, despesas e lucro
            </p>
          </div>
        </div>
      </FadeInItem>

      {/* Filters */}
      <FadeInItem>
        <AccentCard className="p-5">
          <div className="flex flex-wrap items-center gap-4">
            {/* Period buttons */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-white/40 mr-1">
                Periodo:
              </span>
              {(Object.keys(PERIOD_LABELS) as PeriodKey[])
                .filter((k) => k !== "custom")
                .map((key) => (
                  <Button
                    key={key}
                    variant={period === key ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setPeriod(key)}
                    className={
                      period === key
                        ? "bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90"
                        : "text-white/40 hover:text-white/70 hover:bg-white/[0.04]"
                    }
                  >
                    {PERIOD_LABELS[key]}
                  </Button>
                ))}
            </div>

            {/* Report type */}
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs font-semibold uppercase tracking-wider text-white/40">
                Tipo:
              </span>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger className="w-[160px] bg-white/[0.04] border-white/[0.08] text-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#0a0a0a] border-white/[0.08]">
                  <SelectItem value="all" className="text-white/80">
                    Todos
                  </SelectItem>
                  <SelectItem value="revenue" className="text-white/80">
                    Faturamento
                  </SelectItem>
                  <SelectItem value="expenses" className="text-white/80">
                    Despesas
                  </SelectItem>
                  <SelectItem value="profit" className="text-white/80">
                    Lucro
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </AccentCard>
      </FadeInItem>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {summaryCards
          .filter((c) => c.show)
          .map((card) => (
            <FadeInItem key={card.label}>
              <AccentCard className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-white/40">
                    {card.label}
                  </span>
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{
                      background: card.bg,
                      boxShadow: `0 0 16px ${card.color}20`,
                    }}
                  >
                    <card.icon className="w-4 h-4" style={{ color: card.color }} />
                  </div>
                </div>
                {loading ? (
                  <Skeleton className="h-8 w-32 bg-white/[0.06]" />
                ) : (
                  <AnimatedCounter
                    value={card.value}
                    prefix="R$ "
                    decimals={2}
                    className="text-2xl font-black tracking-tight"
                    style={{ color: card.color } as any}
                  />
                )}
              </AccentCard>
            </FadeInItem>
          ))}
      </div>

      {/* Period label */}
      <FadeInItem>
        <p className="text-xs text-white/20 text-center">
          Exibindo dados de{" "}
          <span className="text-white/40">
            {new Date(from).toLocaleDateString("pt-BR")}
          </span>{" "}
          a{" "}
          <span className="text-white/40">
            {new Date(to).toLocaleDateString("pt-BR")}
          </span>
        </p>
      </FadeInItem>
    </StaggerContainer>
  );
}
