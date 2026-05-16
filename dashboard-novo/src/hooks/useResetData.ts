import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const DAYS_PT = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];

function getTier(total: number, visits: number): "ouro" | "prata" | "bronze" {
  if (total >= 3000 || visits >= 15) return "ouro";
  if (total >= 1000 || visits >= 7) return "prata";
  return "bronze";
}

function formatLastService(dateStr: string | null): string {
  if (!dateStr) return "sem serviço";
  const d = new Date(dateStr + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return "hoje";
  if (diff === 1) return "há 1 dia";
  if (diff < 7) return `há ${diff} dias`;
  if (diff < 14) return "há 1 semana";
  if (diff < 30) return `há ${Math.floor(diff / 7)} semanas`;
  if (diff < 60) return "há 1 mês";
  return `há ${Math.floor(diff / 30)} meses`;
}

function fmtDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function fmtPayMethod(m: string): string {
  if (m === "pix") return "PIX";
  if (m === "card") return "Cartão";
  if (m === "local") return "Dinheiro";
  return m;
}

async function getOwnerId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
export interface DashboardData {
  kpiRevenue: number;
  kpiClients: number;
  kpiAppointments: number;
  kpiAvgTicket: number;
  prevRevenue: number;
  prevClients: number;
  prevAppointments: number;
  todayCount: number;
  todayRevenue: number;
  completedTodayCount: number;
  revenueChart: { month: string; receita: number; meta: number }[];
  weeklyChart: { day: string; s: number }[];
  recentServices: { client: string; service: string; vehicle: string; value: number; status: string; time: string }[];
  topServices: { name: string; count: number; revenue: number }[];
}

export type DashboardPeriod = "semana" | "mes" | "trimestre" | "ano" | "tudo" | "custom";

export interface CustomDateRange { start: string; end: string }

function getPeriodBounds(
  period: DashboardPeriod,
  custom?: CustomDateRange,
): { periodStart: string; periodEnd: string | null; prevStart: string; prevEnd: string } {
  const now = new Date();
  const cm = now.getMonth(), cy = now.getFullYear();
  const iso = (d: Date) => d.toISOString().split("T")[0];
  const todayStr = iso(now);

  if (period === "tudo") {
    return { periodStart: "2000-01-01", periodEnd: null, prevStart: "1999-01-01", prevEnd: "1999-12-31" };
  }
  if (period === "custom" && custom?.start && custom?.end) {
    const startMs = new Date(custom.start).getTime();
    const endMs   = new Date(custom.end).getTime();
    const durMs   = endMs - startMs;
    const prevEnd = iso(new Date(startMs - 86400000));
    const prevStart = iso(new Date(startMs - durMs - 86400000));
    return { periodStart: custom.start, periodEnd: custom.end, prevStart, prevEnd };
  }
  if (period === "semana") {
    const d = new Date(now);
    const day = d.getDay();
    d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    d.setHours(0, 0, 0, 0);
    const periodStart = iso(d);
    const prevEnd = iso(new Date(d.getTime() - 86400000));
    const prevD = new Date(d.getTime() - 7 * 86400000);
    return { periodStart, periodEnd: null, prevStart: iso(prevD), prevEnd };
  }
  if (period === "mes") {
    const periodStart = iso(new Date(cy, cm, 1));
    const prevStart   = iso(new Date(cy, cm - 1, 1));
    const prevEnd     = iso(new Date(cy, cm, 0));
    return { periodStart, periodEnd: null, prevStart, prevEnd };
  }
  if (period === "trimestre") {
    const periodStart = iso(new Date(cy, cm - 2, 1));
    const prevStart   = iso(new Date(cy, cm - 5, 1));
    const prevEnd     = iso(new Date(cy, cm - 2, 0));
    return { periodStart, periodEnd: null, prevStart, prevEnd };
  }
  // ano
  const periodStart = iso(new Date(cy, 0, 1));
  const prevStart   = iso(new Date(cy - 1, 0, 1));
  const prevEnd     = iso(new Date(cy - 1, 11, 31));
  return { periodStart, periodEnd: null, prevStart, prevEnd };
}

export function useDashboardData(period: DashboardPeriod = "mes", customRange?: CustomDateRange) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const rangeKey = customRange ? `${customRange.start}_${customRange.end}` : "";

  useEffect(() => {
    if (period === "custom" && (!customRange?.start || !customRange?.end)) return;
    setLoading(true);
    async function load() {
      const ownerId = await getOwnerId();
      if (!ownerId) { setLoading(false); return; }

      const now = new Date();
      const cm = now.getMonth(), cy = now.getFullYear();
      const todayStr   = now.toISOString().split("T")[0];
      const weekMonday = (() => {
        const d = new Date(now);
        const day = d.getDay();
        d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
        d.setHours(0, 0, 0, 0);
        return d.toISOString().split("T")[0];
      })();

      const { periodStart, periodEnd, prevStart, prevEnd } = getPeriodBounds(period, customRange);

      const [{ data: svcs }, { data: appts }, { data: clients }] = await Promise.all([
        // services = serviços realizados/faturados (fonte de receita)
        supabase.from("services")
          .select("service_date, service_type, value, vehicle_type, client_id, payment_method, clients(name)")
          .eq("owner_id", ownerId)
          .order("service_date", { ascending: false }),
        // appointments = agendamentos futuros/pendentes
        supabase.from("appointments")
          .select("appointment_date, appointment_time, service_type, estimated_value, status, vehicle_type, clients(name)")
          .eq("owner_id", ownerId)
          .order("appointment_date", { ascending: false })
          .order("appointment_time", { ascending: false }),
        supabase.from("clients").select("id, created_at").eq("owner_id", ownerId),
      ]);

      const allSvcs    = svcs || [];
      const allAppts   = appts || [];
      const allClients = clients || [];

      // Revenue KPIs from services table
      const periodSvcs = allSvcs.filter(s =>
        s.service_date >= periodStart &&
        (periodEnd === null || s.service_date <= periodEnd)
      );
      const prevSvcs = allSvcs.filter(s => s.service_date >= prevStart && s.service_date <= prevEnd);

      const kpiRevenue      = periodSvcs.reduce((s, a) => s + (Number(a.value) || 0), 0);
      const prevRevenue     = prevSvcs.reduce((s, a) => s + (Number(a.value) || 0), 0);

      // Appointment KPIs from appointments table
      const periodAppts     = allAppts.filter(a =>
        a.appointment_date >= periodStart &&
        (periodEnd === null || a.appointment_date <= periodEnd)
      );
      const prevAppts       = allAppts.filter(a => a.appointment_date >= prevStart && a.appointment_date <= prevEnd);

      const kpiClients      = allClients.length;
      const prevClients     = allClients.filter(c => c.created_at <= prevEnd).length;
      const kpiAppointments = periodAppts.length;
      const prevAppointments = prevAppts.length;
      const kpiAvgTicket    = periodSvcs.length > 0 ? Math.round(kpiRevenue / periodSvcs.length) : 0;

      // Revenue chart — last 8 months from services
      const revenueChart = Array.from({ length: 8 }, (_, i) => {
        const d = new Date(cy, cm - (7 - i), 1);
        const s = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
        const e = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const rev = allSvcs.filter(a => a.service_date >= s && a.service_date <= e)
          .reduce((sum, a) => sum + (Number(a.value) || 0), 0);
        return { month: MONTHS_PT[d.getMonth()], receita: rev, meta: 20000 };
      });

      // Weekly chart — services this week
      const weekSvcs = allSvcs.filter(a => a.service_date >= weekMonday);
      const weeklyChart = [1,2,3,4,5,6,0].map(dow => ({
        day: DAYS_PT[dow],
        s: weekSvcs.filter(a => new Date(a.service_date + "T00:00:00").getDay() === dow).length,
      }));

      // Today stats — from services (realized) + appointments (scheduled)
      const todayAppts  = allAppts.filter(a => a.appointment_date === todayStr);
      const todaySvcs   = allSvcs.filter(a => a.service_date === todayStr);
      const todayCount  = todayAppts.length;
      const todayRevenue = todaySvcs.reduce((s, a) => s + (Number(a.value) || 0), 0);
      const completedTodayCount = todayAppts.filter(a => a.status === "completed").length;

      // Recent services — from services table
      const recentSrc = todaySvcs.length > 0 ? todaySvcs : allSvcs;
      const recentServices = recentSrc.slice(0, 5).map(a => ({
        client: (a.clients as any)?.name || "Cliente",
        service: a.service_type,
        vehicle: a.vehicle_type,
        value: Number(a.value) || 0,
        status: "completed",
        time: "—",
      }));

      // Top services — from services in selected period
      const svcMap: Record<string, { count: number; revenue: number }> = {};
      periodSvcs.forEach(a => {
        if (!svcMap[a.service_type]) svcMap[a.service_type] = { count: 0, revenue: 0 };
        svcMap[a.service_type].count++;
        svcMap[a.service_type].revenue += Number(a.value) || 0;
      });
      const topServices = Object.entries(svcMap)
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

      setData({
        kpiRevenue, kpiClients, kpiAppointments, kpiAvgTicket,
        prevRevenue, prevClients, prevAppointments,
        todayCount, todayRevenue, completedTodayCount,
        revenueChart, weeklyChart, recentServices, topServices,
      });
      setLoading(false);
    }
    load();
  }, [period, rangeKey]);

  return { data, loading };
}

// ─── Agendamentos ─────────────────────────────────────────────────────────────
export interface AgendamentoItem {
  id: string;
  clientId: string;  // for history fetch
  time: string;
  endTime: string;
  durationMinutes: number;
  date: string;
  rawDate: string;   // ISO "YYYY-MM-DD" for editing
  client: string;
  phone: string;
  service: string;
  vehicle: string;
  value: number;
  status: string;
}

export function useAgendamentos(
  filter: string,
  customRange?: { start: string; end: string },
  refreshKey?: number,
) {
  const [appointments, setAppointments] = useState<AgendamentoItem[]>([]);
  const [counts, setCounts] = useState({ total: 0, completed: 0, inProgress: 0, pending: 0 });
  const [loading, setLoading] = useState(true);

  const rangeKey = customRange ? `${customRange.start}_${customRange.end}` : "";

  useEffect(() => {
    // Don't fetch if custom range is selected but empty
    if (filter === "Personalizado" && (!customRange?.start || !customRange?.end)) {
      setAppointments([]);
      setCounts({ total: 0, completed: 0, inProgress: 0, pending: 0 });
      setLoading(false);
      return;
    }

    setLoading(true);
    async function load() {
      const ownerId = await getOwnerId();
      if (!ownerId) { setLoading(false); return; }

      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];
      const weekStart = (() => {
        const d = new Date(now);
        const day = d.getDay();
        d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
        return d.toISOString().split("T")[0];
      })();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];

      let q = supabase.from("appointments")
        .select("id, client_id, appointment_date, appointment_time, end_time, duration_minutes, service_type, estimated_value, status, vehicle_type, clients(name, phone)")
        .eq("owner_id", ownerId)
        .order("appointment_date", { ascending: true })
        .order("appointment_time", { ascending: true });

      if (filter === "Hoje") q = q.eq("appointment_date", todayStr);
      else if (filter === "Esta semana") q = q.gte("appointment_date", weekStart);
      else if (filter === "Este mês") q = q.gte("appointment_date", monthStart);
      else if (filter === "Personalizado" && customRange?.start && customRange?.end) {
        q = q.gte("appointment_date", customRange.start).lte("appointment_date", customRange.end);
      }

      const { data } = await q;
      const appts = data || [];

      setAppointments(appts.map(a => ({
        id: a.id,
        clientId: (a as any).client_id || "",
        rawDate: a.appointment_date,
        time: (a.appointment_time || "09:00").substring(0, 5),
        endTime: ((a as any).end_time || "").substring(0, 5),
        durationMinutes: (a as any).duration_minutes || 60,
        date: fmtDate(a.appointment_date),
        client: (a.clients as any)?.name || "Cliente",
        phone: (a.clients as any)?.phone || "",
        service: a.service_type,
        vehicle: a.vehicle_type,
        value: a.estimated_value,
        status: a.status,
      })));

      setCounts({
        total: appts.length,
        completed: appts.filter(a => a.status === "completed").length,
        inProgress: appts.filter(a => a.status === "in_progress").length,
        pending: appts.filter(a => a.status === "pending").length,
      });
      setLoading(false);
    }
    load();
  }, [filter, rangeKey, refreshKey]);

  return { appointments, counts, loading };
}

// ─── Clientes ────────────────────────────────────────────────────────────────
export interface ClienteItem {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  lastService: string;
  total: number;
  tier: "ouro" | "prata" | "bronze";
  visits: number;
  instagram?: string | null;
  google_review?: boolean | null;
}

export interface ClienteHistoryItem {
  service: string;
  date: string;
  value: number;
  duration: string;
}

export function useClientes() {
  const [clients, setClients] = useState<ClienteItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const ownerId = await getOwnerId();
      if (!ownerId) { setLoading(false); return; }

      const [{ data: clientsData }, { data: apptsData }] = await Promise.all([
        supabase.from("clients").select("id, name, phone, instagram, google_review").eq("owner_id", ownerId).order("name"),
        supabase.from("appointments")
          .select("client_id, estimated_value, status, appointment_date, vehicle_type")
          .eq("owner_id", ownerId),
      ]);

      const appts = apptsData || [];
      const enriched: ClienteItem[] = (clientsData || []).map(client => {
        const ca = appts.filter(a => a.client_id === client.id);
        const done = ca.filter(a => a.status === "completed");
        const total = done.reduce((s, a) => s + (a.estimated_value || 0), 0);
        const visits = done.length;
        const latest = ca.sort((a, b) => b.appointment_date.localeCompare(a.appointment_date))[0];
        return {
          id: client.id,
          name: client.name,
          phone: client.phone,
          vehicle: latest?.vehicle_type || "Carro",
          lastService: formatLastService(latest?.appointment_date ?? null),
          total,
          tier: getTier(total, visits),
          visits,
          instagram: client.instagram,
          google_review: client.google_review,
        };
      });

      setClients(enriched);
      setLoading(false);
    }
    load();
  }, []);

  return { clients, loading };
}

export async function fetchClientHistory(clientId: string): Promise<ClienteHistoryItem[]> {
  const { data } = await supabase
    .from("appointments")
    .select("service_type, appointment_date, estimated_value")
    .eq("client_id", clientId)
    .eq("status", "completed")
    .order("appointment_date", { ascending: false });

  return (data || []).map(a => ({
    service: a.service_type,
    date: new Date(a.appointment_date + "T00:00:00").toLocaleDateString("pt-BR"),
    value: a.estimated_value,
    duration: "—",
  }));
}

// ─── Receitas ────────────────────────────────────────────────────────────────
export interface ReceitaKpis {
  month: number; week: number; today: number; rate: number;
}
export interface ReceitaPayment {
  date: string; client: string; service: string; value: number; method: string; status: string;
}

export function useReceitas() {
  const [kpis, setKpis] = useState<ReceitaKpis>({ month: 0, week: 0, today: 0, rate: 0 });
  const [payments, setPayments] = useState<ReceitaPayment[]>([]);
  const [revenueChart, setRevenueChart] = useState<{ month: string; receita: number }[]>([]);
  const [methodData, setMethodData] = useState<{ name: string; value: number; color: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const ownerId = await getOwnerId();
      if (!ownerId) { setLoading(false); return; }

      const now = new Date();
      const cm = now.getMonth(), cy = now.getFullYear();
      const todayStr   = now.toISOString().split("T")[0];
      const monthStart = new Date(cy, cm, 1).toISOString().split("T")[0];
      const weekAgo    = new Date(now.getTime() - 7 * 86400000).toISOString().split("T")[0];

      // Receitas = serviços realizados (tabela services)
      const { data } = await supabase.from("services")
        .select("service_date, service_type, value, payment_method, clients(name)")
        .eq("owner_id", ownerId)
        .order("service_date", { ascending: false });

      const all = data || [];

      // KPIs
      const monthRev = all.filter(a => a.service_date >= monthStart).reduce((s, a) => s + (Number(a.value) || 0), 0);
      const weekRev  = all.filter(a => a.service_date >= weekAgo).reduce((s, a) => s + (Number(a.value) || 0), 0);
      const todayRev = all.filter(a => a.service_date === todayStr).reduce((s, a) => s + (Number(a.value) || 0), 0);
      // taxa de conversão: services / (services + appointments pendentes)
      const { count: pendingCount } = await supabase.from("appointments").select("id", { count: "exact", head: true }).eq("owner_id", ownerId).eq("status", "pending");
      const total = all.length + (pendingCount || 0);
      const rate  = total > 0 ? Math.round((all.length / total) * 100) : 100;
      setKpis({ month: monthRev, week: weekRev, today: todayRev, rate });

      // Payments list
      setPayments(all.slice(0, 20).map(a => ({
        date: fmtDate(a.service_date),
        client: (a.clients as any)?.name || "Cliente",
        service: a.service_type,
        value: Number(a.value) || 0,
        method: fmtPayMethod(a.payment_method),
        status: "paid",
      })));

      // Revenue chart (last 8 months)
      const revenueChart = Array.from({ length: 8 }, (_, i) => {
        const d = new Date(cy, cm - (7 - i), 1);
        const s = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
        const e = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const rev = all.filter(a => a.service_date >= s && a.service_date <= e)
          .reduce((sum, a) => sum + (Number(a.value) || 0), 0);
        return { month: MONTHS_PT[d.getMonth()], receita: rev };
      });
      setRevenueChart(revenueChart);

      // Payment method breakdown
      const methodCounts: Record<string, number> = {};
      all.forEach(a => {
        const m = fmtPayMethod(a.payment_method);
        methodCounts[m] = (methodCounts[m] || 0) + 1;
      });
      const totalPay = Object.values(methodCounts).reduce((s, v) => s + v, 0);
      const colors: Record<string, string> = { PIX: "#fff000", Cartão: "rgba(255,240,0,0.45)", Dinheiro: "rgba(255,240,0,0.2)" };
      setMethodData(Object.entries(methodCounts).map(([name, count]) => ({
        name,
        value: totalPay > 0 ? Math.round((count / totalPay) * 100) : 0,
        color: colors[name] || "#888",
      })));

      setLoading(false);
    }
    load();
  }, []);

  return { kpis, payments, revenueChart, methodData, loading };
}

// ─── Despesas ────────────────────────────────────────────────────────────────
export interface DespesaKpis {
  month: number; week: number; topCategory: string; topValue: number; vsLastMonth: number;
}
export interface DespesaItem {
  date: string; category: string; desc: string; value: number; vendor: string;
}

export function useDespesas() {
  const [kpis, setKpis] = useState<DespesaKpis>({ month: 0, week: 0, topCategory: "—", topValue: 0, vsLastMonth: 0 });
  const [expenses, setExpenses] = useState<DespesaItem[]>([]);
  const [categoryData, setCategoryData] = useState<{ name: string; value: number }[]>([]);
  const [monthlyChart, setMonthlyChart] = useState<{ month: string; despesas: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const ownerId = await getOwnerId();
      if (!ownerId) { setLoading(false); return; }

      const now = new Date();
      const cm = now.getMonth(), cy = now.getFullYear();
      const monthStart = new Date(cy, cm, 1).toISOString().split("T")[0];
      const prevStart  = new Date(cy, cm - 1, 1).toISOString().split("T")[0];
      const prevEnd    = new Date(cy, cm, 0).toISOString().split("T")[0];
      const weekAgo    = new Date(now.getTime() - 7 * 86400000).toISOString().split("T")[0];

      const { data } = await supabase.from("expenses")
        .select("data, categoria, descricao, valor, forma_pagamento")
        .eq("owner_id", ownerId)
        .order("data", { ascending: false });

      const all = data || [];

      const monthExp = all.filter(e => e.data >= monthStart);
      const prevExp  = all.filter(e => e.data >= prevStart && e.data <= prevEnd);
      const weekExp  = all.filter(e => e.data >= weekAgo);

      const monthTotal = monthExp.reduce((s, e) => s + (e.valor || 0), 0);
      const prevTotal  = prevExp.reduce((s, e) => s + (e.valor || 0), 0);
      const weekTotal  = weekExp.reduce((s, e) => s + (e.valor || 0), 0);

      // Category breakdown (current month)
      const cats: Record<string, number> = {};
      monthExp.forEach(e => { cats[e.categoria] = (cats[e.categoria] || 0) + (e.valor || 0); });
      const sortedCats = Object.entries(cats).sort((a, b) => b[1] - a[1]);
      const topCat = sortedCats[0] ?? ["—", 0];

      const vsLastMonth = prevTotal > 0 ? Math.round(((monthTotal - prevTotal) / prevTotal) * 100) : 0;
      setKpis({ month: monthTotal, week: weekTotal, topCategory: topCat[0], topValue: topCat[1] as number, vsLastMonth });

      setExpenses(all.slice(0, 20).map(e => ({
        date: fmtDate(e.data),
        category: e.categoria,
        desc: e.descricao,
        value: e.valor,
        vendor: e.forma_pagamento,
      })));

      setCategoryData(sortedCats.map(([name, value]) => ({ name, value: value as number })));

      // Monthly chart (last 8 months)
      const chart = Array.from({ length: 8 }, (_, i) => {
        const d = new Date(cy, cm - (7 - i), 1);
        const s = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
        const e = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
        const total = all.filter(x => x.data >= s && x.data <= e).reduce((sum, x) => sum + (x.valor || 0), 0);
        return { month: MONTHS_PT[d.getMonth()], despesas: total };
      });
      setMonthlyChart(chart);
      setLoading(false);
    }
    load();
  }, []);

  return { kpis, expenses, categoryData, monthlyChart, loading };
}

// ─── Company Settings ─────────────────────────────────────────────────────────
export interface CompanySettings {
  company_name: string;
  cnpj: string;
  phone: string;
  address: string;
}

export function useCompanySettings() {
  const [settings, setSettings] = useState<CompanySettings>({
    company_name: "Minha Estética",
    cnpj: "",
    phone: "",
    address: "",
  });
  const [userEmail, setUserEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const ownerId = await getOwnerId();
      if (!ownerId) { setLoading(false); return; }

      // Load auth user email
      const { data: userData } = await supabase.auth.getUser();
      setUserEmail(userData.user?.email ?? "");

      // Load company settings
      const { data } = await supabase
        .from("company_settings")
        .select("company_name, cnpj, phone, address")
        .eq("owner_id", ownerId)
        .maybeSingle();

      if (data) {
        setSettings({
          company_name: data.company_name ?? "Minha Estética",
          cnpj: data.cnpj ?? "",
          phone: data.phone ?? "",
          address: data.address ?? "",
        });
      }
      setLoading(false);
    }
    load();
  }, []);

  async function saveSettings(updated: CompanySettings): Promise<boolean> {
    setSaving(true);
    const ownerId = await getOwnerId();
    if (!ownerId) { setSaving(false); return false; }

    const { error } = await supabase
      .from("company_settings")
      .upsert({ owner_id: ownerId, ...updated }, { onConflict: "owner_id" });

    setSaving(false);
    if (!error) setSettings(updated);
    return !error;
  }

  return { settings, userEmail, loading, saving, saveSettings };
}
