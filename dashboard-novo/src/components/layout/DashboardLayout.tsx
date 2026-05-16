import { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { useColors } from "../../hooks/useColors";

const ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  "/dashboard":                { title: "Dashboard",       subtitle: new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) },
  "/dashboard/agendamentos":   { title: "Agendamentos",    subtitle: "Gerenciar agenda do dia" },
  "/dashboard/clientes":       { title: "Clientes",        subtitle: "Base de clientes da Reset" },
  "/dashboard/servicos":       { title: "Serviços",        subtitle: "Catálogo de serviços oferecidos" },
  "/dashboard/receitas":       { title: "Receitas",        subtitle: "Controle de entradas financeiras" },
  "/dashboard/despesas":       { title: "Despesas",        subtitle: "Controle de gastos e saídas" },
  "/dashboard/relatorios":     { title: "Relatórios",      subtitle: "Análises e métricas do negócio" },
  "/dashboard/configuracoes":  { title: "Configurações",   subtitle: "Ajustes do sistema" },
  "/dashboard/profissionais":  { title: "Profissionais",   subtitle: "Equipe de detailers e especialistas" },
  "/dashboard/comissoes":      { title: "Comissões",       subtitle: "Regras e histórico de comissões" },
  "/dashboard/estoque":        { title: "Estoque",         subtitle: "Produtos e movimentações" },
  "/dashboard/checklist":      { title: "Checklist",       subtitle: "Acompanhamento dos serviços do dia" },
  "/dashboard/clientes-inativos": { title: "Clientes Inativos", subtitle: "Clientes sem retorno recente" },
  "/dashboard/executivo":        { title: "Dashboard Executivo", subtitle: "Visão estratégica do negócio" },
  "/dashboard/comparativos":     { title: "Comparativos",        subtitle: "Análise comparativa de períodos" },
  "/dashboard/tendencias":       { title: "Tendências",          subtitle: "Análise de crescimento e projeções" },
  "/dashboard/ticket-medio":     { title: "Ticket Médio",        subtitle: "Análise do valor médio por serviço" },
  "/dashboard/nota-fiscal":      { title: "Nota Fiscal",         subtitle: "Emissão e gestão de NF-e" },
  "/dashboard/pagamentos":       { title: "Pagamentos",          subtitle: "Controle de recebimentos" },
  "/dashboard/indicacoes":       { title: "Indicações",          subtitle: "Programa de indicação de clientes" },
  "/dashboard/registro-ponto":     { title: "Registro de Ponto",    subtitle: "Registre sua entrada e saída" },
  "/dashboard/gerenciamento-ponto":{ title: "Gerenciamento de Ponto",subtitle: "Controle de frequência da equipe" },
  "/dashboard/relatorios-ponto":   { title: "Relatórios de Ponto",  subtitle: "Análise de horas e frequência" },
  "/dashboard/portal-cliente":     { title: "Portal do Cliente",    subtitle: "Configuração do portal externo" },
  "/dashboard/config-empresa":     { title: "Dados da Empresa",     subtitle: "Configurações do estabelecimento" },
  "/dashboard/identidade-visual":  { title: "Identidade Visual",    subtitle: "Personalização do sistema" },
  "/dashboard/chat":               { title: "Chat",                 subtitle: "Mensagens com clientes" },
  "/dashboard/renovar":            { title: "Plano",                subtitle: "Gerencie sua assinatura" },
  "/dashboard/admin":              { title: "Super Admin",          subtitle: "Painel administrativo geral" },
  "/dashboard/admin/tenants":      { title: "Tenants",              subtitle: "Gestão de clientes do SaaS" },
  "/dashboard/admin/planos":       { title: "Planos",               subtitle: "Gestão de planos e preços" },
};

export default function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isDark, pageBg } = useColors();
  const location = useLocation();

  // Close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const meta = ROUTE_META[location.pathname] ?? { title: "Dashboard", subtitle: "" };

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: pageBg, transition: "background 0.3s" }}
    >
      {/* Desktop sidebar */}
      <div className="hidden md:block">
        <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((c) => !c)} />
      </div>

      {/* Mobile backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
            className="fixed inset-y-0 left-0 z-50 md:hidden"
          >
            <Sidebar collapsed={false} onToggle={() => setMobileOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar title={meta.title} subtitle={meta.subtitle} onMenuToggle={() => setMobileOpen(true)} />

        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 overflow-y-auto"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
