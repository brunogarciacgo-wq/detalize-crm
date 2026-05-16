import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { X, Save, Plus, Search, User, Phone, Car, Wrench, Calendar, Clock, DollarSign } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useColors } from "../hooks/useColors";

type ServiceType = { id: string; name: string; price: number; duration_minutes: number; vehicle_type: string | null };
type VehicleType = { id: string; name: string; slug: string | null };
type Client = { id: string; name: string; phone: string };
type PaymentMethod = { id: string; name: string };

const STATUS_OPTIONS = [
  { value: "pending",     label: "Pendente" },
  { value: "in_progress", label: "Em andamento" },
  { value: "completed",   label: "Concluído" },
  { value: "cancelled",   label: "Cancelado" },
];

function cleanPhone(p: string) { return (p || "").replace(/\D/g, ""); }

export default function NewAppointmentModal({
  onClose, onCreated,
}: { onClose: () => void; onCreated: () => void }) {
  const c = useColors();
  const isDark = c.isDark;

  const [services, setServices]   = useState<ServiceType[]>([]);
  const [vehicles, setVehicles]   = useState<VehicleType[]>([]);
  const [payments, setPayments]   = useState<PaymentMethod[]>([]);
  const [clients,  setClients]    = useState<Client[]>([]);

  const [clientQuery, setClientQuery] = useState("");
  const [clientId,    setClientId]    = useState<string | null>(null);
  const [clientName,  setClientName]  = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [createNew,   setCreateNew]   = useState(false);

  const [vehicleType, setVehicleType] = useState("");
  const [plate,       setPlate]       = useState("");
  const [serviceId,   setServiceId]   = useState("");
  const [date,        setDate]        = useState("");
  const [time,        setTime]        = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [value,       setValue]       = useState("0");
  const [duration,    setDuration]    = useState(60);
  const [status,      setStatus]      = useState("pending");
  const [notes,       setNotes]       = useState("");

  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState("");

  // Load reference data
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const ownerId = u?.user?.id;
      if (!ownerId) return;

      const [s, v, p, cl] = await Promise.all([
        supabase.from("service_types").select("id,name,price,duration_minutes,vehicle_type").or(`owner_id.eq.${ownerId},owner_id.is.null`).eq("active", true),
        supabase.from("vehicle_types").select("id,name,slug").or(`owner_id.eq.${ownerId},owner_id.is.null`).eq("active", true).order("display_order"),
        supabase.from("payment_methods").select("id,name").or(`owner_id.eq.${ownerId},owner_id.is.null`),
        supabase.from("clients").select("id,name,phone").eq("owner_id", ownerId).order("name").limit(500),
      ]);
      setServices((s.data as any) || []);
      setVehicles((v.data as any) || []);
      setPayments((p.data as any) || []);
      setClients((cl.data as any) || []);
    })();
  }, []);

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (!q) return [] as Client[];
    return clients.filter(c =>
      c.name.toLowerCase().includes(q) || cleanPhone(c.phone).includes(cleanPhone(q))
    ).slice(0, 6);
  }, [clientQuery, clients]);

  const filteredServices = useMemo(() => {
    if (!vehicleType) return services;
    return services.filter(s => !s.vehicle_type || s.vehicle_type === vehicleType);
  }, [services, vehicleType]);

  // When service changes, autofill price/duration
  useEffect(() => {
    if (!serviceId) return;
    const sv = services.find(s => s.id === serviceId);
    if (sv) {
      setValue(String(sv.price ?? 0));
      setDuration(sv.duration_minutes || 60);
    }
  }, [serviceId, services]);

  function pickClient(c: Client) {
    setClientId(c.id);
    setClientName(c.name);
    setClientPhone(c.phone);
    setClientQuery(c.name);
    setCreateNew(false);
  }

  function clearClient() {
    setClientId(null);
    setClientQuery("");
    setClientName("");
    setClientPhone("");
    setCreateNew(false);
  }

  async function handleSave() {
    if (saving) return;
    setError("");

    // Validation
    if (!clientId && !createNew) { setError("Selecione um cliente existente ou cadastre um novo."); return; }
    if (createNew && (!clientName.trim() || cleanPhone(clientPhone).length < 10)) {
      setError("Informe nome e WhatsApp válido (10–11 dígitos)."); return;
    }
    if (!vehicleType) { setError("Selecione o tipo de veículo."); return; }
    if (!serviceId)   { setError("Selecione o serviço."); return; }
    if (!date || !time) { setError("Informe data e horário."); return; }
    if (!paymentMethod) { setError("Selecione a forma de pagamento."); return; }

    setSaving(true);
    const { data: u } = await supabase.auth.getUser();
    const ownerId = u?.user?.id;
    if (!ownerId) { setSaving(false); setError("Sessão inválida."); return; }

    let finalClientId = clientId;
    if (createNew) {
      const phoneClean = cleanPhone(clientPhone);
      // Try to find by phone first
      const { data: existing } = await supabase.from("clients")
        .select("id").eq("owner_id", ownerId).eq("phone", phoneClean).maybeSingle();
      if (existing?.id) {
        finalClientId = existing.id;
      } else {
        const { data: created, error: cErr } = await supabase.from("clients")
          .insert({ owner_id: ownerId, name: clientName.trim(), phone: phoneClean })
          .select("id").single();
        if (cErr || !created) {
          setSaving(false);
          setError("Erro ao criar cliente: " + (cErr?.message || "")); return;
        }
        finalClientId = created.id;
      }
    }

    const sv = services.find(s => s.id === serviceId);
    const serviceName = sv?.name || "";

    const startT = time.length === 5 ? time + ":00" : time;
    const endDate = new Date(`2000-01-01T${startT}`);
    endDate.setMinutes(endDate.getMinutes() + (duration || 60));
    const endT = endDate.toTimeString().substring(0, 8);

    const { error: aErr } = await supabase.from("appointments").insert({
      owner_id: ownerId,
      client_id: finalClientId,
      appointment_date: date,
      appointment_time: startT,
      end_time: endT,
      duration_minutes: duration || 60,
      service_type: serviceName,
      vehicle_type: vehicleType,
      payment_method: paymentMethod,
      estimated_value: parseFloat(value) || 0,
      status,
      work_status: status,
      source: "manual",
      seen_by_admin: true,
      notes: notes || null,
    });

    setSaving(false);

    if (aErr) {
      const msg = aErr.message || "";
      const friendly = /reservado|sobrep|overlap|hor[aá]rio/i.test(msg)
        ? "Esse horário já está ocupado. Escolha outro."
        : "Erro ao salvar: " + msg;
      setError(friendly);
      toast.error(friendly);
      return;
    }

    // Update plate on vehicle if provided (not creating vehicle table for simplicity here)
    toast.success("Agendamento criado");
    onCreated();
  }

  const inputSt: React.CSSProperties = {
    width: "100%", background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
    border: `1px solid ${c.inputBorder}`, borderRadius: 10, color: c.textPrimary,
    fontSize: 13, fontFamily: "'Inter',sans-serif", padding: "9px 12px",
    outline: "none", colorScheme: isDark ? "dark" : "light",
  };
  const labelSt: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, textTransform: "uppercase",
    letterSpacing: "0.05em", color: c.textMuted, marginBottom: 4, display: "block",
  };
  const divider = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="fixed inset-0 z-40"
        style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ type: "spring", damping: 26, stiffness: 280 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
      >
        <div className="pointer-events-auto w-full max-w-2xl flex flex-col overflow-hidden"
          style={{
            maxHeight: "90vh",
            background: isDark ? "#080808" : "#f8f8f8",
            border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)"}`,
            borderRadius: 20,
            boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
          }}>
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 flex-shrink-0" style={{ borderBottom: `1px solid ${divider}` }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: "rgba(255,240,0,0.12)", border: "1px solid rgba(255,240,0,0.25)" }}>
                <Plus className="w-5 h-5" style={{ color: c.accent }} />
              </div>
              <div>
                <h2 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Novo agendamento</h2>
                <p className="text-xs" style={{ color: c.textDim }}>Cadastro manual</p>
              </div>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Cliente */}
            <section>
              <label style={labelSt}><User className="inline w-3 h-3 mr-1" />Cliente</label>
              <div className="relative">
                <div className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 absolute left-3" style={{ color: c.textMuted }} />
                  <input
                    type="text"
                    value={clientQuery}
                    onChange={e => { setClientQuery(e.target.value); setClientId(null); }}
                    placeholder="Buscar por nome ou WhatsApp..."
                    style={{ ...inputSt, paddingLeft: 32 }}
                  />
                  {(clientId || clientQuery) && (
                    <button onClick={clearClient} className="text-xs px-2 py-1 rounded cursor-pointer"
                      style={{ color: c.textMuted, border: `1px solid ${c.cardBorder}` }}>limpar</button>
                  )}
                </div>
                {clientQuery && !clientId && filteredClients.length > 0 && (
                  <div className="mt-1 rounded-xl overflow-hidden"
                    style={{ background: isDark ? "#0d0d0d" : "#fff", border: `1px solid ${c.cardBorder}` }}>
                    {filteredClients.map(c2 => (
                      <button key={c2.id} onClick={() => pickClient(c2)}
                        className="w-full text-left px-3 py-2 cursor-pointer flex items-center justify-between"
                        style={{ borderBottom: `1px solid ${divider}` }}>
                        <span className="text-xs font-semibold" style={{ color: c.textPrimary }}>{c2.name}</span>
                        <span className="text-xs" style={{ color: c.textMuted }}>{c2.phone}</span>
                      </button>
                    ))}
                  </div>
                )}
                {clientQuery && !clientId && filteredClients.length === 0 && !createNew && (
                  <button onClick={() => { setCreateNew(true); setClientName(clientQuery); }}
                    className="mt-2 text-xs px-3 py-1.5 rounded cursor-pointer"
                    style={{ background: c.accent, color: "#040404", fontWeight: 700 }}>
                    + Cadastrar novo cliente
                  </button>
                )}
              </div>

              {createNew && (
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <label style={labelSt}>Nome</label>
                    <input type="text" value={clientName} onChange={e => setClientName(e.target.value)} style={inputSt} />
                  </div>
                  <div>
                    <label style={labelSt}><Phone className="inline w-3 h-3 mr-1" />WhatsApp</label>
                    <input type="tel" value={clientPhone} onChange={e => setClientPhone(e.target.value)}
                      placeholder="(00) 00000-0000" style={inputSt} />
                  </div>
                </div>
              )}

              {clientId && (
                <div className="mt-2 px-3 py-2 rounded-lg flex items-center justify-between"
                  style={{ background: "rgba(255,240,0,0.08)", border: "1px solid rgba(255,240,0,0.2)" }}>
                  <span className="text-xs" style={{ color: c.textPrimary }}>{clientName}</span>
                  <span className="text-xs" style={{ color: c.textMuted }}>{clientPhone}</span>
                </div>
              )}
            </section>

            {/* Veículo + Serviço */}
            <section className="grid grid-cols-2 gap-3">
              <div>
                <label style={labelSt}><Car className="inline w-3 h-3 mr-1" />Tipo de veículo</label>
                <select value={vehicleType} onChange={e => { setVehicleType(e.target.value); setServiceId(""); }}
                  style={{ ...inputSt, cursor: "pointer" }}>
                  <option value="">Selecione...</option>
                  {vehicles.map(v => <option key={v.id} value={v.slug || v.name}>{v.name}</option>)}
                </select>
              </div>
              <div>
                <label style={labelSt}>Placa (opcional)</label>
                <input type="text" value={plate} onChange={e => setPlate(e.target.value.toUpperCase())} style={inputSt} />
              </div>
              <div className="col-span-2">
                <label style={labelSt}><Wrench className="inline w-3 h-3 mr-1" />Serviço</label>
                <select value={serviceId} onChange={e => setServiceId(e.target.value)} style={{ ...inputSt, cursor: "pointer" }}>
                  <option value="">{vehicleType ? "Selecione um serviço..." : "Selecione o veículo primeiro"}</option>
                  {filteredServices.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} — R$ {Number(s.price ?? 0).toLocaleString("pt-BR")} ({s.duration_minutes || 60}min)
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Data + horário + duração */}
            <section className="grid grid-cols-3 gap-3">
              <div>
                <label style={labelSt}><Calendar className="inline w-3 h-3 mr-1" />Data</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} style={inputSt} />
              </div>
              <div>
                <label style={labelSt}><Clock className="inline w-3 h-3 mr-1" />Horário</label>
                <input type="time" value={time} onChange={e => setTime(e.target.value)} style={inputSt} />
              </div>
              <div>
                <label style={labelSt}>Duração (min)</label>
                <input type="number" value={duration} min={15} step={15}
                  onChange={e => setDuration(parseInt(e.target.value) || 60)} style={inputSt} />
              </div>
            </section>

            {/* Pagamento + valor */}
            <section className="grid grid-cols-2 gap-3">
              <div>
                <label style={labelSt}>Forma de pagamento</label>
                <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} style={{ ...inputSt, cursor: "pointer" }}>
                  <option value="">Selecione...</option>
                  {payments.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label style={labelSt}><DollarSign className="inline w-3 h-3 mr-1" />Valor (R$)</label>
                <input type="number" value={value} step="0.01" min="0"
                  onChange={e => setValue(e.target.value)} style={inputSt} />
              </div>
            </section>

            {/* Status */}
            <section>
              <label style={labelSt}>Status</label>
              <div className="flex gap-2 flex-wrap">
                {STATUS_OPTIONS.map(opt => {
                  const active = status === opt.value;
                  return (
                    <button key={opt.value} onClick={() => setStatus(opt.value)}
                      style={{
                        padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
                        border: active ? "none" : `1px solid ${c.cardBorder}`,
                        background: active ? c.accent : "transparent",
                        color: active ? "#040404" : c.textSecondary,
                      }}>
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Notas */}
            <section>
              <label style={labelSt}>Observações</label>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
                style={{ ...inputSt, resize: "vertical" }} />
            </section>

            {error && (
              <p style={{ fontSize: 12, color: "#f87171", background: "rgba(248,113,113,0.1)", padding: "8px 12px", borderRadius: 8 }}>
                {error}
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="flex-shrink-0 px-6 py-4 flex gap-3" style={{ borderTop: `1px solid ${divider}` }}>
            <button onClick={onClose} disabled={saving}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
              Cancelar
            </button>
            <motion.button onClick={handleSave} disabled={saving}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent, color: "#040404", border: "none", opacity: saving ? 0.7 : 1 }}>
              {saving ? (
                <>
                  <motion.span className="w-4 h-4 rounded-full border-2 border-transparent inline-block"
                    style={{ borderTopColor: "#040404" }}
                    animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }} />
                  Salvando...
                </>
              ) : (
                <><Save className="w-4 h-4" /> Criar agendamento</>
              )}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
