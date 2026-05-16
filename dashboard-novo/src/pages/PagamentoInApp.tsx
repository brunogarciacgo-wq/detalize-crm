import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
} from "recharts";
import {
  DollarSign, CreditCard, Smartphone, MapPin, Clock, CheckCircle2, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

// ── Types ───────────────────────────────────────────────────────────────────
type PayMethod = "pix" | "card" | "local";
type PayStatus = "confirmado" | "pendente";

interface Payment {
  id: string;
  data: string;
  cliente: string;
  servico: string;
  metodo: PayMethod;
  valor: number;
  status: PayStatus;
}

const METHOD_COLORS: Record<PayMethod, string> = { pix: "#32bcad", card: "#3b82f6", local: "#fff000" };
const METHOD_LABELS: Record<PayMethod, string> = { pix: "PIX", card: "Cartao", local: "Local" };
const METHOD_ICONS: Record<PayMethod, any> = { pix: Smartphone, card: CreditCard, local: MapPin };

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

function MethodBadge({ method, isDark }: { method: PayMethod; isDark: boolean }) {
  const color = METHOD_COLORS[method] || "#888";
  const Icon = METHOD_ICONS[method] || DollarSign;
  const label = METHOD_LABELS[method] || method;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
      style={{ background: `${color}18`, color: color, border: `1px solid ${color}30` }}>
      <Icon className="w-3 h-3" />
      {label}
    </span>
  );
}

function normalizePayMethod(method: string): PayMethod {
  const m = method?.toLowerCase() || "";
  if (m.includes("pix")) return "pix";
  if (m.includes("cart") || m.includes("credit") || m.includes("debit") || m.includes("credito") || m.includes("debito")) return "card";
  return "local";
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function PagamentoInApp() {
  const c = useColors();
  const { user } = useAuth();
  const [tab, setTab] = useState<"recebidos" | "pendentes">("recebidos");

  // ── Fetch services as payments ──
  const { data: rawServices = [], isLoading } = useQuery({
    queryKey: ["payments-inapp", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("services")
        .select("id, service_date, service_type, value, payment_method, current_status, client_id, clients!inner(name)")
        .eq("owner_id", user.id)
        .order("service_date", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // ── Transform into Payment[] ──
  const payments: Payment[] = useMemo(() => {
    return rawServices.map((s: any) => ({
      id: s.id,
      data: s.service_date,
      cliente: s.clients?.name || "Cliente",
      servico: s.service_type || "Servico",
      metodo: normalizePayMethod(s.payment_method),
      valor: Number(s.value || 0),
      status: (s.current_status === "received" || s.current_status === "completed") ? "confirmado" as const : "pendente" as const,
    }));
  }, [rawServices]);

  const confirmed = payments.filter(p => p.status === "confirmado");
  const totalRecebido = confirmed.reduce((s, p) => s + p.valor, 0);
  const pixTotal = confirmed.filter(p => p.metodo === "pix").reduce((s, p) => s + p.valor, 0);
  const cardTotal = confirmed.filter(p => p.metodo === "card").reduce((s, p) => s + p.valor, 0);
  const localTotal = confirmed.filter(p => p.metodo === "local").reduce((s, p) => s + p.valor, 0);
  const pendingTotal = payments.filter(p => p.status === "pendente").reduce((s, p) => s + p.valor, 0);

  const PIE_DATA = [
    { name: "PIX", value: pixTotal },
    { name: "Cartao", value: cardTotal },
    { name: "Local", value: localTotal },
  ].filter(d => d.value > 0);
  const PIE_COLORS_ARR = ["#32bcad", "#3b82f6", "#fff000"];

  const kpis = [
    { label: "Total Recebido", value: `R$ ${totalRecebido.toLocaleString("pt-BR")}`, sub: "confirmados", icon: DollarSign },
    { label: "PIX", value: `R$ ${pixTotal.toLocaleString("pt-BR")}`, sub: `${confirmed.filter(p => p.metodo === "pix").length} pagamentos`, icon: Smartphone },
    { label: "Cartao", value: `R$ ${cardTotal.toLocaleString("pt-BR")}`, sub: `${confirmed.filter(p => p.metodo === "card").length} pagamentos`, icon: CreditCard },
    { label: "Pendente", value: `R$ ${pendingTotal.toLocaleString("pt-BR")}`, sub: `${payments.filter(p => p.status === "pendente").length} aguardando`, icon: Clock },
  ];

  const displayPayments = tab === "recebidos"
    ? payments.filter(p => p.status === "confirmado")
    : payments.filter(p => p.status === "pendente");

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

      {/* Tabs + Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Table Section */}
        <motion.div variants={up} className="lg:col-span-2">
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            {/* Tab Switcher */}
            <div className="flex items-center gap-2 mb-4">
              {(["recebidos", "pendentes"] as const).map(t => (
                <button key={t} onClick={() => setTab(t)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    background: tab === t ? c.accent : c.inputBg,
                    color: tab === t ? "#040404" : c.textSecondary,
                    border: `1px solid ${tab === t ? c.accent : c.inputBorder}`,
                  }}>
                  {t === "recebidos" ? "Recebimentos" : "Pendentes"}
                </button>
              ))}
            </div>

            {/* Table Header */}
            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-2">Data</div>
              <div className="col-span-3">Cliente</div>
              <div className="col-span-2">Servico</div>
              <div className="col-span-2">Metodo</div>
              <div className="col-span-2 text-right">Valor</div>
              <div className="col-span-1 text-right">Status</div>
            </div>

            {displayPayments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <DollarSign className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>
                  {tab === "pendentes" ? "Nenhum pagamento pendente" : "Nenhum pagamento pelo app ainda"}
                </p>
              </div>
            ) : (
              displayPayments.map((p, i) => (
                <motion.div key={p.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl"
                  style={{ borderBottom: i < displayPayments.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs" style={{ color: c.textSecondary }}>{new Date(p.data + "T00:00:00").toLocaleDateString("pt-BR")}</span>
                  </div>
                  <div className="col-span-3 flex items-center">
                    <span className="text-xs font-semibold" style={{ color: c.textPrimary }}>{p.cliente}</span>
                  </div>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs" style={{ color: c.textSecondary }}>{p.servico}</span>
                  </div>
                  <div className="col-span-2 flex items-center">
                    <MethodBadge method={p.metodo} isDark={c.isDark} />
                  </div>
                  <div className="col-span-2 flex items-center justify-end">
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                      R$ {p.valor.toLocaleString("pt-BR")}
                    </span>
                  </div>
                  <div className="col-span-1 flex items-center justify-end">
                    {p.status === "confirmado" ? (
                      <CheckCircle2 className="w-4 h-4" style={{ color: "#22c55e" }} />
                    ) : (
                      <Clock className="w-4 h-4" style={{ color: "#f59e0b" }} />
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </GlassCard>
        </motion.div>

        {/* Pie Chart */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Distribuicao por Metodo</h3>
            {PIE_DATA.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[220px] gap-3">
                <DollarSign className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum dado disponivel</p>
              </div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={PIE_DATA} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={45} stroke="none">
                      {PIE_DATA.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS_ARR[i]} />
                      ))}
                    </Pie>
                    <Tooltip content={({ active, payload }: any) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                          <span style={{ color: c.isDark ? "#fff" : "#0a0a0a", fontSize: 13, fontWeight: 600 }}>
                            {payload[0]?.name}: R$ {Number(payload[0]?.value).toLocaleString("pt-BR")}
                          </span>
                        </div>
                      );
                    }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-col gap-2 mt-2">
                  {PIE_DATA.map((d, i) => (
                    <div key={d.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded" style={{ background: PIE_COLORS_ARR[i] }} />
                        <span className="text-xs font-medium" style={{ color: c.textSecondary }}>{d.name}</span>
                      </div>
                      <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                        R$ {d.value.toLocaleString("pt-BR")}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </GlassCard>
        </motion.div>
      </div>
    </motion.div>
  );
}
