import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, Legend,
} from "recharts";
import {
  Users, Clock, TrendingUp, TrendingDown, Repeat, UserX, UserCheck,
  Sparkles, Lightbulb, Target, Heart, AlertTriangle, Award,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const ACCENT = "#fff000";
const DEAD = "#f87171";
const GREEN = "#22c55e";
const BLUE = "#3b82f6";

const fmtMonths = (days: number) => {
  if (!isFinite(days) || days <= 0) return "—";
  const y = Math.floor(days / 365);
  const m = Math.round((days % 365) / 30);
  if (y > 0 && m > 0) return `${y}a ${m}m`;
  if (y > 0) return `${y} ano${y > 1 ? "s" : ""}`;
  return `${m} ${m === 1 ? "mês" : "meses"}`;
};

const STORAGE_KEY = "reset-lifetime-inactive-days";

export default function CustomerLifetime() {
  const [inactiveDays, setInactiveDays] = useState<number>(() => {
    const v = Number(localStorage.getItem(STORAGE_KEY));
    return v && [30, 60, 90, 120].includes(v) ? v : 90;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(inactiveDays));
  }, [inactiveDays]);

  const { data, isLoading } = useQuery({
    queryKey: ["lifetime-data"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { clients: [], services: [] };
      const [{ data: clients }, { data: services }] = await Promise.all([
        supabase.from("clients").select("id, name, created_at").eq("owner_id", user.id),
        supabase.from("services").select("id, client_id, service_date, value, service_type, is_permuta").eq("owner_id", user.id),
      ]);
      return { clients: clients ?? [], services: services ?? [] };
    },
  });

  const analytics = useMemo(() => {
    const clients = data?.clients ?? [];
    const services = data?.services ?? [];
    const now = new Date();
    const inactiveMs = inactiveDays * 24 * 60 * 60 * 1000;

    // Group services per client
    const byClient = new Map<string, typeof services>();
    for (const s of services) {
      if (!s.client_id) continue;
      if (!byClient.has(s.client_id)) byClient.set(s.client_id, []);
      byClient.get(s.client_id)!.push(s);
    }
    for (const arr of byClient.values()) {
      arr.sort((a, b) => new Date(a.service_date).getTime() - new Date(b.service_date).getTime());
    }

    let activeCount = 0, inactiveCount = 0, recurringCount = 0, occasionalCount = 0;
    let totalLifetimeDays = 0, lifetimeSamples = 0;
    let totalAbandonDays = 0, abandonSamples = 0;
    let totalGap = 0, gapSamples = 0;
    let totalRevenueRecurring = 0, totalRevenueOccasional = 0;
    let countRecurringTickets = 0, countOccasionalTickets = 0;

    const clientStats = clients.map((c) => {
      const arr = byClient.get(c.id) ?? [];
      const visits = arr.length;
      const first = arr[0] ? new Date(arr[0].service_date) : new Date(c.created_at);
      const last = arr[arr.length - 1] ? new Date(arr[arr.length - 1].service_date) : null;
      const lastMs = last ? last.getTime() : new Date(c.created_at).getTime();
      const isActive = (now.getTime() - lastMs) <= inactiveMs;
      const isRecurring = visits >= 2;
      const lifeDays = last ? (last.getTime() - first.getTime()) / 86400000 : 0;

      // gap
      let gapSum = 0, gapN = 0;
      for (let i = 1; i < arr.length; i++) {
        gapSum += (new Date(arr[i].service_date).getTime() - new Date(arr[i - 1].service_date).getTime()) / 86400000;
        gapN++;
      }
      const avgGap = gapN ? gapSum / gapN : 0;

      const revenue = arr.reduce((sum, s) => sum + (s.is_permuta ? 0 : Number(s.value || 0)), 0);

      if (isActive) activeCount++; else inactiveCount++;
      if (isRecurring) {
        recurringCount++;
        if (visits > 0) { totalRevenueRecurring += revenue; countRecurringTickets += visits; }
      } else {
        occasionalCount++;
        if (visits > 0) { totalRevenueOccasional += revenue; countOccasionalTickets += visits; }
      }
      if (isRecurring && lifeDays > 0) {
        totalLifetimeDays += lifeDays; lifetimeSamples++;
      }
      if (!isActive && isRecurring && lifeDays > 0) {
        totalAbandonDays += lifeDays; abandonSamples++;
      }
      if (gapN > 0) { totalGap += avgGap; gapSamples++; }

      return { id: c.id, name: c.name, visits, first, last, isActive, isRecurring, lifeDays, avgGap, revenue, lastMs };
    });

    const total = clients.length;
    const avgLifetime = lifetimeSamples ? totalLifetimeDays / lifetimeSamples : 0;
    const avgAbandon = abandonSamples ? totalAbandonDays / abandonSamples : 0;
    const avgGap = gapSamples ? totalGap / gapSamples : 0;
    const retentionRate = total ? (activeCount / total) * 100 : 0;
    const recurrenceRate = total ? (recurringCount / total) * 100 : 0;
    const avgServicesPerClient = total ? services.length / total : 0;
    const avgTicketRecurring = countRecurringTickets ? totalRevenueRecurring / countRecurringTickets : 0;
    const avgTicketOccasional = countOccasionalTickets ? totalRevenueOccasional / countOccasionalTickets : 0;
    const ticketMultiple = avgTicketOccasional ? avgTicketRecurring / avgTicketOccasional : 0;

    // Reactivation: clients who had a gap > inactiveDays then returned
    let reactivated = 0;
    for (const arr of byClient.values()) {
      for (let i = 1; i < arr.length; i++) {
        const gap = (new Date(arr[i].service_date).getTime() - new Date(arr[i - 1].service_date).getTime()) / 86400000;
        if (gap > inactiveDays) { reactivated++; break; }
      }
    }
    const reactivationRate = recurringCount ? (reactivated / recurringCount) * 100 : 0;

    // Monthly recurrence (last 12 months)
    const monthly: { mes: string; ativos: number; novos: number; perdidos: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const ref = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const refEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      let ativos = 0, novos = 0, perdidos = 0;
      for (const cs of clientStats) {
        const hadInMonth = cs.last && cs.last >= ref && cs.last < refEnd;
        if (hadInMonth) ativos++;
        if (cs.first >= ref && cs.first < refEnd) novos++;
        // lost: last visit was before ref, and gap from last to ref > inactiveDays && <= inactiveDays + 30
        if (cs.last) {
          const sinceLast = (ref.getTime() - cs.last.getTime()) / 86400000;
          if (sinceLast > inactiveDays && sinceLast <= inactiveDays + 30) perdidos++;
        }
      }
      monthly.push({
        mes: ref.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }),
        ativos, novos, perdidos,
      });
    }

    // Retention curve: % of clients still active after N months from first visit
    const cohortBuckets = [0, 1, 2, 3, 6, 9, 12, 18, 24];
    const retentionCurve = cohortBuckets.map((m) => {
      const cutoff = m * 30;
      const eligible = clientStats.filter((c) => {
        const ageDays = (now.getTime() - c.first.getTime()) / 86400000;
        return ageDays >= cutoff;
      });
      if (!eligible.length) return { mes: `${m}m`, retencao: 0 };
      const stillActive = eligible.filter((c) => c.lifeDays >= cutoff || c.isActive).length;
      return { mes: `${m}m`, retencao: Math.round((stillActive / eligible.length) * 100) };
    });

    // Service type combinations boost
    const typeRetention = new Map<string, { total: number; recurring: number }>();
    for (const [cid, arr] of byClient.entries()) {
      const types = new Set(arr.map((s) => s.service_type).filter(Boolean));
      const cs = clientStats.find((x) => x.id === cid);
      if (!cs) continue;
      for (const t of types) {
        const cur = typeRetention.get(t) ?? { total: 0, recurring: 0 };
        cur.total++;
        if (cs.isRecurring) cur.recurring++;
        typeRetention.set(t, cur);
      }
    }
    const topRetentionTypes = Array.from(typeRetention.entries())
      .filter(([, v]) => v.total >= 3)
      .map(([k, v]) => ({ tipo: k, taxa: Math.round((v.recurring / v.total) * 100), total: v.total }))
      .sort((a, b) => b.taxa - a.taxa)
      .slice(0, 5);

    // At-risk clients (active but close to inactive threshold)
    const atRisk = clientStats
      .filter((c) => c.isRecurring && c.last)
      .map((c) => ({ ...c, daysSince: Math.floor((now.getTime() - c.lastMs) / 86400000) }))
      .filter((c) => c.daysSince > inactiveDays * 0.6 && c.daysSince <= inactiveDays)
      .sort((a, b) => b.daysSince - a.daysSince)
      .slice(0, 8);

    return {
      total, activeCount, inactiveCount, recurringCount, occasionalCount,
      avgLifetime, avgAbandon, avgGap, retentionRate, recurrenceRate, reactivationRate,
      avgServicesPerClient, avgTicketRecurring, avgTicketOccasional, ticketMultiple,
      monthly, retentionCurve, topRetentionTypes, atRisk,
    };
  }, [data, inactiveDays]);

  const insights = useMemo(() => {
    const arr: { icon: any; text: string; tone: "good" | "bad" | "info" }[] = [];
    const a = analytics;
    if (a.avgLifetime > 0)
      arr.push({ icon: Heart, tone: "good", text: `Os clientes recorrentes permanecem em média ${fmtMonths(a.avgLifetime)} na Reset.` });
    if (a.ticketMultiple > 1.2)
      arr.push({ icon: Award, tone: "good", text: `Clientes recorrentes possuem ticket médio ${a.ticketMultiple.toFixed(1)}x maior que ocasionais.` });
    if (a.avgAbandon > 0)
      arr.push({ icon: AlertTriangle, tone: "bad", text: `Clientes que abandonam ficam ativos em média ${fmtMonths(a.avgAbandon)} antes de sumirem.` });
    if (a.avgGap > 0)
      arr.push({ icon: Repeat, tone: "info", text: `O intervalo médio entre visitas é de ${Math.round(a.avgGap)} dias.` });
    if (a.reactivationRate > 0)
      arr.push({ icon: TrendingUp, tone: "info", text: `${a.reactivationRate.toFixed(1)}% dos clientes recorrentes voltaram após um período de inatividade.` });
    if (a.topRetentionTypes[0])
      arr.push({ icon: Sparkles, tone: "good", text: `Serviços de "${a.topRetentionTypes[0].tipo}" têm ${a.topRetentionTypes[0].taxa}% de recorrência — o tipo que mais fideliza.` });
    if (a.inactiveCount > a.activeCount)
      arr.push({ icon: UserX, tone: "bad", text: `${a.inactiveCount} clientes inativos vs ${a.activeCount} ativos — oportunidade clara de campanha de reativação.` });
    return arr;
  }, [analytics]);

  const suggestions = [
    { icon: Repeat, title: "Combo Recorrente", desc: "Crie pacotes Lavagem + Cera com desconto progressivo a cada retorno." },
    { icon: Award, title: "Plano Mensal de Lavagem", desc: "Assinatura com 2-4 lavagens/mês a preço fixo aumenta lifetime em até 3x." },
    { icon: Sparkles, title: "Programa VIP", desc: "Benefícios exclusivos para clientes com 6+ visitas no ano." },
    { icon: Heart, title: "Cashback", desc: "Devolva 5-10% em crédito para próximo serviço — aumenta retorno." },
    { icon: Target, title: "Lembretes Automáticos", desc: `Dispare WhatsApp aos ${Math.round((analytics.avgGap || 30))} dias da última visita.` },
    { icon: Lightbulb, title: "Manutenção Preventiva", desc: "Agende revisões estéticas trimestrais automaticamente no calendário do cliente." },
  ];

  if (isLoading) {
    return <div className="p-6 text-muted-foreground">Carregando análise de lifetime...</div>;
  }

  const cardCls = "rounded-2xl bg-card/40 backdrop-blur-xl border border-border/40 shadow-xl";

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
            Customer Lifetime
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Análise automática do tempo de vida dos seus clientes na Reset.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Inativo após:</span>
          {[30, 60, 90, 120].map((d) => (
            <button
              key={d}
              onClick={() => setInactiveDays(d)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border"
              style={{
                background: inactiveDays === d ? ACCENT : "transparent",
                color: inactiveDays === d ? "#000" : "hsl(var(--muted-foreground))",
                borderColor: inactiveDays === d ? ACCENT : "hsl(var(--border))",
              }}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Hero insight */}
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
        className={`${cardCls} p-6 sm:p-8 relative overflow-hidden`}
        style={{ background: `linear-gradient(135deg, ${ACCENT}10, transparent 70%)` }}
      >
        <Sparkles className="absolute top-4 right-4 w-5 h-5" style={{ color: ACCENT }} />
        <p className="text-sm text-muted-foreground mb-2">Análise consolidada</p>
        <p className="text-lg sm:text-2xl font-bold leading-snug">
          Dos <span style={{ color: ACCENT }}>{analytics.total}</span> clientes cadastrados,{" "}
          <span style={{ color: GREEN }}>{analytics.activeCount}</span> permanecem ativos.<br />
          Os recorrentes ficam em média{" "}
          <span style={{ color: ACCENT }}>{fmtMonths(analytics.avgLifetime)}</span> na Reset antes de se tornarem inativos.
        </p>
      </motion.div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Kpi icon={Clock} label="Lifetime médio" value={fmtMonths(analytics.avgLifetime)} accent={ACCENT} />
        <Kpi icon={UserX} label="Tempo até abandono" value={fmtMonths(analytics.avgAbandon)} accent={DEAD} />
        <Kpi icon={UserCheck} label="Taxa de retenção" value={`${analytics.retentionRate.toFixed(1)}%`} accent={GREEN} />
        <Kpi icon={Repeat} label="Taxa de recorrência" value={`${analytics.recurrenceRate.toFixed(1)}%`} accent={BLUE} />
        <Kpi icon={TrendingUp} label="Taxa de reativação" value={`${analytics.reactivationRate.toFixed(1)}%`} accent={ACCENT} />
        <Kpi icon={Clock} label="Intervalo entre visitas" value={`${Math.round(analytics.avgGap)} dias`} accent={BLUE} />
        <Kpi icon={Wrench2} label="Serviços/cliente" value={analytics.avgServicesPerClient.toFixed(1)} accent={GREEN} />
        <Kpi icon={Award} label="Ticket recorrente vs ocasional" value={`${analytics.ticketMultiple.toFixed(1)}x`} accent={ACCENT} />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${cardCls} p-5`}>
          <h3 className="font-bold text-sm mb-4">Curva de Retenção (% ativos por idade)</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={analytics.retentionCurve}>
              <defs>
                <linearGradient id="ret" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={ACCENT} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
              <Area type="monotone" dataKey="retencao" stroke={ACCENT} fill="url(#ret)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className={`${cardCls} p-5`}>
          <h3 className="font-bold text-sm mb-4">Recorrência mensal</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={analytics.monthly}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="ativos" fill={ACCENT} name="Atendidos" />
              <Bar dataKey="novos" fill={GREEN} name="Novos" />
              <Bar dataKey="perdidos" fill={DEAD} name="Perdidos" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className={`${cardCls} p-5`}>
          <h3 className="font-bold text-sm mb-4">Ativos vs Inativos</h3>
          <div className="flex items-center justify-around py-8">
            <Donut value={analytics.activeCount} total={analytics.total} color={GREEN} label="Ativos" />
            <Donut value={analytics.inactiveCount} total={analytics.total} color={DEAD} label="Inativos" />
            <Donut value={analytics.recurringCount} total={analytics.total} color={ACCENT} label="Recorrentes" />
          </div>
        </div>

        <div className={`${cardCls} p-5`}>
          <h3 className="font-bold text-sm mb-4">Serviços que mais fidelizam</h3>
          {analytics.topRetentionTypes.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Sem dados suficientes ainda.</p>
          ) : (
            <div className="space-y-3 pt-2">
              {analytics.topRetentionTypes.map((t) => (
                <div key={t.tipo}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold">{t.tipo}</span>
                    <span className="text-muted-foreground">{t.taxa}% recorrência ({t.total} clientes)</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted/30 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }} animate={{ width: `${t.taxa}%` }}
                      transition={{ duration: 0.8 }}
                      className="h-full rounded-full"
                      style={{ background: ACCENT }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Insights */}
      <div className={`${cardCls} p-5`}>
        <div className="flex items-center gap-2 mb-4">
          <Lightbulb className="w-5 h-5" style={{ color: ACCENT }} />
          <h3 className="font-bold text-sm">Insights automáticos</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((i, idx) => {
            const color = i.tone === "good" ? GREEN : i.tone === "bad" ? DEAD : BLUE;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="flex gap-3 p-3 rounded-xl border border-border/40 bg-muted/10"
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: `${color}20`, border: `1px solid ${color}40` }}>
                  <i.icon className="w-4 h-4" style={{ color }} />
                </div>
                <p className="text-sm leading-snug">{i.text}</p>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* At risk + Suggestions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`${cardCls} p-5`}>
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5" style={{ color: "#f59e0b" }} />
            <h3 className="font-bold text-sm">Clientes em risco de abandono</h3>
          </div>
          {analytics.atRisk.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nenhum cliente em risco no momento. 🎉</p>
          ) : (
            <div className="space-y-2">
              {analytics.atRisk.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg border border-border/30 bg-muted/5">
                  <div>
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.visits} visitas · ticket R$ {(c.revenue / Math.max(c.visits, 1)).toFixed(0)}</p>
                  </div>
                  <span className="text-xs font-bold px-2 py-1 rounded" style={{ background: "#f59e0b20", color: "#f59e0b" }}>
                    {c.daysSince}d sem voltar
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${cardCls} p-5`}>
          <div className="flex items-center gap-2 mb-4">
            <Target className="w-5 h-5" style={{ color: ACCENT }} />
            <h3 className="font-bold text-sm">Sugestões para aumentar o lifetime</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {suggestions.map((s, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -2 }}
                className="p-3 rounded-xl border border-border/40 bg-muted/10"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <s.icon className="w-4 h-4" style={{ color: ACCENT }} />
                  <p className="text-sm font-bold">{s.title}</p>
                </div>
                <p className="text-xs text-muted-foreground leading-snug">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function Kpi({ icon: Icon, label, value, accent }: { icon: any; label: string; value: string; accent: string }) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="rounded-xl bg-card/40 backdrop-blur-xl border border-border/40 p-4 shadow-lg"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
        <div className="w-7 h-7 rounded-lg flex items-center justify-center"
          style={{ background: `${accent}20`, border: `1px solid ${accent}40` }}>
          <Icon className="w-3.5 h-3.5" style={{ color: accent }} />
        </div>
      </div>
      <p className="text-xl sm:text-2xl font-black tracking-tight" style={{ color: accent }}>{value}</p>
    </motion.div>
  );
}

function Donut({ value, total, color, label }: { value: number; total: number; color: string; label: string }) {
  const pct = total ? (value / total) * 100 : 0;
  const r = 36, c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-24 h-24">
        <svg viewBox="0 0 100 100" className="-rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="8" opacity="0.3" />
          <motion.circle
            cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
            initial={{ strokeDasharray: `0 ${c}` }}
            animate={{ strokeDasharray: `${(pct / 100) * c} ${c}` }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-black">{value}</span>
          <span className="text-[10px] text-muted-foreground">{pct.toFixed(0)}%</span>
        </div>
      </div>
      <span className="text-xs font-semibold">{label}</span>
    </div>
  );
}

// Inline Wrench icon alias to avoid collision
function Wrench2(props: any) {
  return <Repeat {...props} />;
}
