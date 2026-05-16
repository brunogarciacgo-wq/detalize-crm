import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Loader2, LogOut, Calendar, Car, History, Gift, Award, User,
  Plus, ChevronRight, TrendingUp, Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

const BRL = (n: number) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const fmtDate = (s?: string) => {
  if (!s) return "-";
  const d = new Date(s.length <= 10 ? s + "T00:00:00" : s);
  return d.toLocaleDateString("pt-BR");
};

type Overview = {
  success: boolean;
  client?: {
    id: string; name: string; phone: string; email?: string; cpf?: string;
    birth_date?: string; cashback_balance: number; loyalty_level: string;
  };
  vehicles?: Array<{ id: string; brand: string; model: string; plate: string; color: string; year?: number }>;
  services?: Array<{ id: string; service_type: string; value: number; service_date: string; payment_method: string; vehicle_type: string; is_permuta: boolean }>;
  appointments?: Array<{ id: string; service_type: string; appointment_date: string; appointment_time: string; status: string; work_status: string; estimated_value: number }>;
  cashback_movs?: Array<{ id: string; type: "credit" | "debit"; amount: number; balance_after: number; reason: string; source: string; created_at: string }>;
  loyalty?: { total_points: number; points_per_hundred: number };
  error?: string;
};

const STATUS_COLOR: Record<string, string> = {
  pending: "#fbbf24", confirmed: "#60a5fa", in_progress: "#a78bfa",
  completed: "#22c55e", cancelled: "#f87171",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "Pendente", confirmed: "Confirmado", in_progress: "Em andamento",
  completed: "Concluído", cancelled: "Cancelado",
};

export default function ClientArea() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Overview | null>(null);
  const [tab, setTab] = useState<"overview" | "history" | "appointments" | "vehicles" | "cashback">("overview");

  const load = async () => {
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) { navigate("/portal/login"); return; }
      const { data: result, error } = await supabase.rpc("get_portal_overview" as any);
      if (error) {
        toast.error(error.message || "Erro ao carregar dados.");
        setData(null);
      } else {
        setData(result as Overview);
      }
    } catch (e: any) {
      toast.error(e?.message || "Erro ao carregar.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/portal/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#040404] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#fff000]" />
      </div>
    );
  }

  if (!data?.success || !data.client) {
    return (
      <div className="min-h-screen bg-[#040404] flex items-center justify-center p-6">
        <Card className="bg-white/5 border-white/10 p-6 max-w-sm text-center">
          <p className="text-white/70 text-sm mb-4">
            {data?.error || "Não conseguimos carregar sua área. Faça login novamente."}
          </p>
          <Button onClick={handleLogout} className="bg-[#fff000] text-[#040404] hover:bg-[#fff000]/90 w-full">
            Voltar para login
          </Button>
        </Card>
      </div>
    );
  }

  const c = data.client;
  const vehicles = data.vehicles || [];
  const services = data.services || [];
  const appts = data.appointments || [];
  const movs = data.cashback_movs || [];
  const points = data.loyalty?.total_points || 0;
  const upcoming = appts.filter(a => a.status !== "cancelled" && a.status !== "completed");

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "#040404" }}>
      {/* Background glow */}
      <div className="absolute top-[-150px] right-[-100px] w-[500px] h-[500px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(255,240,0,0.05) 0%, transparent 70%)" }} />
      <div className="absolute bottom-[-120px] left-[-80px] w-[400px] h-[400px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(255,240,0,0.03) 0%, transparent 70%)" }} />

      <div className="relative z-10 max-w-3xl mx-auto px-4 py-6 pb-24">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <img src="/logo-reset.jpg" alt="Reset" className="h-10 w-10 rounded-xl object-cover"
              style={{ boxShadow: "0 0 18px rgba(255,240,0,0.2)" }} />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/40">Bem-vindo,</p>
              <h1 className="text-base font-bold text-white truncate max-w-[180px]"
                style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
                {c.name}
              </h1>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout}
            className="text-white/50 hover:text-white hover:bg-white/[0.06] gap-1.5">
            <LogOut className="h-4 w-4" />
            <span className="text-xs">Sair</span>
          </Button>
        </div>

        {/* Top stat cards */}
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-2 gap-3 mb-4"
        >
          <Card className="bg-gradient-to-br from-[#fff000]/[0.12] to-[#fff000]/[0.04] border-[#fff000]/30 p-4">
            <div className="flex items-center gap-2 mb-1">
              <Wallet className="h-3.5 w-3.5 text-[#fff000]" />
              <span className="text-[10px] uppercase tracking-wider text-[#fff000]/80 font-semibold">Cashback</span>
            </div>
            <p className="text-2xl font-bold text-white" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
              {BRL(c.cashback_balance)}
            </p>
            <p className="text-[10px] text-white/40 mt-0.5">Saldo disponível</p>
          </Card>
          <Card className="bg-white/[0.03] border-white/10 p-4">
            <div className="flex items-center gap-2 mb-1">
              <Award className="h-3.5 w-3.5 text-white/60" />
              <span className="text-[10px] uppercase tracking-wider text-white/50 font-semibold">Fidelidade</span>
            </div>
            <p className="text-2xl font-bold text-white" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
              {points} <span className="text-sm font-normal text-white/40">pts</span>
            </p>
            <p className="text-[10px] text-white/40 mt-0.5 capitalize">Nível {c.loyalty_level}</p>
          </Card>
        </motion.div>

        {/* CTA: Agendar */}
        <Button
          onClick={() => navigate("/portal/agendar")}
          className="w-full bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90 h-12 mb-5 gap-2"
        >
          <Plus className="h-4 w-4" />
          Agendar novo serviço
        </Button>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 overflow-x-auto pb-1 -mx-1 px-1">
          {([
            { k: "overview", label: "Visão geral", icon: TrendingUp },
            { k: "appointments", label: "Agendamentos", icon: Calendar },
            { k: "history", label: "Histórico", icon: History },
            { k: "vehicles", label: "Veículos", icon: Car },
            { k: "cashback", label: "Cashback", icon: Gift },
          ] as const).map(t => (
            <button key={t.k} onClick={() => setTab(t.k)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                tab === t.k
                  ? "bg-[#fff000] text-[#040404]"
                  : "bg-white/[0.04] text-white/60 hover:text-white hover:bg-white/[0.08]"
              }`}>
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {tab === "overview" && (
          <div className="space-y-4">
            {/* Profile card */}
            <Card className="bg-white/[0.03] border-white/10 p-4">
              <div className="flex items-center gap-2 mb-3">
                <User className="h-4 w-4 text-[#fff000]" />
                <h3 className="text-sm font-bold text-white">Meu perfil</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <Info label="WhatsApp" value={c.phone} />
                <Info label="E-mail" value={c.email || "-"} />
                <Info label="CPF" value={c.cpf || "-"} />
                <Info label="Nascimento" value={c.birth_date ? fmtDate(c.birth_date) : "-"} />
              </div>
            </Card>

            {/* Upcoming */}
            <Card className="bg-white/[0.03] border-white/10 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#fff000]" />
                  <h3 className="text-sm font-bold text-white">Próximos agendamentos</h3>
                </div>
                {upcoming.length > 0 && (
                  <button onClick={() => setTab("appointments")} className="text-[11px] text-white/50 hover:text-white inline-flex items-center gap-0.5">
                    Ver todos <ChevronRight className="h-3 w-3" />
                  </button>
                )}
              </div>
              {upcoming.length === 0 ? (
                <p className="text-xs text-white/40 text-center py-3">Nenhum agendamento ativo.</p>
              ) : (
                <div className="space-y-2">
                  {upcoming.slice(0, 3).map(a => (
                    <ApptRow key={a.id} a={a} />
                  ))}
                </div>
              )}
            </Card>

            {/* Recent history */}
            <Card className="bg-white/[0.03] border-white/10 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-[#fff000]" />
                  <h3 className="text-sm font-bold text-white">Últimos serviços</h3>
                </div>
                {services.length > 0 && (
                  <button onClick={() => setTab("history")} className="text-[11px] text-white/50 hover:text-white inline-flex items-center gap-0.5">
                    Ver todos <ChevronRight className="h-3 w-3" />
                  </button>
                )}
              </div>
              {services.length === 0 ? (
                <p className="text-xs text-white/40 text-center py-3">Nenhum serviço realizado ainda.</p>
              ) : (
                <div className="space-y-2">
                  {services.slice(0, 3).map(s => (
                    <div key={s.id} className="flex items-center justify-between p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white truncate">{s.service_type}</p>
                        <p className="text-[10px] text-white/40">{fmtDate(s.service_date)} · {s.payment_method}</p>
                      </div>
                      <p className="text-xs font-bold text-[#fff000] ml-2">{s.is_permuta ? "Permuta" : BRL(s.value)}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === "appointments" && (
          <Card className="bg-white/[0.03] border-white/10 p-4">
            <h3 className="text-sm font-bold text-white mb-3">Meus agendamentos</h3>
            {appts.length === 0 ? (
              <p className="text-xs text-white/40 text-center py-6">Você ainda não possui agendamentos.</p>
            ) : (
              <div className="space-y-2">
                {appts.map(a => <ApptRow key={a.id} a={a} />)}
              </div>
            )}
          </Card>
        )}

        {tab === "history" && (
          <Card className="bg-white/[0.03] border-white/10 p-4">
            <h3 className="text-sm font-bold text-white mb-3">Histórico de serviços</h3>
            {services.length === 0 ? (
              <p className="text-xs text-white/40 text-center py-6">Nenhum serviço realizado ainda.</p>
            ) : (
              <div className="space-y-2">
                {services.map(s => (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate">{s.service_type}</p>
                      <p className="text-[10px] text-white/40">
                        {fmtDate(s.service_date)} · {s.vehicle_type} · {s.payment_method}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-[#fff000] ml-3">
                      {s.is_permuta ? "Permuta" : BRL(s.value)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {tab === "vehicles" && (
          <Card className="bg-white/[0.03] border-white/10 p-4">
            <h3 className="text-sm font-bold text-white mb-3">Meus veículos</h3>
            {vehicles.length === 0 ? (
              <p className="text-xs text-white/40 text-center py-6">Nenhum veículo cadastrado.</p>
            ) : (
              <div className="space-y-2">
                {vehicles.map(v => (
                  <div key={v.id} className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                    <div className="flex items-center gap-2 mb-1">
                      <Car className="h-3.5 w-3.5 text-[#fff000]" />
                      <p className="text-sm font-semibold text-white">{v.brand} {v.model}</p>
                    </div>
                    <p className="text-[11px] text-white/50">
                      Placa <span className="font-mono text-white/80">{v.plate}</span> · {v.color}
                      {v.year ? ` · ${v.year}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {tab === "cashback" && (
          <Card className="bg-white/[0.03] border-white/10 p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white">Movimentações de cashback</h3>
              <p className="text-xs font-bold text-[#fff000]">{BRL(c.cashback_balance)}</p>
            </div>
            {movs.length === 0 ? (
              <p className="text-xs text-white/40 text-center py-6">Nenhuma movimentação ainda.</p>
            ) : (
              <div className="space-y-2">
                {movs.map(m => (
                  <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                    <div className="min-w-0 flex-1 pr-2">
                      <p className="text-xs font-semibold text-white truncate">{m.reason || (m.type === "credit" ? "Crédito" : "Débito")}</p>
                      <p className="text-[10px] text-white/40">{fmtDate(m.created_at)}</p>
                    </div>
                    <p className={`text-sm font-bold ${m.type === "credit" ? "text-emerald-400" : "text-rose-400"}`}>
                      {m.type === "credit" ? "+" : "−"}{BRL(m.amount)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] uppercase tracking-wider text-white/40 mb-0.5">{label}</p>
      <p className="text-xs text-white/90 truncate">{value}</p>
    </div>
  );
}

function ApptRow({ a }: { a: NonNullable<Overview["appointments"]>[number] }) {
  const color = STATUS_COLOR[a.status] || "#94a3b8";
  return (
    <div className="flex items-center justify-between p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white truncate">{a.service_type}</p>
        <p className="text-[10px] text-white/40">
          {fmtDate(a.appointment_date)} · {a.appointment_time?.slice(0, 5)}
        </p>
      </div>
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full ml-2 whitespace-nowrap"
        style={{ background: `${color}22`, color }}>
        {STATUS_LABEL[a.status] || a.status}
      </span>
    </div>
  );
}
