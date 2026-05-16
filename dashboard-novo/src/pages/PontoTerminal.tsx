import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, User, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
type RecordType = "entrada" | "saida_almoco" | "retorno_almoco" | "saida";

interface PontoProfile {
  id: string;
  name: string;
}

interface TimeRecord {
  id: string;
  user_id: string;
  record_type: RecordType;
  record_time: string;
  record_date: string;
  ponto_profile?: { name: string } | null;
}

const RECORD_TYPE_LABELS: Record<RecordType, { label: string; color: string }> = {
  entrada:         { label: "Entrada",         color: "#22c55e" },
  saida_almoco:    { label: "Saida Almoco",    color: "#f59e0b" },
  retorno_almoco:  { label: "Retorno Almoco",  color: "#3b82f6" },
  saida:           { label: "Saida",           color: "#f87171" },
};

// ── Page ─────────────────────────────────────────────────────────────────────
export default function PontoTerminal() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastRegisteredName, setLastRegisteredName] = useState("");
  const [lastRegisteredType, setLastRegisteredType] = useState("");
  const selectRef = useRef<HTMLSelectElement>(null);

  // Clock tick
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const todayStr = new Date().toISOString().split("T")[0];

  // ── Fetch ponto_profiles ──────────────────────────────────────────────
  const { data: profiles = [], isLoading: profilesLoading } = useQuery({
    queryKey: ["ponto-profiles"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("ponto_profiles")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return (data || []) as PontoProfile[];
    },
    enabled: !!user,
  });

  // ── Fetch today's records ─────────────────────────────────────────────
  const { data: todayRecords = [], isLoading: recordsLoading } = useQuery({
    queryKey: ["time-records-today", user?.id, todayStr],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await (supabase as any)
        .from("time_records")
        .select("id, user_id, record_type, record_time, record_date")
        .eq("owner_id", user.id)
        .eq("record_date", todayStr)
        .order("record_time", { ascending: false });
      if (error) throw error;
      return (data || []) as TimeRecord[];
    },
    enabled: !!user,
  });

  // Enrich records with profile names
  const enrichedRecords = todayRecords.map(r => {
    const profile = profiles.find(p => p.id === r.user_id);
    return { ...r, profileName: profile?.name || "Desconhecido" };
  });

  // ── Register mutation ─────────────────────────────────────────────────
  const registerMutation = useMutation({
    mutationFn: async (recordType: RecordType) => {
      if (!user || !selectedProfileId) throw new Error("Selecione um funcionario");
      const { error } = await (supabase as any)
        .from("time_records")
        .insert({
          user_id: selectedProfileId,
          owner_id: user.id,
          record_type: recordType,
          record_time: new Date().toISOString(),
          record_date: todayStr,
        });
      if (error) throw error;
      return recordType;
    },
    onSuccess: (recordType) => {
      queryClient.invalidateQueries({ queryKey: ["time-records-today"] });
      const profile = profiles.find(p => p.id === selectedProfileId);
      setLastRegisteredName(profile?.name || "");
      setLastRegisteredType(RECORD_TYPE_LABELS[recordType as RecordType]?.label || "Registro");
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        setSelectedProfileId("");
        selectRef.current?.focus();
      }, 2000);
    },
    onError: () => toast.error("Erro ao registrar ponto."),
  });

  const selectedProfile = profiles.find(p => p.id === selectedProfileId);
  const dateStr = currentTime.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div style={{ background: "#040404", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24 }}>

      {/* Logo */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <img src="/detalize-logo.png" alt="Detalize CRM" style={{ height: 48, marginBottom: 12, filter: "drop-shadow(0 0 10px rgba(255,240,0,0.3))" }} />
      </motion.div>

      {/* Date */}
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
        className="text-xs uppercase tracking-widest mb-4 capitalize"
        style={{ color: "rgba(255,255,255,0.35)", fontFamily: "'Inter',sans-serif" }}>
        {dateStr}
      </motion.p>

      {/* Giant Clock */}
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 0.5 }}
        className="mb-10"
        style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 120, fontWeight: 900, color: "#fff000", letterSpacing: "-0.04em", lineHeight: 1, textShadow: "0 0 60px rgba(255,240,0,0.2)" }}>
        {currentTime.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
      </motion.div>

      {/* Success Animation */}
      <AnimatePresence>
        {showSuccess && (
          <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center"
            style={{ background: "rgba(0,0,0,0.85)", backdropFilter: "blur(8px)" }}>
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 12, stiffness: 200 }}>
              <CheckCircle2 style={{ width: 120, height: 120, color: "#22c55e" }} />
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              style={{ color: "#fff", fontSize: 24, fontWeight: 700, fontFamily: "'Space Grotesk',sans-serif", marginTop: 20 }}>
              Ponto Registrado!
            </motion.p>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
              style={{ color: "rgba(255,255,255,0.5)", fontSize: 16, marginTop: 8 }}>
              {lastRegisteredName} — {lastRegisteredType}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Employee Selector */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
        className="flex flex-col items-center gap-4 mb-8" style={{ width: "100%", maxWidth: 420 }}>
        <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 14, fontFamily: "'Inter',sans-serif" }}>
          Selecione o funcionario
        </p>

        {profilesLoading ? (
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" style={{ color: "#fff000" }} />
            <span style={{ color: "rgba(255,255,255,0.4)", fontSize: 13 }}>Carregando...</span>
          </div>
        ) : profiles.length === 0 ? (
          <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>Nenhum funcionario cadastrado em ponto_profiles.</p>
        ) : (
          <select
            ref={selectRef}
            value={selectedProfileId}
            onChange={e => setSelectedProfileId(e.target.value)}
            style={{
              width: "100%", textAlign: "center", fontSize: 20, fontWeight: 700,
              fontFamily: "'Space Grotesk',sans-serif",
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 16, color: selectedProfileId ? "#fff000" : "rgba(255,255,255,0.3)",
              padding: "16px 20px", outline: "none", cursor: "pointer",
              appearance: "none", WebkitAppearance: "none",
            }}
          >
            <option value="" style={{ background: "#0c0c0c", color: "rgba(255,255,255,0.3)" }}>-- Selecionar --</option>
            {profiles.map(p => (
              <option key={p.id} value={p.id} style={{ background: "#0c0c0c", color: "#fff" }}>{p.name}</option>
            ))}
          </select>
        )}

        {/* Matched Employee */}
        <AnimatePresence>
          {selectedProfile && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="flex items-center gap-3 px-4 py-3 rounded-xl"
              style={{ background: "rgba(255,240,0,0.08)", border: "1px solid rgba(255,240,0,0.15)" }}>
              <div className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ background: "rgba(255,240,0,0.15)" }}>
                <User style={{ width: 20, height: 20, color: "#fff000" }} />
              </div>
              <span style={{ color: "#fff", fontSize: 16, fontWeight: 600, fontFamily: "'Inter',sans-serif" }}>{selectedProfile.name}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 4 Record Type Buttons */}
        <div className="grid grid-cols-2 gap-3 w-full">
          {(["entrada", "saida_almoco", "retorno_almoco", "saida"] as RecordType[]).map(rt => {
            const info = RECORD_TYPE_LABELS[rt];
            const isDisabled = !selectedProfile || registerMutation.isPending;
            return (
              <motion.button
                key={rt}
                onClick={() => registerMutation.mutate(rt)}
                disabled={isDisabled}
                whileHover={!isDisabled ? { scale: 1.03, boxShadow: `0 0 20px ${info.color}40` } : {}}
                whileTap={!isDisabled ? { scale: 0.97 } : {}}
                style={{
                  padding: "18px 16px", borderRadius: 16,
                  background: isDisabled ? "rgba(255,255,255,0.03)" : `${info.color}15`,
                  color: isDisabled ? "rgba(255,255,255,0.15)" : info.color,
                  fontSize: 14, fontWeight: 800, fontFamily: "'Space Grotesk',sans-serif",
                  border: `1px solid ${isDisabled ? "rgba(255,255,255,0.05)" : `${info.color}30`}`,
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  letterSpacing: "0.02em", textTransform: "uppercase",
                }}
              >
                {registerMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                ) : (
                  info.label
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      {/* Last Records */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
        style={{ width: "100%", maxWidth: 480 }}>
        <p className="text-xs uppercase tracking-widest mb-3" style={{ color: "rgba(255,255,255,0.25)", textAlign: "center" }}>
          Registros de hoje
        </p>
        {recordsLoading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: "rgba(255,255,255,0.2)" }} />
          </div>
        ) : enrichedRecords.length === 0 ? (
          <div className="text-center py-6">
            <p style={{ color: "rgba(255,255,255,0.2)", fontSize: 13 }}>Nenhum registro hoje.</p>
          </div>
        ) : (
          <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, overflow: "hidden" }}>
            {enrichedRecords.slice(0, 8).map((r, i) => {
              const info = RECORD_TYPE_LABELS[r.record_type as RecordType] || { label: r.record_type, color: "#888" };
              const timeStr = new Date(r.record_time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
              return (
                <motion.div key={r.id}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between px-4 py-3"
                  style={{ borderBottom: i < enrichedRecords.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                      style={{ background: `${info.color}15`, color: info.color }}>{r.profileName[0]}</div>
                    <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: 500 }}>{r.profileName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold"
                      style={{ background: `${info.color}15`, color: info.color }}>
                      {info.label}
                    </span>
                    <span style={{ color: "#fff000", fontSize: 13, fontWeight: 700, fontFamily: "'Space Grotesk',sans-serif" }}>{timeStr}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>
    </div>
  );
}
