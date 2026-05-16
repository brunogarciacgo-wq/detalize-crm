import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  DollarSign, Car, Wrench, ArrowUpRight, ArrowDownRight, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const MONTH_NAMES_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

// ── Helpers ─────────────────────────────────────────────────────────────────
function GlassCard({ children, style = {}, isDark }: { children: React.ReactNode; style?: React.CSSProperties; isDark: boolean }) {
  return (
    <div style={{
      background: isDark ? "rgba(255,255,255,0.028)" : "#fff",
      border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)"}`,
      borderRadius: 16, backdropFilter: isDark ? "blur(24px)" : "none",
      boxShadow: isDark ? "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)" : "0 1px 0 rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.08)",
      ...style,
    }}>{children}</div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function TicketMedio() {
  const c = useColors();
  const { user } = useAuth();

  // Fetch all services for the last 12 months
  const { data: rawServices, isLoading } = useQuery({
    queryKey: ["ticket-medio-12m", user?.id],
    queryFn: async () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 11, 1).toISOString().split("T")[0];
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("services")
        .select("id, value, service_type, vehicle_type, service_date, client_id")
        .eq("owner_id", user!.id)
        .gte("service_date", start)
        .lte("service_date", end);
      if (error) { toast.error("Erro ao carregar ticket medio"); throw error; }
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  // Ticket by service_type
  const ticketByService = useMemo(() => {
    const rows = rawServices ?? [];
    const grouped: Record<string, { total: number; count: number }> = {};
    rows.forEach((r) => {
      if (!grouped[r.service_type]) grouped[r.service_type] = { total: 0, count: 0 };
      grouped[r.service_type].total += Number(r.value);
      grouped[r.service_type].count += 1;
    });
    return Object.entries(grouped)
      .map(([servico, d]) => ({ servico, ticket: Math.round(d.total / d.count), count: d.count, revenue: d.total }))
      .sort((a, b) => b.ticket - a.ticket);
  }, [rawServices]);

  // Ticket evolution by month
  const ticketEvolution = useMemo(() => {
    const rows = rawServices ?? [];
    const now = new Date();
    const result: { mes: string; ticket: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yy = d.getFullYear();
      const mm = d.getMonth();
      const label = `${MONTH_NAMES_SHORT[mm]}/${String(yy).slice(2)}`;
      const monthRows = rows.filter((r) => {
        const rd = new Date(r.service_date);
        return rd.getFullYear() === yy && rd.getMonth() === mm;
      });
      const total = monthRows.reduce((s, r) => s + Number(r.value), 0);
      result.push({ mes: label, ticket: monthRows.length > 0 ? Math.round(total / monthRows.length) : 0 });
    }
    return result;
  }, [rawServices]);

  // Ticket by vehicle_type
  const ticketByVehicle = useMemo(() => {
    const rows = rawServices ?? [];
    const grouped: Record<string, { total: number; count: number }> = {};
    rows.forEach((r) => {
      const tipo = r.vehicle_type || "Outros";
      if (!grouped[tipo]) grouped[tipo] = { total: 0, count: 0 };
      grouped[tipo].total += Number(r.value);
      grouped[tipo].count += 1;
    });
    return Object.entries(grouped)
      .map(([tipo, d]) => ({ tipo, ticket: Math.round(d.total / d.count) }))
      .sort((a, b) => b.ticket - a.ticket);
  }, [rawServices]);

  // Overall ticket
  const totalRevenue = (rawServices ?? []).reduce((s, r) => s + Number(r.value), 0);
  const totalCount = (rawServices ?? []).length;
  const overallTicket = totalCount > 0 ? Math.round(totalRevenue / totalCount) : 0;

  // Current month vs previous month ticket
  const now = new Date();
  const currentMonthRows = (rawServices ?? []).filter((r) => {
    const rd = new Date(r.service_date);
    return rd.getFullYear() === now.getFullYear() && rd.getMonth() === now.getMonth();
  });
  const prevMonthRows = (rawServices ?? []).filter((r) => {
    const rd = new Date(r.service_date);
    const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return rd.getFullYear() === pm.getFullYear() && rd.getMonth() === pm.getMonth();
  });
  const ticketAtual = currentMonthRows.length > 0 ? Math.round(currentMonthRows.reduce((s, r) => s + Number(r.value), 0) / currentMonthRows.length) : 0;
  const ticketAnterior = prevMonthRows.length > 0 ? Math.round(prevMonthRows.reduce((s, r) => s + Number(r.value), 0) / prevMonthRows.length) : 0;
  const ticketVar = ticketAnterior > 0 ? ((ticketAtual - ticketAnterior) / ticketAnterior * 100).toFixed(1) : "0.0";
  const ticketUp = ticketAtual >= ticketAnterior;

  const kpis = [
    { label: "Ticket Medio Geral", value: `R$ ${overallTicket}`, sub: "ultimos 12 meses", icon: DollarSign },
    { label: "Por Veiculo (Top)", value: ticketByVehicle.length > 0 ? `R$ ${ticketByVehicle[0].ticket}` : "—", sub: ticketByVehicle.length > 0 ? ticketByVehicle[0].tipo : "—", icon: Car },
    { label: "Por Servico (Top)", value: ticketByService.length > 0 ? `R$ ${ticketByService[0].ticket}` : "—", sub: ticketByService.length > 0 ? ticketByService[0].servico : "—", icon: Wrench },
    { label: "Total Servicos", value: String(totalCount), sub: "ultimos 12 meses", icon: DollarSign },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: c.accent }} />
      </div>
    );
  }

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* KPI Cards */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <motion.div key={k.label} variants={itemAnim}>
            <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
              style={{ background: c.cardBg, border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: c.accent }} />
                </div>
              </div>
              <div className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 0 ? c.accent : c.textPrimary, letterSpacing: "-0.02em" }}>
                {k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Comparativo Badge */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "16px 20px" }}>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold" style={{ color: c.textSecondary }}>Ticket Medio: Este mes vs Anterior</span>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-lg font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>R$ {ticketAtual}</span>
                <span className="text-sm" style={{ color: c.textDim }}>vs</span>
                <span className="text-lg font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textSecondary }}>R$ {ticketAnterior}</span>
              </div>
            </div>
            <span className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold"
              style={{
                background: ticketUp ? "rgba(34,197,94,0.12)" : "rgba(248,113,113,0.12)",
                color: ticketUp ? "#22c55e" : "#f87171",
                border: `1px solid ${ticketUp ? "rgba(34,197,94,0.25)" : "rgba(248,113,113,0.25)"}`,
              }}>
              {ticketUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {ticketUp ? "+" : ""}{ticketVar}%
            </span>
          </div>
        </GlassCard>
      </motion.div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Horizontal Bar - By Service */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Ticket Medio por Servico</h3>
            {ticketByService.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[280px]" style={{ color: c.textMuted }}>
                <Wrench className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-sm">Nenhum servico registrado</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={ticketByService} layout="vertical">
                  <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v}`} />
                  <YAxis dataKey="servico" type="category" tick={{ fill: c.textSecondary, fontSize: 10 }} axisLine={false} tickLine={false} width={110} />
                  <Tooltip content={({ active, payload, label }: any) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                        <p style={{ color: c.isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
                        <span style={{ color: c.isDark ? "#fff000" : "#b89a00", fontSize: 13, fontWeight: 700 }}>R$ {Number(payload[0]?.value).toLocaleString("pt-BR")}</span>
                      </div>
                    );
                  }} />
                  <Bar dataKey="ticket" fill="#fff000" radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </GlassCard>
        </motion.div>

        {/* Line - Evolution */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Evolucao do Ticket Medio</h3>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={ticketEvolution}>
                <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" />
                <XAxis dataKey="mes" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v}`} domain={["auto", "auto"]} />
                <Tooltip content={({ active, payload, label }: any) => {
                  if (!active || !payload?.length) return null;
                  return (
                    <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                      <p style={{ color: c.isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
                      <span style={{ color: c.isDark ? "#fff000" : "#b89a00", fontSize: 13, fontWeight: 700 }}>R$ {Number(payload[0]?.value).toLocaleString("pt-BR")}</span>
                    </div>
                  );
                }} />
                <Line type="monotone" dataKey="ticket" stroke="#fff000" strokeWidth={2.5} dot={{ r: 3, fill: "#fff000", stroke: "#040404", strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </GlassCard>
        </motion.div>
      </div>

      {/* Table - By Vehicle Type */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
          <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Ticket Medio por Tipo de Veiculo</h3>
          {ticketByVehicle.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8" style={{ color: c.textMuted }}>
              <Car className="w-8 h-8 mb-2 opacity-40" />
              <p className="text-sm">Nenhum dado disponivel</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
                style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
                <div>#</div><div>Tipo de Veiculo</div><div className="text-right">Ticket Medio</div>
              </div>
              {ticketByVehicle.map((p, i) => (
                <motion.div key={p.tipo} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.03, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-3 gap-2 px-3 py-3 rounded-xl"
                  style={{ borderBottom: i < ticketByVehicle.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                  <div className="flex items-center">
                    <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                      style={{ background: i === 0 ? c.accent : c.iconBg, color: i === 0 ? "#040404" : c.textSecondary }}>
                      {i + 1}
                    </span>
                  </div>
                  <div className="flex items-center">
                    <span className="text-xs font-semibold" style={{ color: c.textPrimary }}>{p.tipo}</span>
                  </div>
                  <div className="flex items-center justify-end">
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                      R$ {p.ticket}
                    </span>
                  </div>
                </motion.div>
              ))}
            </>
          )}
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
