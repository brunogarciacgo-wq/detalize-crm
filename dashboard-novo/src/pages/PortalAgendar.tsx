import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Check, ChevronRight, ChevronLeft, Calendar as CalIcon,
  Clock, Sparkles, Car, User, Phone, Mail, CheckCircle2, Gift, MessageCircle,
  ShieldCheck, Zap, Star, Flame, TrendingUp, ArrowRight, Trophy, AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type Service = {
  id: string;
  name: string;
  duration_minutes: number;
  price?: number;
  value?: number;
  description?: string | null;
  vehicle_type?: string | null;
  popular?: boolean;
  recommended?: boolean;
  image_url?: string | null;
};
type VType = { id: string; name: string };
type PMethod = { id: string; name: string };

const TIME_SLOTS = Array.from({ length: 21 }, (_, i) => {
  const h = 8 + Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  return `${String(h).padStart(2, "0")}:${m}`;
});

const DAY_END_MIN = 18 * 60 + 30; // 18:30 (último encerramento permitido)
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const fromMin = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

const DEFAULT_PRICE = 80;
const PRIMARY = "#fff000";

const STEP_LABELS = ["Serviços", "Data e horário", "Seu WhatsApp", "Confirmação"];

// Tiny floating particles for ambient luxury feel
function Particles() {
  const particles = useMemo(
    () => Array.from({ length: 28 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 2.5 + 0.8,
      duration: Math.random() * 18 + 14,
      delay: Math.random() * 12,
      opacity: Math.random() * 0.35 + 0.1,
    })), []
  );
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{ opacity: 0 }}
          animate={{
            y: [0, -800],
            opacity: [0, p.opacity, 0],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: "linear",
          }}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
            borderRadius: "50%",
            background: PRIMARY,
            boxShadow: `0 0 ${p.size * 4}px rgba(255,240,0,0.6)`,
          }}
        />
      ))}
    </div>
  );
}

export default function PortalAgendar() {
  const { slug = "reset" } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  const { data: portal, isLoading } = useQuery({
    queryKey: ["portal", slug],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_portal_by_slug" as any, { p_slug: slug });
      if (error) throw error;
      return data as any;
    },
  });

  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [vehicleType, setVehicleType] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [date, setDate] = useState<Date | undefined>();
  const [time, setTime] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [vBrand, setVBrand] = useState("");
  const [vModel, setVModel] = useState("");
  const [vPlate, setVPlate] = useState("");
  const [vColor, setVColor] = useState("");
  const [notes, setNotes] = useState("");
  const [existingClient, setExistingClient] = useState<any>(null);
  const [existingActive, setExistingActive] = useState<any[]>([]);
  const [dupModal, setDupModal] = useState<{ list: any[]; kind: "same_day" | "info" } | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

  // Pre-fill phone/name from logged-in client session (if any)
  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const u = data?.session?.user;
      const meta = (u?.user_metadata || {}) as any;
      if (meta?.phone) setPhone((p) => p || String(meta.phone));
      if (meta?.name) setName((n) => n || String(meta.name));
    });
    return () => { cancelled = true; };
  }, []);

  const allServices: Service[] = portal?.services || [];
  const vehicleTypes: VType[] = portal?.vehicle_types || [];
  const paymentMethods: PMethod[] = (portal?.payment_methods || []).filter(
    (p: PMethod) => !/permuta/i.test(p?.name || "")
  );
  const upsellsAll: any[] = portal?.upsells || [];
  const bundlesAll: any[] = portal?.bundles || [];
  const company = portal?.company || {};

  // Helper: price per service (price > value > default)
  const basePriceOf = (s: Service) => Number(s.price ?? s.value ?? DEFAULT_PRICE) || 0;

  // Promo prices accepted via upsell { serviceId: promoPrice }
  const [promoPrices, setPromoPrices] = useState<Record<string, number>>({});
  // Upsells already shown (so we don't re-prompt) { triggerId+offeredId: 'accepted'|'declined' }
  const [upsellShown, setUpsellShown] = useState<Record<string, boolean>>({});
  // Active upsell modal
  const [activeUpsell, setActiveUpsell] = useState<any | null>(null);
  // Conflict warning modal (when user tries to add service already included in selected parent)
  const [conflictWarn, setConflictWarn] = useState<{ child: Service; parent: Service } | null>(null);

  const priceOf = (s: Service) => promoPrices[s.id] ?? basePriceOf(s);

  // Services filtered strictly by chosen vehicle type. Only real services cadastrados pelo admin para esse tipo.
  const services: Service[] = useMemo(() => {
    if (!vehicleType) return [];
    return allServices.filter(
      (s) => s.vehicle_type === vehicleType && (s.active !== false) && (s.visible_in_portal !== false)
    );
  }, [allServices, vehicleType]);

  const selected = useMemo(
    () => services.filter((s) => selectedServices.includes(s.id)),
    [services, selectedServices]
  );

  // Set of services that are "included" (don't count toward total/duration)
  // because a selected parent already includes them
  const includedSet = useMemo(() => {
    const set = new Set<string>();
    selectedServices.forEach((parentId) => {
      bundlesAll
        .filter((b) => b.parent_service_id === parentId)
        .forEach((b) => {
          if (selectedServices.includes(b.included_service_id)) {
            set.add(b.included_service_id);
          }
        });
    });
    return set;
  }, [selectedServices, bundlesAll]);

  // For every selected parent, list included child services (whether selected or not — for display)
  const inclusionsByParent = useMemo(() => {
    const map: Record<string, Service[]> = {};
    selectedServices.forEach((parentId) => {
      const incs = bundlesAll
        .filter((b) => b.parent_service_id === parentId)
        .map((b) => allServices.find((s) => s.id === b.included_service_id))
        .filter(Boolean) as Service[];
      if (incs.length) map[parentId] = incs;
    });
    return map;
  }, [selectedServices, bundlesAll, allServices]);

  const total = selected.reduce(
    (sum, s) => sum + (includedSet.has(s.id) ? 0 : priceOf(s)), 0
  );
  const totalMinutes = selected.reduce(
    (sum, s) => sum + (includedSet.has(s.id) ? 0 : (s.duration_minutes || 60)), 0
  );
  const savings = selected.reduce(
    (sum, s) => sum + (includedSet.has(s.id) ? basePriceOf(s) : 0), 0
  );
  // Programa Fidelidade Reset: 1 ponto a cada R$10
  const loyaltyPoints = Math.max(Math.floor(total / 10), 0);

  // Reset selected services if vehicle type changes
  useEffect(() => {
    setSelectedServices([]);
    setPromoPrices({});
    setUpsellShown({});
  }, [vehicleType]);

  // Toggle service with smart conflict + upsell logic
  const toggleService = (s: Service) => {
    const already = selectedServices.includes(s.id);
    if (already) {
      setSelectedServices((p) => p.filter((x) => x !== s.id));
      setPromoPrices((p) => {
        const { [s.id]: _, ...rest } = p; return rest;
      });
      return;
    }
    // Check if this service is included in any already-selected parent (conflict)
    const parentBundle = bundlesAll.find(
      (b) => b.included_service_id === s.id && selectedServices.includes(b.parent_service_id)
    );
    if (parentBundle) {
      const parent = allServices.find((x) => x.id === parentBundle.parent_service_id);
      if (parent) {
        setConflictWarn({ child: s, parent });
        return;
      }
    }
    // Add it
    setSelectedServices((p) => [...p, s.id]);

    // Trigger upsells for this service
    const upsellsForThis = upsellsAll
      .filter((u) => u.trigger_service_id === s.id)
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));
    const next = upsellsForThis.find((u) => {
      const offered = allServices.find((x) => x.id === u.offered_service_id);
      const key = `${u.trigger_service_id}:${u.offered_service_id}`;
      return offered && !selectedServices.includes(u.offered_service_id) && !upsellShown[key];
    });
    if (next) {
      const offered = allServices.find((x) => x.id === next.offered_service_id)!;
      setActiveUpsell({ ...next, _offered: offered, _trigger: s });
    }
  };

  const acceptUpsell = () => {
    if (!activeUpsell) return;
    const offered = activeUpsell._offered as Service;
    const promo = Number(activeUpsell.promo_price) || 0;
    setSelectedServices((p) => p.includes(offered.id) ? p : [...p, offered.id]);
    setPromoPrices((p) => ({ ...p, [offered.id]: promo }));
    setUpsellShown((p) => ({ ...p, [`${activeUpsell.trigger_service_id}:${activeUpsell.offered_service_id}`]: true }));
    setActiveUpsell(null);
  };
  const declineUpsell = () => {
    if (!activeUpsell) return;
    setUpsellShown((p) => ({ ...p, [`${activeUpsell.trigger_service_id}:${activeUpsell.offered_service_id}`]: true }));
    setActiveUpsell(null);
  };

  // Suggested combo (most popular = 2nd service if not selected yet) — only if no upsell pending
  const suggested = useMemo(() => {
    if (services.length < 2 || selectedServices.length === 0) return null;
    return services.find((s) => !selectedServices.includes(s.id)) || null;
  }, [services, selectedServices]);

  // ── Disponibilidade: busca horários ocupados na data selecionada ───────────
  const { data: busySlots = [], refetch: refetchBusy } = useQuery({
    queryKey: ["busy-slots", slug, date ? format(date, "yyyy-MM-dd") : null],
    enabled: !!date,
    staleTime: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_portal_busy_slots" as any, {
        p_slug: slug,
        p_date: format(date!, "yyyy-MM-dd"),
      });
      if (error) throw error;
      return (data as Array<{ start: string; end: string }>) || [];
    },
  });

  // Verifica se um horário cabe (sem conflito e dentro do expediente)
  const isSlotAvailable = (slot: string) => {
    const dur = totalMinutes || 60;
    const start = toMin(slot);
    const end = start + dur;
    if (end > DAY_END_MIN) return false;
    for (const b of busySlots) {
      const bs = toMin(b.start);
      const be = toMin(b.end);
      if (start < be && end > bs) return false;
    }
    return true;
  };

  // Limpa horário selecionado se ele se tornar indisponível (mudou serviços/data)
  useEffect(() => {
    if (time && !isSlotAvailable(time)) setTime("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busySlots, totalMinutes, date]);

  useEffect(() => {
    const clean = phone.replace(/\D/g, "");
    if (clean.length < 10) { setExistingClient(null); setExistingActive([]); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc("lookup_portal_client" as any, { p_slug: slug, p_phone: clean });
      const r = data as any;
      if (r?.found) {
        setExistingClient(r);
        if (!name) setName(r.client.name);
        if (r.vehicles?.[0] && !vPlate) {
          const v = r.vehicles[0];
          setVBrand(v.brand || ""); setVModel(v.model || "");
          setVPlate(v.plate || ""); setVColor(v.color || "");
        }
      } else setExistingClient(null);

      const { data: act } = await supabase.rpc("get_portal_active_appointments" as any, { p_slug: slug, p_phone: clean });
      const ar = act as any;
      setExistingActive(ar?.found ? (ar.appointments || []) : []);
    }, 500);
    return () => clearTimeout(t);
  }, [phone, slug]);

  const submitMutation = useMutation({
    mutationFn: async (opts?: { force?: boolean }) => {
      const finalName = name.trim() || existingClient?.client?.name || `Cliente ${phone.replace(/\D/g, "").slice(-4)}`;
      const { data, error } = await supabase.rpc("create_portal_appointment" as any, {
        p_slug: slug,
        p_name: finalName,
        p_phone: phone,
        p_email: email || null,
        p_vehicle_brand: vBrand || null,
        p_vehicle_model: vModel || null,
        p_vehicle_plate: vPlate || null,
        p_vehicle_color: vColor || null,
        p_vehicle_type: vehicleType,
        p_services: selected.map((s) => s.name).join(" + "),
        p_total_value: total,
        p_payment_method: (paymentMethod && !/permuta/i.test(paymentMethod)) ? paymentMethod : "A definir",
        p_date: format(date!, "yyyy-MM-dd"),
        p_time: time,
        p_notes: notes,
        p_force: opts?.force === true,
      });
      if (error) throw error;
      const r = data as any;
      if (r?.requires_confirmation) {
        setDupModal({ list: r.existing || [], kind: "same_day" });
        return null;
      }
      if (!r?.success) throw new Error("Falha ao agendar");
      return r;
    },
    onSuccess: (r) => {
      if (!r) return;
      setConfirmedId(r.appointment_id);
      setStep(4);
      setTimeout(() => {
        const url = buildWhatsAppUrl();
        if (url) {
          const a = document.createElement("a");
          a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
          document.body.appendChild(a); a.click(); a.remove();
        }
      }, 900);
    },
    onError: (e: any) => {
      const msg = String(e?.message || "Erro ao agendar");
      if (/reservado|sobrep|overlap|hor[aá]rio/i.test(msg)) {
        toast.error("Esse horário acabou de ser reservado. Escolha outro horário.");
        setTime("");
        refetchBusy();
        setStep(2);
      } else if (/já existe/i.test(msg)) {
        setDupModal({ list: existingActive, kind: "info" });
      } else {
        toast.error(msg);
      }
    },
  });

  const cancelExisting = async (apptId: string, thenForce = false) => {
    try {
      const { error } = await supabase.rpc("cancel_portal_appointment" as any, {
        p_slug: slug, p_phone: phone, p_appointment_id: apptId,
      });
      if (error) throw error;
      toast.success("Agendamento anterior cancelado.");
      setExistingActive((prev) => prev.filter((a) => a.id !== apptId));
      setDupModal(null);
      if (thenForce) submitMutation.mutate({ force: true });
    } catch (err: any) {
      toast.error(err?.message || "Não foi possível cancelar.");
    }
  };

  const buildWhatsAppUrl = () => {
    // Prioriza o WhatsApp da loja; se nao houver, usa o do cliente
    const shopRaw = (company?.phone || "").replace(/\D/g, "");
    const clientRaw = (phone || "").replace(/\D/g, "");
    const raw = shopRaw || clientRaw;
    const targetPhone = raw ? (raw.startsWith("55") ? raw : `55${raw}`) : "";
    const dataStr = date ? format(date, "dd/MM/yyyy") : "";
    const msg =
      `Olá! Acabei de agendar pelo portal online ✨\n\n` +
      `👤 *${name}*\n` +
      `🚗 ${vBrand} ${vModel} ${vPlate ? `(${vPlate.toUpperCase()})` : ""}\n` +
      `🛠️ ${selected.map(s => s.name).join(" + ")}\n` +
      `📅 ${dataStr} às ${time}\n` +
      `💳 ${paymentMethod}\n` +
      `💰 Total: R$ ${total.toFixed(2)}\n\n` +
      `Confirmando minha presença!`;
    return targetPhone
      ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const formatPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3").replace(/-$/, "");
    return d.replace(/(\d{2})(\d{5})(\d{0,4})/, "($1) $2-$3").replace(/-$/, "");
  };

  const canStep1 = selectedServices.length > 0 && vehicleType;
  const canStep2 = !!date && !!time;
  const canStep3 = phone.replace(/\D/g, "").length >= 10;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#040404]">
        <div className="relative">
          <div className="absolute inset-0 rounded-full blur-2xl" style={{ background: "rgba(255,240,0,0.4)" }} />
          <Loader2 className="w-10 h-10 animate-spin relative" style={{ color: PRIMARY }} />
        </div>
      </div>
    );
  }

  if (!portal || portal.error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#040404] text-white text-center p-6">
        <div>
          <h1 className="text-2xl font-bold mb-2">Estabelecimento não encontrado</h1>
          <p className="text-white/50">Verifique o link e tente novamente.</p>
        </div>
      </div>
    );
  }

  const visibleStep = step <= 3 ? step : 4;

  return (
    <div
      className="min-h-screen bg-[#040404] text-white relative overflow-x-hidden"
      style={{
        fontFamily: "'Inter', system-ui, sans-serif",
        maxWidth: "100vw",
        boxSizing: "border-box",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {/* Cinematic background layers */}
      <div className="fixed inset-0 pointer-events-none">
        {/* Animated gradient orbs */}
        <motion.div
          className="absolute top-[-200px] right-[-150px] w-[600px] h-[600px] rounded-full"
          animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          style={{ background: "radial-gradient(circle, rgba(255,240,0,0.08) 0%, transparent 70%)", filter: "blur(40px)" }}
        />
        <motion.div
          className="absolute bottom-[-200px] left-[-150px] w-[500px] h-[500px] rounded-full"
          animate={{ scale: [1.1, 1, 1.1], opacity: [0.4, 0.7, 0.4] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          style={{ background: "radial-gradient(circle, rgba(255,180,0,0.06) 0%, transparent 70%)", filter: "blur(50px)" }}
        />
        {/* Subtle grid */}
        <div className="absolute inset-0 opacity-[0.025]"
          style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)", backgroundSize: "64px 64px" }} />
        {/* Top vignette */}
        <div className="absolute inset-x-0 top-0 h-64" style={{ background: "linear-gradient(180deg, rgba(255,240,0,0.04), transparent)" }} />
      </div>

      <Particles />

      <div className="relative w-full max-w-2xl mx-auto px-4 sm:px-6 pt-6 sm:pt-12" style={{ boxSizing: "border-box", paddingBottom: "calc(env(safe-area-inset-bottom) + 160px)" }}>
        {/* PREMIUM HEADER */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-8"
        >
          <div className="flex items-center gap-4 mb-6">
            <div className="relative">
              {company.logo_url ? (
                <>
                  <div className="absolute inset-0 rounded-2xl blur-xl opacity-60" style={{ background: PRIMARY }} />
                  <img src={company.logo_url} alt="" className="relative w-16 h-16 rounded-2xl object-cover ring-1 ring-white/10" />
                </>
              ) : (
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl"
                  style={{ background: `linear-gradient(135deg, ${PRIMARY}, #d4c200)`, color: "#040404", boxShadow: "0 0 30px rgba(255,240,0,0.4)" }}>
                  {(company.company_name?.[0] || "R").toUpperCase()}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-[10px] uppercase tracking-[0.25em] font-semibold" style={{ color: PRIMARY }}>
                  Portal Premium
                </p>
                <div className="h-px flex-1" style={{ background: "linear-gradient(90deg, rgba(255,240,0,0.4), transparent)" }} />
              </div>
              <h1 className="text-xl sm:text-3xl font-black tracking-tight truncate" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
                {company.company_name || "Reset Estética"}
              </h1>
              <p className="text-xs text-white/40 mt-0.5">Agende sua experiência em segundos</p>
            </div>
          </div>

          {/* Trust badges */}
          {step < 4 && (
            <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-[11px] text-white/40 flex-wrap">
              <span className="flex items-center gap-1.5"><ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" style={{ color: PRIMARY }} /> Confirmação imediata</span>
              <span className="w-1 h-1 rounded-full bg-white/20" />
              <span className="flex items-center gap-1.5"><Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5" style={{ color: PRIMARY }} /> Sem cadastro</span>
              <span className="w-1 h-1 rounded-full bg-white/20 hidden sm:inline-block" />
              <span className="hidden sm:flex items-center gap-1.5"><Star className="w-3.5 h-3.5" style={{ color: PRIMARY }} /> Fidelidade Reset</span>
            </div>
          )}
        </motion.div>

        {/* PREMIUM STEPPER */}
        {step < 4 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="mb-8"
          >
            <div className="flex items-center justify-between mb-3 px-1">
              {STEP_LABELS.slice(0, 3).map((label, i) => {
                const idx = i + 1;
                const active = idx === visibleStep;
                const done = idx < visibleStep;
                return (
                  <div key={label} className="flex items-center gap-2">
                    <motion.div
                      animate={{ scale: active ? 1.1 : 1 }}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold relative"
                      style={{
                        background: done ? PRIMARY : active ? "rgba(255,240,0,0.15)" : "rgba(255,255,255,0.05)",
                        color: done ? "#040404" : active ? PRIMARY : "rgba(255,255,255,0.4)",
                        border: `1px solid ${done || active ? "rgba(255,240,0,0.5)" : "rgba(255,255,255,0.08)"}`,
                        boxShadow: active ? "0 0 20px rgba(255,240,0,0.4)" : "none",
                      }}
                    >
                      {done ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : idx}
                    </motion.div>
                    <span className={cn("text-xs font-medium hidden sm:inline", active ? "text-white" : "text-white/40")}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
            {/* Animated progress bar */}
            <div className="relative h-1 rounded-full overflow-hidden bg-white/5">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full"
                initial={false}
                animate={{ width: `${(visibleStep / 3) * 100}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  background: `linear-gradient(90deg, ${PRIMARY}, #ffd700)`,
                  boxShadow: `0 0 12px rgba(255,240,0,0.6)`,
                }}
              />
              <motion.div
                className="absolute inset-y-0 w-20 opacity-60"
                animate={{ x: ["-100%", "400%"] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}
                style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent)" }}
              />
            </div>
          </motion.div>
        )}

        {/* PROGRAMA FIDELIDADE RESET — pontos em tempo real */}
        {step < 4 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-6 relative overflow-hidden rounded-2xl"
          >
            <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, rgba(255,240,0,0.20), rgba(255,240,0,0.04) 55%, transparent)" }} />
            <motion.div
              className="absolute inset-0 opacity-50"
              animate={{ x: ["-100%", "100%"] }}
              transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
              style={{ background: "linear-gradient(90deg, transparent, rgba(255,240,0,0.18), transparent)" }}
            />
            <div className="relative px-4 py-3 flex items-center gap-3 border rounded-2xl" style={{ borderColor: "rgba(255,240,0,0.28)", boxShadow: "0 0 30px rgba(255,240,0,0.10) inset" }}>
              <motion.div
                animate={{ scale: [1, 1.15, 1], rotate: [0, 6, -6, 0] }}
                transition={{ duration: 2.4, repeat: Infinity }}
                className="relative flex-shrink-0"
              >
                <div className="absolute inset-0 rounded-full blur-md" style={{ background: PRIMARY, opacity: 0.55 }} />
                <div className="relative w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${PRIMARY}, #d4c200)` }}>
                  <Trophy className="w-5 h-5 text-black" strokeWidth={2.5} />
                </div>
              </motion.div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] uppercase tracking-[0.18em] font-bold" style={{ color: PRIMARY }}>🏆 Programa Fidelidade Reset</p>
                {loyaltyPoints > 0 ? (
                  <p className="text-sm font-semibold leading-tight">
                    Você ganhará{" "}
                    <motion.span
                      key={loyaltyPoints}
                      initial={{ scale: 1.25, color: "#fff" }}
                      animate={{ scale: 1, color: PRIMARY }}
                      transition={{ duration: 0.4 }}
                      className="font-black"
                      style={{ color: PRIMARY }}
                    >
                      {loyaltyPoints} {loyaltyPoints === 1 ? "ponto" : "pontos"}
                    </motion.span>{" "}
                    nesta experiência
                  </p>
                ) : (
                  <p className="text-sm font-semibold leading-tight">
                    Ganhe <span className="font-black" style={{ color: PRIMARY }}>1 ponto</span> a cada <span className="font-black" style={{ color: PRIMARY }}>R$10</span> gastos
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {/* STEP 1: Vehicle type FIRST, then services filtered by it */}
          {step === 1 && (
            <motion.div
              key="s1"
              initial={{ opacity: 0, x: 30, filter: "blur(8px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -30, filter: "blur(8px)" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* === STAGE A: Vehicle type === */}
              <div className="mb-6">
                <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
                  Qual é o seu veículo?
                </h2>
                <p className="text-sm text-white/50">
                  Escolha o tipo de veículo para ver os serviços e valores corretos
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 mb-8">
                {vehicleTypes.length === 0 && (
                  <p className="col-span-2 text-sm text-white/40">Nenhum tipo de veículo disponível.</p>
                )}
                {vehicleTypes.map((v) => {
                  const sel = vehicleType === v.name;
                  return (
                    <motion.button
                      key={v.id}
                      whileTap={{ scale: 0.97 }}
                      whileHover={{ y: -2 }}
                      onClick={() => setVehicleType(v.name)}
                      className="relative overflow-hidden rounded-2xl p-[1px] text-left transition-all"
                      style={{
                        background: sel
                          ? `linear-gradient(135deg, ${PRIMARY}, rgba(255,240,0,0.3), ${PRIMARY})`
                          : "linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))",
                      }}
                    >
                      <div
                        className="rounded-2xl px-4 py-5 sm:py-6 flex items-center gap-3"
                        style={{
                          background: sel ? "rgba(20,18,0,0.92)" : "rgba(12,12,12,0.92)",
                          backdropFilter: "blur(12px)",
                          boxShadow: sel ? "0 8px 30px rgba(255,240,0,0.18)" : "none",
                        }}
                      >
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{
                            background: sel ? `linear-gradient(135deg, ${PRIMARY}, #d4c200)` : "rgba(255,255,255,0.04)",
                            border: `1px solid ${sel ? "rgba(255,240,0,0.4)" : "rgba(255,255,255,0.08)"}`,
                            boxShadow: sel ? "0 0 18px rgba(255,240,0,0.4)" : "none",
                          }}
                        >
                          <Car className={cn("w-5 h-5", sel ? "text-black" : "text-white/60")} strokeWidth={2} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p
                            className="font-bold text-sm sm:text-base truncate"
                            style={{ color: sel ? PRIMARY : "rgba(255,255,255,0.95)" }}
                          >
                            {v.name}
                          </p>
                          <p className="text-[11px] text-white/40 truncate">
                            {allServices.filter((s) => !s.vehicle_type || s.vehicle_type === v.name).length} serviços
                          </p>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* === STAGE B: Services (only after vehicle type) === */}
              {!vehicleType ? (
                <div
                  className="rounded-2xl p-5 text-center mb-8"
                  style={{
                    background: "rgba(255,255,255,0.025)",
                    border: "1px dashed rgba(255,240,0,0.25)",
                  }}
                >
                  <Sparkles className="w-5 h-5 mx-auto mb-2" style={{ color: PRIMARY }} />
                  <p className="text-sm text-white/60">
                    Escolha primeiro o tipo de veículo para ver os serviços disponíveis.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
                        Serviços para <span style={{ color: PRIMARY }}>{vehicleType}</span>
                      </h3>
                      <p className="text-xs text-white/40">Combine quantos quiser no mesmo agendamento</p>
                    </div>
                  </div>

                  <div className="space-y-3 mb-6">
                    {services.length === 0 && (
                      <p className="text-sm text-white/40">Nenhum serviço disponível para este tipo de veículo.</p>
                    )}
                    {services.map((s, idx) => {
                      const sel = selectedServices.includes(s.id);
                      const isPopular = s.popular || (idx === 0 && !services.some((x) => x.popular));
                      const isRecommended = s.recommended;
                      return (
                        <motion.button
                          key={s.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => toggleService(s)}
                          className="group w-full text-left relative overflow-hidden rounded-2xl p-[1px] transition-all"
                          style={{
                            background: sel
                              ? `linear-gradient(135deg, ${PRIMARY}, rgba(255,240,0,0.3), ${PRIMARY})`
                              : "linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))",
                          }}
                        >
                          <div
                            className="relative rounded-2xl p-4 sm:p-5 flex items-start gap-4 transition-all"
                            style={{
                              background: sel ? "rgba(20,18,0,0.92)" : "rgba(12,12,12,0.92)",
                              backdropFilter: "blur(12px)",
                              boxShadow: sel ? "inset 0 0 30px rgba(255,240,0,0.1), 0 8px 30px rgba(255,240,0,0.15)" : "none",
                            }}
                          >
                            <div className="relative flex-shrink-0">
                              <div
                                className="w-12 h-12 rounded-xl flex items-center justify-center transition-all overflow-hidden"
                                style={{
                                  background: sel
                                    ? `linear-gradient(135deg, ${PRIMARY}, #d4c200)`
                                    : "rgba(255,255,255,0.04)",
                                  border: `1px solid ${sel ? "rgba(255,240,0,0.4)" : "rgba(255,255,255,0.08)"}`,
                                  boxShadow: sel ? "0 0 20px rgba(255,240,0,0.4)" : "none",
                                }}
                              >
                                {s.image_url ? (
                                  <img src={s.image_url} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <Sparkles className={cn("w-5 h-5", sel ? "text-black" : "text-white/60")} strokeWidth={2} />
                                )}
                              </div>
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                <p className="font-bold text-base" style={{ wordBreak: "break-word" }}>{s.name}</p>
                                {isPopular && !sel && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-1"
                                    style={{ background: "rgba(255,240,0,0.15)", color: PRIMARY, border: "1px solid rgba(255,240,0,0.25)" }}>
                                    <Flame className="w-2.5 h-2.5" /> Popular
                                  </span>
                                )}
                                {isRecommended && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-1"
                                    style={{ background: "rgba(74,222,128,0.12)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.25)" }}>
                                    <Star className="w-2.5 h-2.5" /> Recomendado
                                  </span>
                                )}
                              </div>
                              {s.description && (
                                <p className="text-xs text-white/45 mb-1.5 leading-relaxed" style={{ wordBreak: "break-word" }}>
                                  {s.description}
                                </p>
                              )}
                              <div className="flex items-center gap-3 text-xs text-white/50 flex-wrap">
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {s.duration_minutes || 60} min
                                </span>
                                <span className="w-1 h-1 rounded-full bg-white/20" />
                                <span className="font-semibold" style={{ color: sel ? PRIMARY : "rgba(255,255,255,0.7)" }}>
                                  R$ {priceOf(s).toFixed(2)}
                                </span>
                              </div>
                            </div>

                            <motion.div
                              animate={{ scale: sel ? [1, 1.2, 1] : 1 }}
                              transition={{ duration: 0.4 }}
                              className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                              style={{
                                background: sel ? PRIMARY : "transparent",
                                border: `1.5px solid ${sel ? PRIMARY : "rgba(255,255,255,0.15)"}`,
                                boxShadow: sel ? "0 0 12px rgba(255,240,0,0.5)" : "none",
                              }}
                            >
                              <AnimatePresence>
                                {sel && (
                                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                                    <Check className="w-4 h-4 text-black" strokeWidth={3.5} />
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </motion.div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>

                  {/* Smart suggestion */}
                  <AnimatePresence>
                    {suggested && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: "auto" }}
                        exit={{ opacity: 0, y: -10, height: 0 }}
                        className="mb-6 overflow-hidden"
                      >
                        <button
                          onClick={() => setSelectedServices((p) => [...p, suggested.id])}
                          className="w-full text-left p-3 rounded-xl flex items-center gap-3 group hover:bg-white/[0.04] transition-colors"
                          style={{ background: "rgba(255,255,255,0.02)", border: "1px dashed rgba(255,240,0,0.25)" }}
                        >
                          <TrendingUp className="w-4 h-4 flex-shrink-0" style={{ color: PRIMARY }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-white/50">Que tal adicionar também</p>
                            <p className="text-sm font-semibold truncate"><span style={{ color: PRIMARY }}>+ {suggested.name}</span></p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-white/40 group-hover:text-white group-hover:translate-x-1 transition-all" />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {/* Floating summary — fixed bottom on mobile, only when something selected */}
              <AnimatePresence>
                {selected.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 30 }}
                    transition={{ type: "spring", damping: 22 }}
                    className="fixed left-0 right-0 z-30 px-3 sm:px-4"
                    style={{
                      bottom: 0,
                      paddingBottom: "calc(env(safe-area-inset-bottom) + 10px)",
                      paddingTop: 8,
                      background: "linear-gradient(180deg, transparent, rgba(4,4,4,0.85) 30%, rgba(4,4,4,0.95))",
                      pointerEvents: "none",
                    }}
                  >
                    <div className="max-w-2xl mx-auto" style={{ pointerEvents: "auto" }}>
                      <div className="relative rounded-2xl overflow-hidden p-[1px]"
                        style={{ background: `linear-gradient(135deg, rgba(255,240,0,0.4), rgba(255,255,255,0.05) 60%)` }}>
                        <div className="rounded-2xl px-3 py-2.5 sm:p-4"
                          style={{
                            background: "rgba(8,8,8,0.94)",
                            backdropFilter: "blur(24px)",
                            boxShadow: "0 20px 60px rgba(0,0,0,0.6), 0 0 40px rgba(255,240,0,0.1)",
                          }}>
                          <div className="flex items-center justify-between gap-2 sm:gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] uppercase tracking-wider text-white/40 mb-0.5 truncate">
                                {selected.length} serv. · {totalMinutes} min · {vehicleType}
                              </p>
                              <motion.p
                                key={total}
                                initial={{ scale: 1.1, color: PRIMARY }}
                                animate={{ scale: 1 }}
                                className="text-xl sm:text-2xl font-black"
                                style={{ color: PRIMARY, fontFamily: "'Space Grotesk',sans-serif" }}
                              >
                                R$ {total.toFixed(2)}
                              </motion.p>
                            </div>
                            <PremiumButton disabled={!canStep1} onClick={() => setStep(2)}>
                              <span className="hidden xs:inline">Continuar</span>
                              <span className="xs:hidden">Próximo</span>
                              <ChevronRight className="w-4 h-4" />
                            </PremiumButton>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* STEP 2: Date / time / payment */}
          {step === 2 && (
            <motion.div
              key="s2"
              initial={{ opacity: 0, x: 30, filter: "blur(8px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -30, filter: "blur(8px)" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              <div>
                <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
                  Quando podemos te receber?
                </h2>
                <p className="text-sm text-white/50">Escolha a data e o horário ideais</p>
              </div>

              <Popover>
                <PopoverTrigger asChild>
                  <button
                    className={cn(
                      "w-full h-14 px-4 rounded-2xl flex items-center gap-3 transition-all hover:bg-white/[0.05]",
                    )}
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: `1px solid ${date ? "rgba(255,240,0,0.3)" : "rgba(255,255,255,0.08)"}`,
                      boxShadow: date ? "0 0 20px rgba(255,240,0,0.1)" : "none",
                    }}
                  >
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: date ? "rgba(255,240,0,0.12)" : "rgba(255,255,255,0.05)" }}>
                      <CalIcon className="w-4 h-4" style={{ color: date ? PRIMARY : "rgba(255,255,255,0.5)" }} />
                    </div>
                    <div className="flex-1 text-left">
                      <p className="text-[10px] uppercase tracking-wider text-white/40">Data</p>
                      <p className={cn("text-sm font-semibold", !date && "text-white/40")}>
                        {date ? format(date, "PPP", { locale: ptBR }) : "Escolher data"}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/30" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={date} onSelect={setDate}
                    disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                    initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
                </PopoverContent>
              </Popover>

              <AnimatePresence>
                {date && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-xs uppercase tracking-wider font-semibold text-white/50">Horário disponível</p>
                      {totalMinutes > 0 && (
                        <p className="text-[10px] text-white/40">
                          Duração total: <span className="text-white/70 font-semibold">{totalMinutes} min</span>
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {TIME_SLOTS.map((t) => {
                        const sel = time === t;
                        const available = isSlotAvailable(t);
                        const endLabel = available && totalMinutes > 0 ? fromMin(toMin(t) + totalMinutes) : null;
                        return (
                          <motion.button
                            key={t}
                            whileTap={available ? { scale: 0.92 } : undefined}
                            onClick={() => available && setTime(t)}
                            disabled={!available}
                            title={available ? (endLabel ? `${t} – ${endLabel}` : t) : "Horário indisponível"}
                            className="py-2.5 rounded-lg text-sm font-semibold transition-all relative"
                            style={{
                              background: !available
                                ? "rgba(255,255,255,0.015)"
                                : sel ? "rgba(255,240,0,0.12)" : "rgba(255,255,255,0.025)",
                              border: `1px solid ${
                                !available
                                  ? "rgba(255,255,255,0.04)"
                                  : sel ? "rgba(255,240,0,0.5)" : "rgba(255,255,255,0.06)"
                              }`,
                              color: !available
                                ? "rgba(255,255,255,0.22)"
                                : sel ? PRIMARY : "rgba(255,255,255,0.75)",
                              boxShadow: sel && available ? "0 0 14px rgba(255,240,0,0.25)" : "none",
                              cursor: available ? "pointer" : "not-allowed",
                              textDecoration: !available ? "line-through" : "none",
                            }}
                          >
                            {t}
                          </motion.button>
                        );
                      })}
                    </div>
                    {time && totalMinutes > 0 && (
                      <p className="text-[11px] text-white/50 mt-3">
                        Bloqueia de <span className="font-semibold" style={{ color: PRIMARY }}>{time}</span> até{" "}
                        <span className="font-semibold" style={{ color: PRIMARY }}>{fromMin(toMin(time) + totalMinutes)}</span>
                      </p>
                    )}
                    {TIME_SLOTS.every((t) => !isSlotAvailable(t)) && (
                      <p className="text-xs text-red-400 mt-3">
                        Nenhum horário disponível nesta data para a duração selecionada. Escolha outra data.
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setStep(1)}
                  className="px-5 h-12 rounded-xl font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>
                <PremiumButton disabled={!canStep2} onClick={() => setStep(3)} className="flex-1">
                  Continuar <ChevronRight className="w-4 h-4" />
                </PremiumButton>
              </div>
            </motion.div>
          )}

          {/* STEP 3: WhatsApp + opcionais + confirm */}
          {step === 3 && (
            <motion.div
              key="s3"
              initial={{ opacity: 0, x: 30, filter: "blur(8px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -30, filter: "blur(8px)" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              <div>
                <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>
                  Falta só seu WhatsApp
                </h2>
                <p className="text-sm text-white/50">Usaremos para confirmar o agendamento. Sem cadastro, sem senha.</p>
              </div>

              <Field icon={Phone} label="WhatsApp" value={formatPhone(phone)} onChange={(v) => setPhone(v)} type="tel" placeholder="(00) 00000-0000" autoFocus />

              <AnimatePresence>
                {existingClient && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, height: 0 }}
                    animate={{ opacity: 1, scale: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="px-4 py-3 rounded-xl flex items-center gap-3 overflow-hidden"
                    style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)" }}
                  >
                    <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-green-400 font-bold">Cliente reconhecido</p>
                      <p className="text-sm truncate">Bem-vindo de volta, <span className="font-bold">{existingClient.client.name}</span></p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {existingActive.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="px-4 py-3 rounded-xl flex items-start gap-3"
                    style={{ background: "rgba(255,240,0,0.06)", border: "1px solid rgba(255,240,0,0.3)", boxShadow: "0 0 24px rgba(255,240,0,0.08)" }}
                  >
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: PRIMARY }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] uppercase tracking-wider font-bold mb-1" style={{ color: PRIMARY }}>
                        Você já tem agendamento ativo
                      </p>
                      <p className="text-xs text-white/70">
                        Toque para revisar, alterar ou cancelar o agendamento atual antes de criar outro.
                      </p>
                      <button
                        onClick={() => setDupModal({ list: existingActive, kind: "info" })}
                        className="mt-2 text-xs font-semibold px-3 py-1.5 rounded-lg"
                        style={{ background: "rgba(255,240,0,0.15)", color: PRIMARY, border: "1px solid rgba(255,240,0,0.35)" }}
                      >
                        Ver agendamento
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Optional details collapsible */}
              <details className="group rounded-xl" open={!existingClient && !!phone && phone.replace(/\D/g, "").length >= 10 && !name}>
                <summary className="cursor-pointer list-none flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-white/60 hover:text-white transition-colors"
                  style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5" style={{ color: PRIMARY }} />
                    Adicionar mais detalhes (opcional)
                  </span>
                  <ChevronRight className="w-4 h-4 transition-transform group-open:rotate-90" />
                </summary>
                <div className="pt-3 space-y-3">
                  <Field icon={User} label="Nome" value={name} onChange={setName} placeholder="Como prefere ser chamado" />
                  <Field icon={Mail} label="E-mail" value={email} onChange={setEmail} type="email" placeholder="seu@email.com (opcional)" />
                  <div className="grid grid-cols-2 gap-3">
                    <Field icon={Car} label="Marca" value={vBrand} onChange={setVBrand} placeholder="Ex: Honda" />
                    <Field icon={Car} label="Modelo" value={vModel} onChange={setVModel} placeholder="Ex: Civic" />
                    <Field icon={Car} label="Placa" value={vPlate.toUpperCase()} onChange={(v) => setVPlate(v.toUpperCase())} placeholder="ABC-1D23" />
                    <Field icon={Car} label="Cor" value={vColor} onChange={setVColor} placeholder="Ex: Preto" />
                  </div>
                  <Textarea
                    placeholder="Observações (opcional)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="bg-white/[0.025] border-white/[0.08] text-white placeholder:text-white/30 min-h-[70px] rounded-xl"
                  />
                </div>
              </details>

              {/* Payment method - quick select */}
              {paymentMethods.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-wider font-semibold text-white/50 mb-2">Pagamento <span className="text-white/30 normal-case font-normal">(opcional)</span></p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {paymentMethods.map((p) => {
                      const sel = paymentMethod === p.name;
                      return (
                        <motion.button
                          key={p.id}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setPaymentMethod(sel ? "" : p.name)}
                          className="px-3 py-2.5 rounded-xl text-xs font-semibold transition-all"
                          style={{
                            background: sel ? "rgba(255,240,0,0.1)" : "rgba(255,255,255,0.025)",
                            border: `1px solid ${sel ? "rgba(255,240,0,0.45)" : "rgba(255,255,255,0.06)"}`,
                            color: sel ? PRIMARY : "rgba(255,255,255,0.75)",
                          }}
                        >
                          {p.name}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Premium summary */}
              <div className="relative rounded-2xl overflow-hidden p-[1px]"
                style={{ background: `linear-gradient(135deg, rgba(255,240,0,0.25), rgba(255,255,255,0.04))` }}>
                <div className="rounded-2xl p-4 space-y-2" style={{ background: "rgba(10,10,10,0.95)", backdropFilter: "blur(12px)" }}>
                  <div className="flex justify-between text-xs text-white/50">
                    <span>{selected.length} serviço{selected.length > 1 ? "s" : ""} · {totalMinutes} min</span>
                    <span>{date ? format(date, "dd/MM", { locale: ptBR }) : ""} {time}</span>
                  </div>
                  <div className="flex justify-between items-end">
                    <span className="font-semibold text-white/80 text-sm">Total</span>
                    <span className="font-black text-2xl" style={{ color: PRIMARY, fontFamily: "'Space Grotesk',sans-serif" }}>
                      R$ {total.toFixed(2)}
                    </span>
                  </div>
                  {loyaltyPoints > 0 && (
                    <div className="flex justify-between items-center pt-2 border-t border-white/10">
                      <span className="text-xs text-white/60 flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5" style={{ color: PRIMARY }} /> Pontos ganhos
                      </span>
                      <span className="text-sm font-bold" style={{ color: PRIMARY }}>{loyaltyPoints} pts</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStep(2)}
                  className="px-5 h-12 rounded-xl font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" /> Voltar
                </button>
                <PremiumButton disabled={!canStep3 || submitMutation.isPending} onClick={() => submitMutation.mutate()} className="flex-1">
                  {submitMutation.isPending ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Confirmando...</>
                  ) : (
                    <>Confirmar agendamento <Check className="w-4 h-4" /></>
                  )}
                </PremiumButton>
              </div>
            </motion.div>
          )}

          {/* STEP 4: Cinematic Confirmation */}
          {step === 4 && (
            <motion.div
              key="s4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="text-center py-6 relative"
            >
              {/* Golden glow burst */}
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 2, 1.5], opacity: [0, 0.6, 0.3] }}
                transition={{ duration: 1.5 }}
                className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full pointer-events-none"
                style={{ background: "radial-gradient(circle, rgba(255,240,0,0.4), transparent 70%)", filter: "blur(40px)" }}
              />

              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.2, type: "spring", damping: 12 }}
                className="relative w-24 h-24 mx-auto mb-6"
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: `conic-gradient(from 0deg, transparent, ${PRIMARY}, transparent)`,
                    padding: "2px",
                  }}
                >
                  <div className="w-full h-full rounded-full" style={{ background: "#040404" }} />
                </motion.div>
                <div className="absolute inset-2 rounded-full flex items-center justify-center"
                  style={{
                    background: `radial-gradient(circle, rgba(255,240,0,0.2), rgba(34,197,94,0.15))`,
                    border: "1px solid rgba(255,240,0,0.3)",
                    boxShadow: "0 0 50px rgba(255,240,0,0.4)",
                  }}>
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.6, type: "spring" }}>
                    <Check className="w-12 h-12" style={{ color: PRIMARY }} strokeWidth={3} />
                  </motion.div>
                </div>
              </motion.div>

              <motion.h2
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="text-2xl sm:text-3xl font-black mb-2 px-2"
                style={{ fontFamily: "'Space Grotesk',sans-serif" }}
              >
                Agendamento confirmado
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65 }}
                className="text-white/60 mb-8 text-sm max-w-sm mx-auto"
              >
                Seu veículo acaba de entrar para a <span style={{ color: PRIMARY }} className="font-semibold">experiência premium</span>. Preparamos tudo para você. ✨
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="text-left w-full max-w-sm mx-auto rounded-2xl overflow-hidden p-[1px] mb-6"
                style={{ background: `linear-gradient(135deg, rgba(255,240,0,0.3), rgba(255,255,255,0.04))`, boxSizing: "border-box" }}
              >
                <div className="rounded-2xl p-4 sm:p-5 space-y-3" style={{ background: "rgba(10,10,10,0.95)", backdropFilter: "blur(12px)" }}>
                  <Row label="Cliente" value={name} />
                  <Row label="Veículo" value={`${vBrand} ${vModel} · ${vPlate}`} />
                  <Row label="Serviços" value={selected.map(s => s.name).join(", ")} />
                  <Row label="Data" value={date ? `${format(date, "PPP", { locale: ptBR })} às ${time}` : ""} />
                  <Row label="Pagamento" value={paymentMethod} />
                  <div className="border-t border-white/10 pt-3 flex justify-between">
                    <span className="text-white/60">Total</span>
                    <span className="font-black text-lg" style={{ color: PRIMARY, fontFamily: "'Space Grotesk',sans-serif" }}>R$ {total.toFixed(2)}</span>
                  </div>
                  <motion.div
                    animate={{ scale: [1, 1.02, 1] }}
                    transition={{ duration: 2.5, repeat: Infinity }}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
                    style={{ background: "linear-gradient(135deg, rgba(255,240,0,0.12), rgba(255,240,0,0.04))", border: "1px solid rgba(255,240,0,0.25)" }}
                  >
                    <Trophy className="w-4 h-4 flex-shrink-0" style={{ color: PRIMARY }} />
                    <p className="text-xs">Você ganhou <span className="font-bold" style={{ color: PRIMARY }}>{loyaltyPoints} {loyaltyPoints === 1 ? "ponto" : "pontos"}</span> no Programa Fidelidade Reset</p>
                  </motion.div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1 }}
                className="flex flex-col gap-2.5 w-full max-w-sm mx-auto"
                style={{ paddingBottom: "max(env(safe-area-inset-bottom), 8px)" }}
              >
                <a
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] py-3.5 px-4 rounded-xl font-bold text-sm sm:text-base transition-all hover:scale-[1.02] active:scale-[0.98] relative overflow-hidden group text-center"
                  style={{ background: "linear-gradient(135deg, #25D366, #128C7E)", color: "#fff", boxShadow: "0 8px 30px rgba(37,211,102,0.4)", boxSizing: "border-box" }}
                >
                  <MessageCircle className="w-5 h-5 flex-shrink-0" />
                  <span className="truncate">Confirmar pelo WhatsApp</span>
                  <motion.div
                    className="absolute inset-0 opacity-0 group-hover:opacity-100"
                    style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)" }}
                    animate={{ x: ["-100%", "100%"] }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  />
                </a>
                <button
                  onClick={() => {
                    setStep(1); setSelectedServices([]); setName(""); setPhone(""); setEmail("");
                    setVBrand(""); setVModel(""); setVPlate(""); setVColor(""); setNotes("");
                    setDate(undefined); setTime(""); setPaymentMethod(""); setVehicleType(""); setConfirmedId(null);
                  }}
                  className="h-12 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors"
                >
                  Fazer outro agendamento
                </button>
              </motion.div>

              {/* Progressive registration upsell */}
              {(!email || !vPlate || !name) && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.2 }}
                  className="max-w-sm mx-auto mt-5 p-4 rounded-2xl text-left relative overflow-hidden"
                  style={{
                    background: "linear-gradient(135deg, rgba(255,240,0,0.08), rgba(255,255,255,0.02))",
                    border: "1px solid rgba(255,240,0,0.2)",
                  }}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: `linear-gradient(135deg, ${PRIMARY}, #d4c200)`, boxShadow: "0 0 20px rgba(255,240,0,0.3)" }}>
                      <Star className="w-4 h-4 text-black" strokeWidth={2.5} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold mb-0.5">Complete seu perfil VIP</p>
                      <p className="text-xs text-white/60 mb-3">Acumule <span style={{ color: PRIMARY }} className="font-bold">pontos de fidelidade</span>, histórico, nível VIP e reagendamento em 1 clique.</p>
                      <Link
                        to="/portal/login"
                        className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg transition-all hover:scale-105"
                        style={{ background: PRIMARY, color: "#040404" }}
                      >
                        Desbloquear benefícios <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="text-center mt-12 text-xs text-white/30">
          <Link to="/portal/login" className="hover:text-white/60 transition-colors">Já tem conta? Entrar</Link>
        </div>
      </div>

      {/* ── Upsell Modal ── */}
      <AnimatePresence>
        {activeUpsell && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-6"
            style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)" }}
            onClick={declineUpsell}
          >
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.97 }}
              transition={{ type: "spring", damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full sm:max-w-md overflow-hidden rounded-3xl p-[1.5px]"
              style={{ background: `linear-gradient(135deg, ${PRIMARY}, rgba(255,240,0,0.3), ${PRIMARY})` }}
            >
              <div className="relative rounded-3xl p-6"
                style={{ background: "rgba(10,10,10,0.96)", backdropFilter: "blur(24px)" }}>
                <motion.div
                  className="absolute -top-20 -right-20 w-64 h-64 rounded-full opacity-30 pointer-events-none"
                  animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
                  transition={{ duration: 3, repeat: Infinity }}
                  style={{ background: `radial-gradient(circle, ${PRIMARY}, transparent 70%)`, filter: "blur(40px)" }}
                />
                {activeUpsell.banner_url && (
                  <img src={activeUpsell.banner_url} alt="" className="w-full h-32 object-cover rounded-2xl mb-4" />
                )}
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full mb-3"
                  style={{ background: "rgba(255,240,0,0.15)", color: PRIMARY, border: "1px solid rgba(255,240,0,0.35)" }}>
                  <Flame className="w-3 h-3" /> {activeUpsell.title || "Oferta exclusiva online"}
                </span>
                <h3 className="text-2xl font-black mb-2"
                  style={{ fontFamily: "'Space Grotesk',sans-serif", color: "#fff" }}>
                  Adicione <span style={{ color: PRIMARY }}>{activeUpsell._offered.name}</span>
                </h3>
                {activeUpsell.message && (
                  <p className="text-sm text-white/70 mb-4 leading-relaxed">{activeUpsell.message}</p>
                )}
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-xs text-white/40">apenas</span>
                  <span className="text-3xl font-black" style={{ color: PRIMARY, fontFamily: "'Space Grotesk',sans-serif" }}>
                    +R$ {Number(activeUpsell.promo_price).toFixed(2)}
                  </span>
                  {basePriceOf(activeUpsell._offered) > Number(activeUpsell.promo_price) && (
                    <span className="text-sm line-through text-white/40">
                      de R$ {basePriceOf(activeUpsell._offered).toFixed(2)}
                    </span>
                  )}
                </div>
                {basePriceOf(activeUpsell._offered) > Number(activeUpsell.promo_price) && (
                  <p className="text-xs font-semibold mb-5" style={{ color: "#4ade80" }}>
                    Economia de R$ {(basePriceOf(activeUpsell._offered) - Number(activeUpsell.promo_price)).toFixed(2)}
                  </p>
                )}
                <div className="flex flex-col gap-2">
                  <button onClick={acceptUpsell}
                    className="w-full py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
                    style={{
                      background: `linear-gradient(135deg, ${PRIMARY}, #d4c200)`,
                      color: "#040404",
                      boxShadow: "0 8px 30px rgba(255,240,0,0.35)",
                    }}>
                    <Sparkles className="w-4 h-4" /> Adicionar upgrade
                  </button>
                  <button onClick={declineUpsell}
                    className="w-full py-3 rounded-2xl text-sm text-white/60 hover:text-white hover:bg-white/5 transition-colors">
                    Continuar sem upgrade
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Existing Active Appointment Modal ── */}
      <AnimatePresence>
        {dupModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-6"
            style={{ background: "rgba(0,0,0,0.78)", backdropFilter: "blur(8px)" }}
            onClick={() => setDupModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full sm:max-w-md rounded-3xl p-6 max-h-[90vh] overflow-y-auto"
              style={{
                background: "rgba(10,10,10,0.97)",
                border: `1px solid rgba(255,240,0,0.4)`,
                backdropFilter: "blur(24px)",
                boxShadow: "0 0 40px rgba(255,240,0,0.18)",
              }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-5 h-5" style={{ color: PRIMARY }} />
                <h3 className="text-lg font-bold" style={{ color: "#fff", fontFamily: "'Space Grotesk',sans-serif" }}>
                  Você já possui um agendamento ✨
                </h3>
              </div>
              <p className="text-sm text-white/60 mb-4">
                {dupModal.kind === "same_day"
                  ? "Encontramos um agendamento ativo nesse mesmo dia. O que deseja fazer?"
                  : "Você tem um agendamento ativo na Reset. Você pode mantê-lo, alterá-lo ou cancelá-lo."}
              </p>

              <div className="space-y-2.5 mb-5">
                {dupModal.list.map((a) => (
                  <div key={a.id} className="rounded-2xl p-3.5"
                    style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,240,0,0.18)" }}>
                    <div className="text-xs text-white/50 mb-1.5">
                      <span className="uppercase tracking-wider font-bold" style={{ color: PRIMARY }}>
                        {a.status === "confirmed" ? "Confirmado" : "Pendente"}
                      </span>
                    </div>
                    <p className="text-sm font-semibold mb-1">
                      📅 {format(new Date(a.appointment_date + "T00:00:00"), "dd/MM/yyyy")} às {a.appointment_time}
                    </p>
                    <p className="text-xs text-white/70 mb-1">🛠 {a.service_type}</p>
                    {a.vehicle && (
                      <p className="text-xs text-white/60 mb-1">
                        🚘 {[a.vehicle.brand, a.vehicle.model, a.vehicle.color].filter(Boolean).join(" ")}
                        {a.vehicle.plate ? ` (${a.vehicle.plate})` : ""}
                      </p>
                    )}
                    <p className="text-xs font-bold" style={{ color: PRIMARY }}>
                      💰 R$ {Number(a.estimated_value || 0).toFixed(2)}
                    </p>
                    <button
                      onClick={() => cancelExisting(a.id)}
                      className="mt-2 w-full text-xs font-semibold py-2 rounded-lg text-white/70 hover:text-white"
                      style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}
                    >
                      Cancelar este agendamento
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                {dupModal.kind === "same_day" && dupModal.list[0] && (
                  <button
                    onClick={() => cancelExisting(dupModal.list[0].id, true)}
                    className="w-full py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
                    style={{
                      background: `linear-gradient(135deg, ${PRIMARY}, #d4c200)`,
                      color: "#040404",
                      boxShadow: "0 8px 30px rgba(255,240,0,0.35)",
                    }}>
                    <ArrowRight className="w-4 h-4" /> Cancelar atual e criar novo
                  </button>
                )}
                <button
                  onClick={() => setDupModal(null)}
                  className="w-full py-3 rounded-2xl text-sm font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                >
                  Manter agendamento atual
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Conflict Warning Modal (service already included in selected parent) ── */}
      <AnimatePresence>
        {conflictWarn && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-6"
            style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)" }}
            onClick={() => setConflictWarn(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full sm:max-w-md rounded-3xl p-6"
              style={{
                background: "rgba(10,10,10,0.96)",
                border: `1px solid rgba(255,240,0,0.3)`,
                backdropFilter: "blur(24px)",
              }}>
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-5 h-5" style={{ color: PRIMARY }} />
                <h3 className="text-lg font-bold" style={{ color: "#fff", fontFamily: "'Space Grotesk',sans-serif" }}>
                  Já está incluso no pacote
                </h3>
              </div>
              <p className="text-sm text-white/70 leading-relaxed mb-5">
                ✨ <strong style={{ color: PRIMARY }}>{conflictWarn.parent.name}</strong> já inclui
                o processo de <strong>{conflictWarn.child.name}</strong>.
                Não é necessário adicionar esse serviço separadamente — você não pagará duas vezes.
              </p>
              <button onClick={() => setConflictWarn(null)}
                className="w-full py-3 rounded-2xl font-bold text-sm"
                style={{ background: PRIMARY, color: "#040404" }}>
                Entendi
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Premium primitives ---------- */

function PremiumButton({
  children, onClick, disabled, className,
}: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; className?: string }) {
  return (
    <motion.button
      whileHover={!disabled ? { scale: 1.02 } : undefined}
      whileTap={!disabled ? { scale: 0.97 } : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative h-12 px-6 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all overflow-hidden",
        disabled && "opacity-40 cursor-not-allowed",
        className
      )}
      style={{
        background: disabled
          ? "rgba(255,255,255,0.05)"
          : `linear-gradient(135deg, ${PRIMARY}, #d4c200)`,
        color: disabled ? "rgba(255,255,255,0.4)" : "#040404",
        boxShadow: disabled ? "none" : "0 8px 30px rgba(255,240,0,0.35), inset 0 1px 0 rgba(255,255,255,0.4)",
      }}
    >
      {!disabled && (
        <motion.div
          className="absolute inset-0 opacity-0 group-hover:opacity-100"
          animate={{ x: ["-100%", "200%"] }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear", repeatDelay: 1 }}
          style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)" }}
        />
      )}
      <span className="relative flex items-center gap-2">{children}</span>
    </motion.button>
  );
}

function Field({ icon: Icon, label, value, onChange, type = "text", placeholder, autoFocus }: any) {
  const [focused, setFocused] = useState(false);
  const filled = value && value.length > 0;
  return (
    <div>
      <label className="text-[10px] uppercase tracking-wider text-white/40 mb-1.5 flex items-center gap-1.5 font-bold">
        <Icon className="w-3 h-3" /> {label}
      </label>
      <div
        className="relative rounded-xl overflow-hidden transition-all"
        style={{
          background: "rgba(255,255,255,0.025)",
          border: `1px solid ${focused ? "rgba(255,240,0,0.4)" : filled ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.06)"}`,
          boxShadow: focused ? "0 0 20px rgba(255,240,0,0.15)" : "none",
        }}
      >
        <input
          type={type}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          className="w-full h-12 px-4 bg-transparent text-white placeholder:text-white/25 text-sm font-medium outline-none"
        />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col xs:flex-row xs:justify-between xs:items-baseline text-sm gap-0.5 xs:gap-3 min-w-0">
      <span className="text-white/50 flex-shrink-0 text-xs xs:text-sm">{label}</span>
      <span
        className="xs:text-right font-semibold min-w-0"
        style={{ wordBreak: "break-word", overflowWrap: "anywhere" }}
      >
        {value}
      </span>
    </div>
  );
}
