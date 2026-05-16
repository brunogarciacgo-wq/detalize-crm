import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { ThemeContext, type Theme } from "./hooks/useTheme";

const queryClient = new QueryClient();

// Layout
import DashboardLayout from "./components/layout/DashboardLayout";

// Auth
import Login from "./pages/Login";
import ProtectedRoute from "./components/auth/ProtectedRoute";

// Pages
import Dashboard        from "./pages/Dashboard";
import Agendamentos    from "./pages/Agendamentos";
import Clientes        from "./pages/Clientes";
import Servicos        from "./pages/Servicos";
import Receitas        from "./pages/Receitas";
import RegistrarServico from "./pages/RegistrarServico";
import Despesas        from "./pages/Despesas";
import Relatorios      from "./pages/Relatorios";
import Configuracoes   from "./pages/Configuracoes";
import Profissionais   from "./pages/Profissionais";
import Comissoes       from "./pages/Comissoes";
import Estoque         from "./pages/Estoque";
import ChecklistDetailer from "./pages/ChecklistDetailer";
import ClientHistory   from "./pages/ClientHistory";
import ClientesInativos from "./pages/ClientesInativos";
import DashboardExecutivo from "./pages/DashboardExecutivo";
import Comparativos from "./pages/Comparativos";
import TendenciasCrescimento from "./pages/TendenciasCrescimento";
import TicketMedio from "./pages/TicketMedio";
import NotaFiscal from "./pages/NotaFiscal";
import PagamentoInApp from "./pages/PagamentoInApp";
import Indicacoes from "./pages/Indicacoes";
import RegistroPonto from "./pages/RegistroPonto";
import GerenciamentoPonto from "./pages/GerenciamentoPonto";
import PontoTerminal from "./pages/PontoTerminal";
import RelatoriosPonto from "./pages/RelatoriosPonto";
import ClientPortal from "./pages/ClientPortal";
import ConfiguracoesEmpresa from "./pages/ConfiguracoesEmpresa";
import IdentidadeVisual from "./pages/IdentidadeVisual";
import Chat from "./pages/Chat";
import Renovar from "./pages/Renovar";
import SuperAdminDashboard from "./pages/admin/SuperAdminDashboard";
import TenantsManagement from "./pages/admin/TenantsManagement";
import PlansManagement from "./pages/admin/PlansManagement";
import SubscriptionsManagement from "./pages/admin/SubscriptionsManagement";
import OnboardingWelcome from "./pages/onboarding/OnboardingWelcome";
import OnboardingSetup from "./pages/onboarding/OnboardingSetup";
import OnboardingTeam from "./pages/onboarding/OnboardingTeam";
import OnboardingPlan from "./pages/onboarding/OnboardingPlan";
import OnboardingComplete from "./pages/onboarding/OnboardingComplete";
import OnboardingLayout from "./pages/onboarding/OnboardingLayout";
import CadastroFuncionarios from "./pages/CadastroFuncionarios";
import ConfiguracoesNotificacoes from "./pages/ConfiguracoesNotificacoes";
import RelatoriosFinanceiros from "./pages/RelatoriosFinanceiros";
import CustomerLifetime from "./pages/CustomerLifetime";
import PortalHelp from "./pages/PortalHelp";
import VehiclePublic from "./pages/VehiclePublic";
import ClientPortalLogin from "./pages/ClientPortalLogin";
import PortalAgendar from "./pages/PortalAgendar";
import UpsellsBundles from "./pages/UpsellsBundles";
import ClientArea from "./pages/ClientArea";

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem("detalize-theme") as Theme | null) ?? "dark";
  });

  useEffect(() => {
    const html = document.documentElement;
    theme === "dark" ? html.classList.add("dark") : html.classList.remove("dark");
    localStorage.setItem("detalize-theme", theme);
  }, [theme]);

  const toggle = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <QueryClientProvider client={queryClient}>
    <ThemeContext.Provider value={{ theme, isDark: theme === "dark", toggle }}>
      <Toaster position="top-right" richColors theme={theme === "dark" ? "dark" : "light"} />
      <BrowserRouter>
        <Routes>
          {/* Auth */}
          <Route path="/" element={<Login />} />

          {/* Dashboard — nested routes with shared layout */}
          <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
            <Route index         element={<Dashboard />} />
            <Route path="agendamentos"  element={<Agendamentos />} />
            <Route path="clientes"      element={<Clientes />} />
            <Route path="servicos"      element={<Servicos />} />
            <Route path="upsells"       element={<UpsellsBundles />} />
            <Route path="receitas"      element={<Receitas />} />
            <Route path="registrar-servico" element={<RegistrarServico />} />
            <Route path="despesas"      element={<Despesas />} />
            <Route path="relatorios"    element={<Relatorios />} />
            <Route path="configuracoes" element={<Configuracoes />} />
            <Route path="profissionais"      element={<Profissionais />} />
            <Route path="comissoes"          element={<Comissoes />} />
            <Route path="estoque"            element={<Estoque />} />
            <Route path="checklist"          element={<ChecklistDetailer />} />
            <Route path="clientes/:id/historico" element={<ClientHistory />} />
            <Route path="clientes-inativos"  element={<ClientesInativos />} />
            <Route path="executivo"          element={<DashboardExecutivo />} />
            <Route path="comparativos"       element={<Comparativos />} />
            <Route path="tendencias"         element={<TendenciasCrescimento />} />
            <Route path="ticket-medio"       element={<TicketMedio />} />
            <Route path="nota-fiscal"        element={<NotaFiscal />} />
            <Route path="pagamentos"         element={<PagamentoInApp />} />
            <Route path="indicacoes"         element={<Indicacoes />} />
            <Route path="registro-ponto"     element={<RegistroPonto />} />
            <Route path="gerenciamento-ponto" element={<GerenciamentoPonto />} />
            <Route path="relatorios-ponto"   element={<RelatoriosPonto />} />
            <Route path="portal-cliente"     element={<ClientPortal />} />
            <Route path="config-empresa"     element={<ConfiguracoesEmpresa />} />
            <Route path="identidade-visual"  element={<IdentidadeVisual />} />
            <Route path="chat"               element={<Chat />} />
            <Route path="renovar"            element={<Renovar />} />
            <Route path="admin"              element={<SuperAdminDashboard />} />
            <Route path="admin/tenants"      element={<TenantsManagement />} />
            <Route path="admin/planos"       element={<PlansManagement />} />
            <Route path="admin/subscriptions" element={<SubscriptionsManagement />} />
            <Route path="cadastro-funcionarios" element={<CadastroFuncionarios />} />
            <Route path="notificacoes"       element={<ConfiguracoesNotificacoes />} />
            <Route path="relatorios-financeiros" element={<RelatoriosFinanceiros />} />
            <Route path="lifetime" element={<CustomerLifetime />} />
          </Route>

          {/* Fullscreen routes (no sidebar) */}
          <Route path="/terminal"          element={<ProtectedRoute><PontoTerminal /></ProtectedRoute>} />
          {/* Onboarding with layout */}
          <Route path="/onboarding" element={<OnboardingLayout />}>
            <Route index            element={<OnboardingWelcome />} />
            <Route path="setup"     element={<OnboardingSetup />} />
            <Route path="team"      element={<OnboardingTeam />} />
            <Route path="plan"      element={<OnboardingPlan />} />
            <Route path="complete"  element={<OnboardingComplete />} />
          </Route>

          {/* Portal do Cliente (fullscreen) */}
          <Route path="/portal/login"  element={<ClientPortalLogin />} />
          <Route path="/portal"        element={<ClientArea />} />
          <Route path="/portal/:slug/agendar" element={<PortalAgendar />} />
          <Route path="/portal/agendar" element={<PortalAgendar />} />
          <Route path="/portal/ajuda"  element={<PortalHelp />} />
          <Route path="/veiculo/:id"   element={<VehiclePublic />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeContext.Provider>
    </QueryClientProvider>
  );
}
