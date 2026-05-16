import { useState, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "../../hooks/useTheme";
import { supabase } from "../../integrations/supabase/client";
import {
  LayoutDashboard,
  CalendarClock,
  Users,
  Wrench,
  DollarSign,
  TrendingUp,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Zap,
  UserCheck,
  CheckSquare,
  Percent,
  Package,
  UserX,
  PieChart,
  ArrowLeftRight,
  Receipt,
  FileText,
  CreditCard,
  Gift,
  Clock,
  ClipboardList,
  FileBarChart,
  MessageCircle,
  Building2,
  Palette,
  Globe,
  Shield,
  Bell,
  Plus,
  Heart,
  Sparkles,
} from "lucide-react";

const navGroups = [
  {
    label: "Principal",
    items: [
      { icon: LayoutDashboard, label: "Dashboard", to: "/dashboard" },
      { icon: PieChart, label: "Executivo", to: "/dashboard/executivo" },
      { icon: CalendarClock, label: "Agendamentos", to: "/dashboard/agendamentos" },
      { icon: Wrench, label: "Serviços", to: "/dashboard/servicos" },
      { icon: Sparkles, label: "Ofertas & Pacotes", to: "/dashboard/upsells" },
      { icon: UserCheck, label: "Profissionais", to: "/dashboard/profissionais" },
      { icon: CheckSquare, label: "Checklist", to: "/dashboard/checklist" },
    ],
  },
  {
    label: "Clientes",
    items: [
      { icon: Users, label: "Clientes", to: "/dashboard/clientes" },
      { icon: UserX, label: "Inativos", to: "/dashboard/clientes-inativos" },
      { icon: Heart, label: "Lifetime", to: "/dashboard/lifetime" },
    ],
  },
  {
    label: "Equipe",
    items: [
      { icon: Users, label: "Funcionários", to: "/dashboard/cadastro-funcionarios" },
      { icon: Percent, label: "Comissões", to: "/dashboard/comissoes" },
    ],
  },
  {
    label: "Ponto",
    items: [
      { icon: Clock, label: "Registro", to: "/dashboard/registro-ponto" },
      { icon: ClipboardList, label: "Gerenciamento", to: "/dashboard/gerenciamento-ponto" },
      { icon: FileBarChart, label: "Relatórios Ponto", to: "/dashboard/relatorios-ponto" },
    ],
  },
  {
    label: "Financeiro",
    items: [
      { icon: Plus, label: "Registrar Serviço", to: "/dashboard/registrar-servico" },
      { icon: DollarSign, label: "Receitas", to: "/dashboard/receitas" },
      { icon: TrendingUp, label: "Despesas", to: "/dashboard/despesas" },
      { icon: Package, label: "Estoque", to: "/dashboard/estoque" },
      { icon: BarChart3, label: "Relatórios", to: "/dashboard/relatorios" },
      { icon: FileBarChart, label: "Lucros", to: "/dashboard/relatorios-financeiros" },
      { icon: ArrowLeftRight, label: "Comparativos", to: "/dashboard/comparativos" },
      { icon: TrendingUp, label: "Tendências", to: "/dashboard/tendencias" },
      { icon: Receipt, label: "Ticket Médio", to: "/dashboard/ticket-medio" },
      { icon: FileText, label: "Nota Fiscal", to: "/dashboard/nota-fiscal" },
      { icon: CreditCard, label: "Pagamentos", to: "/dashboard/pagamentos" },
    ],
  },
  {
    label: "Marketing",
    items: [
      { icon: Gift, label: "Indicações", to: "/dashboard/indicacoes" },
      { icon: Bell, label: "Notificações", to: "/dashboard/notificacoes" },
      { icon: MessageCircle, label: "Chat", to: "/dashboard/chat" },
    ],
  },
  {
    label: "Sistema",
    items: [
      { icon: Settings, label: "Configurações", to: "/dashboard/configuracoes" },
      { icon: Building2, label: "Empresa", to: "/dashboard/config-empresa" },
      { icon: Palette, label: "Identidade Visual", to: "/dashboard/identidade-visual" },
      { icon: Globe, label: "Portal Cliente", to: "/dashboard/portal-cliente" },
      { icon: CreditCard, label: "Plano", to: "/dashboard/renovar" },
      { icon: Shield, label: "Admin", to: "/dashboard/admin" },
      { icon: CreditCard, label: "Assinaturas", to: "/dashboard/admin/subscriptions" },
    ],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const [userEmail, setUserEmail] = useState<string>("...");
  const [userName, setUserName] = useState<string>("...");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserEmail(data.user.email ?? "");
        const meta = data.user.user_metadata;
        setUserName(meta?.name ?? meta?.full_name ?? data.user.email?.split("@")[0] ?? "Admin");
      }
    });
  }, []);

  const bg = isDark ? "#060606" : "#ffffff";
  const borderColor = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
  const labelColor = isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.25)";
  const inactiveColor = isDark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.45)";
  const hoverBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)";
  const activeBg = isDark ? "rgba(255,240,0,0.1)" : "rgba(255,240,0,0.15)";
  const userNameColor = isDark ? "rgba(255,255,255,0.8)" : "rgba(0,0,0,0.8)";
  const userEmailColor = isDark ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.35)";
  const toggleBg = isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
  const toggleBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.1)";
  const toggleIcon = isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)";

  return (
    <motion.aside
      animate={{ width: collapsed ? 68 : 230 }}
      transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
      className="flex-shrink-0 flex flex-col h-screen sticky top-0 overflow-hidden"
      style={{
        background: bg,
        borderRight: `1px solid ${borderColor}`,
        transition: "background 0.3s, border-color 0.3s",
      }}
    >
      {/* Logo */}
      <div
        className="flex items-center justify-center"
        style={{ borderBottom: `1px solid ${borderColor}`, minHeight: 80, padding: "10px 14px" }}
      >
        <img
          src="/detalize-logo.png"
          alt="Detalize CRM"
          className="object-contain"
          style={{ width: "100%", height: 68, filter: "drop-shadow(0 0 10px rgba(255,240,0,0.3))", transition: "all 0.2s" }}
        />
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-2 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <AnimatePresence>
              {!collapsed && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="px-3 mb-2 text-xs font-semibold uppercase tracking-widest"
                  style={{ color: labelColor }}
                >
                  {group.label}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/dashboard"}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-all duration-150 cursor-pointer"
                  style={({ isActive }) => ({
                    background: isActive ? activeBg : undefined,
                    color: isActive ? "#ccb800" : inactiveColor,
                  })}
                  onMouseEnter={(e) => { if (!(e.currentTarget as HTMLElement).getAttribute('aria-current')) (e.currentTarget as HTMLElement).style.background = hoverBg; }}
                  onMouseLeave={(e) => { if (!(e.currentTarget as HTMLElement).getAttribute('aria-current')) (e.currentTarget as HTMLElement).style.background = ''; }}
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className="w-4 h-4 flex-shrink-0"
                        style={{ color: isActive ? "#ccb800" : inactiveColor }}
                      />
                      <AnimatePresence>
                        {!collapsed && (
                          <motion.span
                            initial={{ opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -6 }}
                            transition={{ duration: 0.15 }}
                            className="text-sm font-medium whitespace-nowrap"
                            style={{
                              fontFamily: "'Inter', sans-serif",
                              color: isActive ? "#ccb800" : inactiveColor,
                            }}
                          >
                            {item.label}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div
        className="px-2 py-3 space-y-1"
        style={{ borderTop: `1px solid ${borderColor}` }}
      >
        {/* User */}
        <div className="flex items-center gap-3 px-3 py-2.5">
          <div
            className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
            style={{ background: "#fff000", color: "#040404" }}
          >
            {userName.charAt(0).toUpperCase()}
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 min-w-0"
              >
                <div className="text-xs font-semibold truncate" style={{ color: userNameColor }}>
                  {userName}
                </div>
                <div className="text-xs truncate" style={{ color: userEmailColor }}>
                  {userEmail}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Logout */}
        <button
          onClick={async () => { await supabase.auth.signOut(); navigate("/"); }}
          className="flex items-center gap-3 w-full rounded-lg px-3 py-2.5 transition-all duration-150 cursor-pointer"
          style={{ background: "none", border: "none" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = hoverBg)}
          onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" style={{ color: userEmailColor }} />
          <AnimatePresence>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-sm"
                style={{ color: userEmailColor, fontFamily: "'Inter', sans-serif" }}
              >
                Sair
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* Toggle button */}
      <button
        onClick={onToggle}
        className="absolute right-2 top-[68px] w-5 h-5 rounded flex items-center justify-center cursor-pointer z-10 transition-colors"
        style={{ background: toggleBg, border: `1px solid ${toggleBorder}` }}
        title={collapsed ? "Expandir menu" : "Recolher menu"}
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3" style={{ color: toggleIcon }} />
        ) : (
          <ChevronLeft className="w-3 h-3" style={{ color: toggleIcon }} />
        )}
      </button>
    </motion.aside>
  );
}
