import { useMemo, useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  CheckCircle2,
  Trash2,
  CreditCard,
  Wrench,
  User,
  Phone,
  Car,
  CalendarDays,
  StickyNote,
  AlertTriangle,
} from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

interface OptionRow {
  id: string;
  name: string;
  price?: number | null;
  owner_id?: string | null;
}
interface ClientRow {
  id: string;
  name: string;
  phone: string;
}
interface ServiceLine {
  id: string;
  serviceType: string;
  value: string;
}
interface PaymentLine {
  id: string;
  method: string;
  value: string;
}

const uid = () => Math.random().toString(36).slice(2, 10);

const formatBRL = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Normaliza telefone: remove +, espaços, parênteses, traços, e prefixo 55 do Brasil
const normalizePhone = (raw: string): string => {
  let d = (raw || "").replace(/\D/g, "");
  // Remove prefixo país 55 (ex: 5517991234567 -> 17991234567)
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d.slice(0, 11);
};

const formatPhoneMask = (raw: string) => {
  const d = normalizePhone(raw);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

// Similaridade simples por bigramas (Dice coefficient)
const similarity = (a: string, b: string): number => {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  const sa = norm(a), sb = norm(b);
  if (!sa || !sb) return 0;
  if (sa === sb) return 1;
  const bigrams = (s: string) => { const r: string[] = []; for (let i = 0; i < s.length - 1; i++) r.push(s.slice(i, i + 2)); return r; };
  const A = bigrams(sa), B = bigrams(sb);
  if (!A.length || !B.length) return 0;
  const setB = new Map<string, number>();
  B.forEach(g => setB.set(g, (setB.get(g) || 0) + 1));
  let matches = 0;
  A.forEach(g => { const v = setB.get(g); if (v && v > 0) { matches++; setB.set(g, v - 1); } });
  return (2 * matches) / (A.length + B.length);
};

export default function RegistrarServico() {
  const { user } = useAuth();
  const ownerId = user?.id;
  const qc = useQueryClient();

  const today = new Date().toISOString().split("T")[0];

  // Cliente
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [phoneSuggestions, setPhoneSuggestions] = useState<ClientRow[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [nameSuggestions, setNameSuggestions] = useState<ClientRow[]>([]);
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const [duplicateMatch, setDuplicateMatch] = useState<ClientRow | null>(null);
  const [similarMatches, setSimilarMatches] = useState<ClientRow[]>([]);
  const [overrideDuplicate, setOverrideDuplicate] = useState(false);
  const suggestRef = useRef<HTMLDivElement>(null);
  const nameSuggestRef = useRef<HTMLDivElement>(null);

  // Veículo / data / obs
  const [vehicleType, setVehicleType] = useState("");
  const [serviceDate, setServiceDate] = useState(today);
  const [notes, setNotes] = useState("");

  // Linhas dinâmicas
  const [services, setServices] = useState<ServiceLine[]>([
    { id: uid(), serviceType: "", value: "" },
  ]);
  const [payments, setPayments] = useState<PaymentLine[]>([
    { id: uid(), method: "", value: "" },
  ]);

  const [submitting, setSubmitting] = useState(false);

  // ---- Listas (Supabase) ----
  const { data: serviceTypes = [] } = useQuery({
    queryKey: ["rs-service-types", ownerId],
    queryFn: async () => {
      const { data } = await supabase
        .from("service_types")
        .select("id,name,price,owner_id")
        .or(`owner_id.eq.${ownerId},owner_id.is.null`)
        .eq("active", true)
        .order("name");
      // Dedupe by normalized name; prefer owner-specific over global (owner_id null)
      const map = new Map<string, OptionRow>();
      for (const row of (data || []) as OptionRow[]) {
        const key = (row.name || "").trim().toLowerCase();
        if (!key) continue;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, row);
        } else if (!existing.owner_id && row.owner_id) {
          // replace global with owner-specific
          map.set(key, row);
        }
      }
      return Array.from(map.values()).sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR")
      );
    },
    enabled: !!ownerId,
  });

  const { data: vehicleTypes = [] } = useQuery({
    queryKey: ["rs-vehicle-types", ownerId],
    queryFn: async () => {
      const { data } = await supabase
        .from("vehicle_types")
        .select("id,name")
        .or(`owner_id.eq.${ownerId},owner_id.is.null`)
        .order("name");
      return (data || []) as OptionRow[];
    },
    enabled: !!ownerId,
  });

  const { data: paymentMethods = [] } = useQuery({
    queryKey: ["rs-payment-methods", ownerId],
    queryFn: async () => {
      const { data } = await supabase
        .from("payment_methods")
        .select("id,name")
        .or(`owner_id.eq.${ownerId},owner_id.is.null`)
        .order("name");
      return (data || []) as OptionRow[];
    },
    enabled: !!ownerId,
  });

  // ---- Autocomplete por telefone ----
  useEffect(() => {
    const clean = normalizePhone(phone);
    if (!ownerId || clean.length < 3) {
      setPhoneSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("clients")
        .select("id,name,phone")
        .eq("owner_id", ownerId)
        .ilike("phone", `%${clean}%`)
        .limit(6);
      setPhoneSuggestions((data || []) as ClientRow[]);
    }, 200);
    return () => clearTimeout(t);
  }, [phone, ownerId]);

  // ---- Autocomplete por nome ----
  useEffect(() => {
    const q = name.trim();
    if (!ownerId || q.length < 2 || clientId) {
      setNameSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("clients")
        .select("id,name,phone")
        .eq("owner_id", ownerId)
        .ilike("name", `%${q}%`)
        .order("name")
        .limit(6);
      setNameSuggestions((data || []) as ClientRow[]);
    }, 200);
    return () => clearTimeout(t);
  }, [name, ownerId, clientId]);

  // ---- Detecção de duplicado (telefone idêntico ou nome muito parecido) ----
  useEffect(() => {
    const clean = normalizePhone(phone);
    if (!ownerId || clientId || overrideDuplicate) {
      setDuplicateMatch(null);
      setSimilarMatches([]);
      return;
    }
    const t = setTimeout(async () => {
      let dup: ClientRow | null = null;
      if (clean.length >= 10) {
        const { data } = await supabase
          .from("clients")
          .select("id,name,phone")
          .eq("owner_id", ownerId)
          .eq("phone", clean)
          .maybeSingle();
        if (data) dup = data as ClientRow;
      }
      setDuplicateMatch(dup);

      // Nome similar (>=0.7) sem telefone idêntico
      if (!dup && name.trim().length >= 3) {
        const { data: all } = await supabase
          .from("clients")
          .select("id,name,phone")
          .eq("owner_id", ownerId)
          .ilike("name", `%${name.trim().slice(0, 4)}%`)
          .limit(20);
        const sims = ((all || []) as ClientRow[])
          .map(c => ({ c, score: similarity(c.name, name) }))
          .filter(x => x.score >= 0.7)
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
          .map(x => x.c);
        setSimilarMatches(sims);
      } else {
        setSimilarMatches([]);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [phone, name, ownerId, clientId, overrideDuplicate]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!suggestRef.current?.contains(t)) setShowSuggestions(false);
      if (!nameSuggestRef.current?.contains(t)) setShowNameSuggestions(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const pickClient = (c: ClientRow) => {
    setPhone(formatPhoneMask(c.phone));
    setName(c.name);
    setClientId(c.id);
    setShowSuggestions(false);
    setShowNameSuggestions(false);
    setDuplicateMatch(null);
    setSimilarMatches([]);
    setOverrideDuplicate(false);
  };

  // ---- Cálculos ----
  const totalServices = useMemo(
    () => services.reduce((s, l) => s + (Number(l.value) || 0), 0),
    [services]
  );
  const totalPaid = useMemo(
    () => payments.reduce((s, l) => s + (Number(l.value) || 0), 0),
    [payments]
  );
  const remaining = totalServices - totalPaid;

  // ---- Mutadores de linhas ----
  const addService = () =>
    setServices((p) => [...p, { id: uid(), serviceType: "", value: "" }]);
  const removeService = (id: string) =>
    setServices((p) => (p.length > 1 ? p.filter((x) => x.id !== id) : p));
  const updateService = (id: string, patch: Partial<ServiceLine>) =>
    setServices((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const addPayment = () =>
    setPayments((p) => [...p, { id: uid(), method: "", value: "" }]);
  const removePayment = (id: string) =>
    setPayments((p) => (p.length > 1 ? p.filter((x) => x.id !== id) : p));
  const updatePayment = (id: string, patch: Partial<PaymentLine>) =>
    setPayments((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const reset = () => {
    setPhone("");
    setName("");
    setClientId(null);
    setVehicleType("");
    setServiceDate(today);
    setNotes("");
    setServices([{ id: uid(), serviceType: "", value: "" }]);
    setPayments([{ id: uid(), method: "", value: "" }]);
    setDuplicateMatch(null);
    setSimilarMatches([]);
    setOverrideDuplicate(false);
  };

  // ---- Submit ----
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerId) return;

    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length < 10 || cleanPhone.length > 11)
      return toast.error("Telefone inválido (10 ou 11 dígitos).");
    if (!name.trim()) return toast.error("Informe o nome do cliente.");
    if (!vehicleType) return toast.error("Selecione o veículo.");
    if (duplicateMatch && !clientId && !overrideDuplicate) {
      return toast.error("Telefone duplicado. Use o cliente existente ou clique em 'Manter separado'.");
    }

    const filledServices = services.filter(
      (s) => s.serviceType && Number(s.value) > 0
    );
    if (filledServices.length === 0)
      return toast.error("Adicione pelo menos um serviço com valor.");

    const filledPayments = payments.filter(
      (p) => p.method && Number(p.value) > 0
    );
    if (filledPayments.length === 0)
      return toast.error("Adicione pelo menos uma forma de pagamento.");

    if (Math.abs(remaining) > 0.01) {
      if (totalPaid > totalServices)
        return toast.error("Total pago é maior que o valor dos serviços.");
      return toast.error(
        `Faltam ${formatBRL(remaining)} para fechar o pagamento.`
      );
    }

    setSubmitting(true);
    try {
      // Encontra ou cria cliente
      let cId = clientId;
      if (!cId) {
        const { data: existing } = await supabase
          .from("clients")
          .select("id")
          .eq("owner_id", ownerId)
          .eq("phone", cleanPhone)
          .maybeSingle();
        cId = existing?.id || null;
        if (!cId) {
          const { data: created, error: cErr } = await supabase
            .from("clients")
            .insert({ name: name.trim(), phone: cleanPhone, owner_id: ownerId })
            .select("id")
            .single();
          if (cErr) throw cErr;
          cId = created.id;
        }
      }

      // Resumo de pagamentos para anexar nas notas
      const paymentsSummary = filledPayments
        .map((p) => `${p.method}: ${formatBRL(Number(p.value))}`)
        .join(" | ");

      const baseNotes =
        (notes.trim() ? notes.trim() + "\n" : "") +
        `Pagamentos: ${paymentsSummary}`;

      // Insere uma linha por serviço; aplica payment_method/2 quando possível
      const rows = filledServices.map((s, idx) => {
        const row: any = {
          owner_id: ownerId,
          client_id: cId,
          service_type: s.serviceType,
          vehicle_type: vehicleType,
          value: Number(s.value),
          payment_method: filledPayments[0].method,
          service_date: serviceDate,
          notes: idx === 0 ? baseNotes : `Parte do atendimento. ${paymentsSummary}`,
        };
        if (idx === 0 && filledPayments[1]) {
          row.payment_method_2 = filledPayments[1].method;
          row.payment_value_2 = Number(filledPayments[1].value);
        }
        return row;
      });

      const { error: sErr } = await supabase.from("services").insert(rows);
      if (sErr) throw sErr;

      toast.success("Serviço registrado! Receita atualizada.", {
        icon: <CheckCircle2 className="w-4 h-4" />,
      });
      qc.invalidateQueries();
      reset();
    } catch (err: any) {
      toast.error(err?.message || "Erro ao registrar serviço.");
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Estilos compartilhados ----
  const inputCls =
    "w-full h-11 px-3 rounded-lg border border-border bg-background text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/60 focus:border-primary/40 transition";
  const labelCls =
    "text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5";

  return (
    <div className="px-4 sm:px-6 py-6 max-w-4xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="mb-6">
        <h1
          className="text-2xl sm:text-3xl font-bold text-foreground"
          style={{ fontFamily: "'Space Grotesk',sans-serif" }}
        >
          Registrar Serviço Efetuado
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Adicione múltiplos serviços e formas de pagamento. A receita atualiza
          automaticamente.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Cliente */}
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">
          <h2 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-primary" /> Cliente
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative" ref={suggestRef}>
              <label className={labelCls}>
                <Phone className="w-3 h-3" /> Telefone *
              </label>
              <input
                className={inputCls}
                placeholder="(11) 99999-9999"
                value={phone}
                onChange={(e) => {
                  setPhone(formatPhoneMask(e.target.value));
                  setClientId(null);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                inputMode="tel"
                autoComplete="off"
              />
              {showSuggestions && phoneSuggestions.length > 0 && (
                <div className="absolute z-20 mt-1 w-full rounded-lg border border-border bg-popover text-popover-foreground shadow-elevated overflow-hidden animate-fade-in">
                  {phoneSuggestions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => pickClient(c)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-primary/10 hover:text-primary transition flex items-center justify-between"
                    >
                      <span className="font-medium">{c.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatPhoneMask(c.phone)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative" ref={nameSuggestRef}>
              <label className={labelCls}>
                <User className="w-3 h-3" /> Nome *
              </label>
              <input
                className={inputCls}
                placeholder="Nome completo"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setClientId(null);
                  setShowNameSuggestions(true);
                  setOverrideDuplicate(false);
                }}
                onFocus={() => setShowNameSuggestions(true)}
                autoComplete="off"
              />
              {showNameSuggestions && nameSuggestions.length > 0 && (
                <div className="absolute z-20 mt-1 w-full rounded-lg border border-border bg-popover text-popover-foreground shadow-elevated overflow-hidden animate-fade-in">
                  {nameSuggestions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => pickClient(c)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-primary/10 hover:text-primary transition flex items-center justify-between"
                    >
                      <span className="font-medium">{c.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatPhoneMask(c.phone)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Banner: cliente já cadastrado / duplicado provável */}
            {(duplicateMatch || similarMatches.length > 0) && !clientId && (
              <div className="md:col-span-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 flex flex-col sm:flex-row sm:items-center gap-3 animate-fade-in">
                <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                <div className="flex-1 text-xs text-foreground">
                  {duplicateMatch ? (
                    <>
                      Já existe um cliente com este telefone:{" "}
                      <strong>{duplicateMatch.name}</strong>{" "}
                      <span className="text-muted-foreground">
                        ({formatPhoneMask(duplicateMatch.phone)})
                      </span>
                    </>
                  ) : (
                    <>
                      Possível cliente duplicado pelo nome:{" "}
                      {similarMatches.map((s, i) => (
                        <span key={s.id}>
                          <strong>{s.name}</strong>
                          <span className="text-muted-foreground">
                            {" "}({formatPhoneMask(s.phone)})
                          </span>
                          {i < similarMatches.length - 1 && ", "}
                        </span>
                      ))}
                    </>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => pickClient(duplicateMatch || similarMatches[0])}
                    className="text-xs font-bold px-3 h-9 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition"
                  >
                    Usar este cliente
                  </button>
                  <button
                    type="button"
                    onClick={() => { setOverrideDuplicate(true); setDuplicateMatch(null); setSimilarMatches([]); }}
                    className="text-xs font-semibold px-3 h-9 rounded-lg border border-border text-foreground hover:bg-muted transition"
                  >
                    Manter separado
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className={labelCls}>
                <Car className="w-3 h-3" /> Veículo *
              </label>
              <Select value={vehicleType} onValueChange={setVehicleType}>
                <SelectTrigger className="h-11 bg-background border-border focus:ring-2 focus:ring-primary/60">
                  <SelectValue placeholder="Selecione o veículo..." />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border">
                  {vehicleTypes.map((v) => (
                    <SelectItem
                      key={v.id}
                      value={v.name}
                      className="focus:bg-primary/15 focus:text-primary cursor-pointer"
                    >
                      {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className={labelCls}>
                <CalendarDays className="w-3 h-3" /> Data *
              </label>
              <input
                type="date"
                className={inputCls}
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Serviços */}
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Wrench className="w-4 h-4 text-primary" /> Serviços contratados
            </h2>
            <button
              type="button"
              onClick={addService}
              className="text-xs font-bold flex items-center gap-1 px-3 h-9 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar serviço
            </button>
          </div>

          <div className="space-y-3">
            {services.map((s, i) => (
              <div
                key={s.id}
                className="grid grid-cols-12 gap-2 sm:gap-3 items-end p-3 rounded-xl border border-border/60 bg-background/40 animate-fade-in"
              >
                <div className="col-span-12 sm:col-span-7">
                  <label className={labelCls}>Serviço #{i + 1}</label>
                  <Select
                    value={
                      serviceTypes.find((st) => st.name === s.serviceType)?.id ?? ""
                    }
                    onValueChange={(v) => {
                      const picked = serviceTypes.find((st) => st.id === v);
                      if (!picked) return;
                      const patch: Partial<ServiceLine> = { serviceType: picked.name };
                      if (
                        picked.price != null &&
                        Number(picked.price) > 0 &&
                        (!s.value || Number(s.value) === 0)
                      ) {
                        patch.value = String(picked.price);
                      }
                      updateService(s.id, patch);
                    }}
                  >
                    <SelectTrigger className="h-11 bg-background border-border focus:ring-2 focus:ring-primary/60">
                      <SelectValue placeholder="Selecione o serviço..." />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      {serviceTypes.map((st) => (
                        <SelectItem
                          key={st.id}
                          value={st.id}
                          className="focus:bg-primary/15 focus:text-primary cursor-pointer"
                        >
                          {st.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-9 sm:col-span-4">
                  <label className={labelCls}>Valor (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={inputCls}
                    placeholder="0,00"
                    value={s.value}
                    onChange={(e) => updateService(s.id, { value: e.target.value })}
                  />
                </div>
                <div className="col-span-3 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeService(s.id)}
                    disabled={services.length === 1}
                    className="h-11 w-11 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center"
                    aria-label="Remover serviço"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-end gap-2 text-sm">
            <span className="text-muted-foreground">Total dos serviços:</span>
            <span className="text-base font-bold text-primary">
              {formatBRL(totalServices)}
            </span>
          </div>
        </section>

        {/* Pagamentos */}
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" /> Formas de pagamento
            </h2>
            <button
              type="button"
              onClick={addPayment}
              className="text-xs font-bold flex items-center gap-1 px-3 h-9 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar pagamento
            </button>
          </div>

          <div className="space-y-3">
            {payments.map((p, i) => (
              <div
                key={p.id}
                className="grid grid-cols-12 gap-2 sm:gap-3 items-end p-3 rounded-xl border border-border/60 bg-background/40 animate-fade-in"
              >
                <div className="col-span-12 sm:col-span-7">
                  <label className={labelCls}>Forma #{i + 1}</label>
                  <Select
                    value={p.method}
                    onValueChange={(v) => updatePayment(p.id, { method: v })}
                  >
                    <SelectTrigger className="h-11 bg-background border-border focus:ring-2 focus:ring-primary/60">
                      <SelectValue placeholder="Selecione a forma..." />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border">
                      {paymentMethods.map((pm) => (
                        <SelectItem
                          key={pm.id}
                          value={pm.name}
                          className="focus:bg-primary/15 focus:text-primary cursor-pointer"
                        >
                          {pm.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-9 sm:col-span-4">
                  <label className={labelCls}>Valor (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={inputCls}
                    placeholder="0,00"
                    value={p.value}
                    onChange={(e) => updatePayment(p.id, { value: e.target.value })}
                  />
                </div>
                <div className="col-span-3 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removePayment(p.id)}
                    disabled={payments.length === 1}
                    className="h-11 w-11 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center"
                    aria-label="Remover pagamento"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Resumo */}
          <div className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border bg-background/40 p-3 text-center">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Total
              </div>
              <div className="text-sm font-bold text-foreground mt-1">
                {formatBRL(totalServices)}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/40 p-3 text-center">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Pago
              </div>
              <div className="text-sm font-bold text-primary mt-1">
                {formatBRL(totalPaid)}
              </div>
            </div>
            <div
              className={`rounded-xl border p-3 text-center ${
                Math.abs(remaining) < 0.01
                  ? "border-emerald-500/40 bg-emerald-500/5"
                  : remaining < 0
                  ? "border-destructive/40 bg-destructive/5"
                  : "border-border bg-background/40"
              }`}
            >
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {remaining < 0 ? "Excedente" : "Restante"}
              </div>
              <div
                className={`text-sm font-bold mt-1 ${
                  Math.abs(remaining) < 0.01
                    ? "text-emerald-500"
                    : remaining < 0
                    ? "text-destructive"
                    : "text-foreground"
                }`}
              >
                {formatBRL(Math.abs(remaining))}
              </div>
            </div>
          </div>
        </section>

        {/* Observações */}
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">
          <label className={labelCls}>
            <StickyNote className="w-3 h-3" /> Observações
          </label>
          <textarea
            className={`${inputCls} h-24 py-2 resize-none`}
            placeholder="Opcional"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </section>

        {/* Ações */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={reset}
            disabled={submitting}
            className="px-5 h-12 rounded-lg text-sm font-semibold border border-border text-foreground hover:bg-muted transition"
          >
            Limpar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 h-12 rounded-lg text-sm font-bold bg-primary text-primary-foreground hover:opacity-90 transition flex items-center justify-center gap-2 disabled:opacity-60 shadow-[0_8px_24px_-8px_hsl(var(--primary)/0.6)]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Salvando...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" /> Registrar serviço
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
