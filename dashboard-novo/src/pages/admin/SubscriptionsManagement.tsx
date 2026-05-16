import { motion } from "framer-motion";
import { CreditCard } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AccentCard } from "@/components/ui/animated";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// ── Types ───────────────────────────────────────────────────────────────────
interface Subscription {
  id: string;
  status: string;
  billing_cycle: string;
  current_period_end: string | null;
  tenant: { business_name: string } | null;
  plan: { name: string; price_monthly: number } | null;
}

const STATUS_MAP: Record<string, { label: string; variant: "default" | "outline" | "destructive" | "secondary" }> = {
  trialing:  { label: "Trial",     variant: "outline" },
  active:    { label: "Ativa",     variant: "default" },
  past_due:  { label: "Atrasada",  variant: "destructive" },
  cancelled: { label: "Cancelada", variant: "secondary" },
  suspended: { label: "Suspensa",  variant: "destructive" },
};

function fmtBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR");
}

// ── Animation variants ──────────────────────────────────────────────────────
const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20, filter: "blur(4px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] },
  },
};

// ── Page ────────────────────────────────────────────────────────────────────
export default function SubscriptionsManagement() {
  const { data: subscriptions, isLoading } = useQuery({
    queryKey: ["admin-subscriptions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscriptions")
        .select(`
          id,
          status,
          billing_cycle,
          current_period_end,
          tenant:tenants(business_name),
          plan:plans(name, price_monthly)
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Subscription[];
    },
  });

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="px-6 py-6 space-y-6"
    >
      {/* Header */}
      <motion.div variants={fadeUp}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#fff000]/10 border border-[#fff000]/20">
            <CreditCard className="w-5 h-5 text-[#fff000]" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight">
              Assinaturas
            </h1>
            <p className="text-xs text-white/40">
              Gerencie as assinaturas de todas as esteticas
            </p>
          </div>
        </div>
      </motion.div>

      {/* Table */}
      <motion.div variants={fadeUp}>
        <AccentCard className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Estetica
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Plano
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Valor
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Status
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Ciclo
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Vencimento
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i} className="border-white/[0.04]">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-24 bg-white/[0.06]" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : !subscriptions || subscriptions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16 text-white/30">
                    <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Nenhuma assinatura encontrada</p>
                  </TableCell>
                </TableRow>
              ) : (
                subscriptions.map((sub) => {
                  const statusInfo = STATUS_MAP[sub.status] ?? {
                    label: sub.status,
                    variant: "secondary" as const,
                  };
                  return (
                    <TableRow
                      key={sub.id}
                      className="border-white/[0.04] hover:bg-white/[0.02]"
                    >
                      <TableCell className="text-sm font-semibold text-white">
                        {sub.tenant?.business_name ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm text-white/60">
                        {sub.plan?.name ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm font-mono text-white/60">
                        {sub.plan?.price_monthly != null
                          ? fmtBRL(sub.plan.price_monthly)
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={statusInfo.variant}
                          className={
                            sub.status === "active"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : sub.status === "trialing"
                              ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                              : sub.status === "past_due" || sub.status === "suspended"
                              ? "bg-red-500/10 text-red-400 border-red-500/20"
                              : "bg-white/5 text-white/40 border-white/10"
                          }
                        >
                          {statusInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-white/50 capitalize">
                        {sub.billing_cycle ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm text-white/50">
                        {fmtDate(sub.current_period_end)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </AccentCard>
      </motion.div>
    </motion.div>
  );
}
