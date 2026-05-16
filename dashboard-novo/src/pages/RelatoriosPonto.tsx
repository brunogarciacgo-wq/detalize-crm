import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  Clock, TrendingUp, AlertTriangle, CheckCircle2, Download, Filter, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

// ── Helpers ──────────────────────────────────────────────────────────────────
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

const MONTHS_PT = ["Janeiro","Fevereiro","Marco","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const DAYS_PT = ["Dom","Seg","Ter","Qua","Qui","Sex","Sab"];

function getMonthOptions() {
  const now = new Date();
  const options: { label: string; year: number; month: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    options.push({ label: `${MONTHS_PT[d.getMonth()]}/${d.getFullYear()}`, year: d.getFullYear(), month: d.getMonth() });
  }
  return options;
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function RelatoriosPonto() {
  const c = useColors();
  const { user } = useAuth();
  const monthOptions = useMemo(() => getMonthOptions(), []);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [selectedEmployee, setSelectedEmployee] = useState("todos");

  const selectedMonth = monthOptions[selectedIdx];
  const startDate = `${selectedMonth.year}-${String(selectedMonth.month + 1).padStart(2, "0")}-01`;
  const endDate = (() => {
    const d = new Date(selectedMonth.year, selectedMonth.month + 1, 0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();

  // ── Fetch records for selected period ──
  const { data: rawRecords = [], isLoading } = useQuery({
    queryKey: ["relatorio-ponto", user?.id, startDate, endDate],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("time_records")
        .select("id, user_id, record_date, record_type, record_time, status, minutes_late, minutes_overtime")
        .eq("owner_id", user.id)
        .gte("record_date", startDate)
        .lte("record_date", endDate)
        .order("record_date", { ascending: true })
        .order("record_time", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["profiles-for-relatorio"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, nome");
      if (error) throw error;
      return data || [];
    },
  });

  // ── Build monthly report ──
  const profileMap = new Map(profiles.map(p => [p.id, p.nome]));

  const monthlyReport = useMemo(() => {
    const byEmployee = new Map<string, any[]>();
    for (const r of rawRecords) {
      if (!byEmployee.has(r.user_id)) byEmployee.set(r.user_id, []);
      byEmployee.get(r.user_id)!.push(r);
    }
    const report: { name: string; userId: string; diasTrabalhados: number; horasTotal: string; horasExtras: string; atrasos: number; faltas: number }[] = [];
    for (const [userId, recs] of byEmployee) {
      const name = profileMap.get(userId) || "Funcionario";
      const dates = new Set(recs.map((r: any) => r.record_date));
      const diasTrabalhados = dates.size;
      const totalMinutesOT = recs.reduce((s: number, r: any) => s + (r.minutes_overtime || 0), 0);
      const atrasos = recs.filter((r: any) => r.status === "atraso" || (r.minutes_late && r.minutes_late > 0)).length;

      // Calculate total hours from entry/exit pairs
      const grouped = new Map<string, any[]>();
      for (const r of recs) {
        if (!grouped.has(r.record_date)) grouped.set(r.record_date, []);
        grouped.get(r.record_date)!.push(r);
      }
      let totalMinutes = 0;
      for (const [, dayRecs] of grouped) {
        const entrada = dayRecs.find((r: any) => r.record_type === "entrada");
        const saida = dayRecs.find((r: any) => r.record_type === "saida");
        const saidaAlm = dayRecs.find((r: any) => r.record_type === "saida_almoco");
        const retornoAlm = dayRecs.find((r: any) => r.record_type === "retorno_almoco");
        if (entrada && saida) {
          let ms = new Date(saida.record_time).getTime() - new Date(entrada.record_time).getTime();
          if (saidaAlm && retornoAlm) {
            ms -= new Date(retornoAlm.record_time).getTime() - new Date(saidaAlm.record_time).getTime();
          }
          totalMinutes += Math.max(0, ms / 60000);
        }
      }
      const totalHours = Math.floor(totalMinutes / 60);
      const totalMins = Math.round(totalMinutes % 60);
      const otHours = Math.floor(totalMinutesOT / 60);
      const otMins = totalMinutesOT % 60;

      report.push({
        name,
        userId,
        diasTrabalhados,
        horasTotal: `${totalHours}h${String(totalMins).padStart(2, "0")}`,
        horasExtras: `${otHours}h${String(otMins).padStart(2, "0")}`,
        atrasos,
        faltas: 0,
      });
    }
    return report;
  }, [rawRecords, profileMap]);

  // ── Weekly hours chart ──
  const weeklyHours = useMemo(() => {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + 1); // Monday
    const days: { dia: string; horas: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const dateStr = d.toISOString().split("T")[0];
      const dayRecs = rawRecords.filter(r => r.record_date === dateStr);
      const entrada = dayRecs.find(r => r.record_type === "entrada");
      const saida = dayRecs.find(r => r.record_type === "saida");
      const saidaAlm = dayRecs.find(r => r.record_type === "saida_almoco");
      const retornoAlm = dayRecs.find(r => r.record_type === "retorno_almoco");
      let hours = 0;
      if (entrada && saida) {
        let ms = new Date(saida.record_time).getTime() - new Date(entrada.record_time).getTime();
        if (saidaAlm && retornoAlm) {
          ms -= new Date(retornoAlm.record_time).getTime() - new Date(saidaAlm.record_time).getTime();
        }
        hours = Math.max(0, ms / 3600000);
      }
      days.push({ dia: DAYS_PT[i + 1], horas: Math.round(hours * 10) / 10 });
    }
    return days;
  }, [rawRecords]);

  const filtered = selectedEmployee === "todos"
    ? monthlyReport
    : monthlyReport.filter(r => r.userId === selectedEmployee);

  const totalHorasExtras = monthlyReport.reduce((s, r) => s + parseInt(r.horasExtras), 0);
  const totalAtrasos = monthlyReport.reduce((s, r) => s + r.atrasos, 0);
  const totalDias = monthlyReport.reduce((s, r) => s + r.diasTrabalhados, 0);
  const avgHoursPerDay = totalDias > 0
    ? monthlyReport.reduce((s, r) => s + parseInt(r.horasTotal), 0) / totalDias
    : 0;
  const taxaPontualidade = totalDias > 0 ? ((1 - totalAtrasos / Math.max(totalDias, 1)) * 100).toFixed(1) : "100.0";

  const kpis = [
    { label: "Media horas/dia", value: `${avgHoursPerDay.toFixed(1)}h`, sub: "no periodo", icon: Clock },
    { label: "Horas extras", value: `${totalHorasExtras}h`, sub: "no mes", icon: TrendingUp },
    { label: "Dias com atraso", value: String(totalAtrasos), sub: "no mes", icon: AlertTriangle },
    { label: "Pontualidade", value: `${taxaPontualidade}%`, sub: "taxa geral", icon: CheckCircle2 },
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

      {/* Filters */}
      <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
            <Filter className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
            <select value={selectedIdx} onChange={e => setSelectedIdx(Number(e.target.value))}
              style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif" }}>
              {monthOptions.map((opt, idx) => (
                <option key={opt.label} value={idx}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
            <select value={selectedEmployee} onChange={e => setSelectedEmployee(e.target.value)}
              style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif" }}>
              <option value="todos">Todos funcionarios</option>
              {monthlyReport.map(r => <option key={r.userId} value={r.userId}>{r.name}</option>)}
            </select>
          </div>
        </div>
        <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{ background: c.accent, color: "#040404", border: "none" }}>
          <Download className="w-3.5 h-3.5" /> Exportar Relatorio
        </motion.button>
      </motion.div>

      {/* Bar Chart */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
          <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Horas Trabalhadas na Semana</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={weeklyHours}>
              <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" />
              <XAxis dataKey="dia" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 10]} />
              <Tooltip content={({ active, payload, label }: any) => {
                if (!active || !payload?.length) return null;
                return (
                  <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                    <p style={{ color: c.isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
                    <span style={{ color: c.isDark ? "#fff000" : "#b89a00", fontSize: 13, fontWeight: 700 }}>{payload[0]?.value}h</span>
                  </div>
                );
              }} />
              <Bar dataKey="horas" fill="#fff000" radius={[6, 6, 0, 0]} barSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>
      </motion.div>

      {/* Monthly Table */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              Relatorio Mensal — {selectedMonth.label}
            </h3>
          </div>

          <div className="grid grid-cols-7 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-2">Funcionario</div>
            <div>Dias Trab.</div>
            <div>Horas Total</div>
            <div>Horas Extras</div>
            <div>Atrasos</div>
            <div>Faltas</div>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <Clock className="w-10 h-10" style={{ color: c.textDim }} />
              <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum registro encontrado no periodo</p>
            </div>
          ) : (
            filtered.map((r, i) => (
              <motion.div key={r.userId}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.03, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-7 gap-2 px-3 py-3.5 rounded-xl"
                style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                <div className="col-span-2 flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                    style={{ background: c.avatarBg, color: c.accent }}>{r.name[0]}</div>
                  <span className="text-xs font-semibold" style={{ color: c.textPrimary }}>{r.name}</span>
                </div>
                <div className="text-xs font-bold flex items-center" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{r.diasTrabalhados}</div>
                <div className="text-xs font-bold flex items-center" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>{r.horasTotal}</div>
                <div className="text-xs font-bold flex items-center" style={{ fontFamily: "'Space Grotesk',sans-serif", color: "#3b82f6" }}>{r.horasExtras}</div>
                <div className="text-xs font-bold flex items-center" style={{ fontFamily: "'Space Grotesk',sans-serif", color: r.atrasos > 0 ? "#f59e0b" : c.textMuted }}>{r.atrasos}</div>
                <div className="text-xs font-bold flex items-center" style={{ fontFamily: "'Space Grotesk',sans-serif", color: r.faltas > 0 ? "#f87171" : c.textMuted }}>{r.faltas}</div>
              </motion.div>
            ))
          )}
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
