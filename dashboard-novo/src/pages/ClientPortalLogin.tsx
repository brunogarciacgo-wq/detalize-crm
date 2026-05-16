import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { HelpCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

const RESET_PORTAL_SLUG = "reset";

type EstablishmentDebugPayload = {
  host?: string;
  slug?: string | null;
  defaultSlug?: string | null;
  establishment?: unknown;
  establishment_id?: string | null;
  business_id?: string | null;
  tenant_id?: string | null;
  empresa_id?: string | null;
  currentEstablishment?: unknown;
  error?: unknown;
};

const logEstablishmentDebug = (step: string, payload: EstablishmentDebugPayload) => {
  console.groupCollapsed(`[Portal Reset][Cadastro] ${step}`);
  console.table({
    host: payload.host ?? window.location.hostname,
    slug: payload.slug ?? null,
    defaultSlug: payload.defaultSlug ?? null,
    establishment: payload.establishment ?? null,
    establishment_id: payload.establishment_id ?? null,
    business_id: payload.business_id ?? null,
    tenant_id: payload.tenant_id ?? null,
    empresa_id: payload.empresa_id ?? null,
    currentEstablishment: payload.currentEstablishment ?? null,
    error: payload.error instanceof Error ? payload.error.message : payload.error ?? null,
  });
  console.groupEnd();
};

export default function ClientPortalLogin() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState("login");
  const [loading, setLoading] = useState(false);
  const [tokenLoading, setTokenLoading] = useState(false);

  // Login fields
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Signup fields
  const [signupName, setSignupName] = useState("");
  const [signupPhone, setSignupPhone] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupCpf, setSignupCpf] = useState("");
  const [signupBirth, setSignupBirth] = useState("");
  const [signupPlate, setSignupPlate] = useState("");
  const [signupVModel, setSignupVModel] = useState("");
  const [signupVColor, setSignupVColor] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupPassword2, setSignupPassword2] = useState("");

  // Tenant slug — from ?slug= URL param, fallback to first available
  const [slug, setSlug] = useState<string>(searchParams.get("slug") || "");
  useEffect(() => {
    if (slug) return;
    // Public RPC — works without auth (RLS bloqueia SELECT direto em company_settings)
    const host = window.location.hostname;
    supabase.rpc("get_default_portal_slug" as any, { p_host: host } as any).then(({ data, error }) => {
      const resolvedSlug = typeof data === "string" && data.trim().length > 0 ? data.trim() : RESET_PORTAL_SLUG;
      logEstablishmentDebug("resolução inicial do estabelecimento", {
        host,
        slug: resolvedSlug,
        defaultSlug: resolvedSlug,
        establishment: resolvedSlug,
        currentEstablishment: resolvedSlug,
        error,
      });

      if (!error && resolvedSlug) {
        setSlug(resolvedSlug);
      } else {
        // Fallback final: usa "reset" (estabelecimento principal)
        setSlug(RESET_PORTAL_SLUG);
      }
    });
  }, [slug]);

  const resolvePortalSlugForSignup = async () => {
    const host = window.location.hostname;
    const currentSlug = (slug || searchParams.get("slug") || "").trim().toLowerCase();

    if (currentSlug) {
      logEstablishmentDebug("slug já disponível antes do cadastro", {
        host,
        slug: currentSlug,
        establishment: currentSlug,
        currentEstablishment: currentSlug,
      });
      return currentSlug;
    }

    const { data, error } = await supabase.rpc("get_default_portal_slug" as any, { p_host: host } as any);
    const resolvedSlug = typeof data === "string" && data.trim().length > 0 ? data.trim().toLowerCase() : RESET_PORTAL_SLUG;

    logEstablishmentDebug("fallback obrigatório para estabelecimento padrão", {
      host,
      slug: currentSlug || null,
      defaultSlug: resolvedSlug,
      establishment: resolvedSlug,
      currentEstablishment: resolvedSlug,
      error,
    });

    setSlug(resolvedSlug);
    return resolvedSlug;
  };

  // Token login
  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) return;

    const handleTokenLogin = async () => {
      setTokenLoading(true);
      try {
        const { data, error } = await supabase.rpc("get_client_from_token", { token_value: token });
        if (error || !data) {
          toast.error("Token invalido ou expirado.");
          return;
        }
        // Auto-login with token data
        const phone = (data as any).phone ?? "";
        const email = `${phone}@reset.client`;
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password: token,
        });
        if (signInError) {
          toast.error("Erro ao autenticar com token. Faca login manualmente.");
          return;
        }
        toast.success("Login realizado com sucesso!");
        navigate("/portal");
      } catch {
        toast.error("Erro ao processar token.");
      } finally {
        setTokenLoading(false);
      }
    };

    handleTokenLogin();
  }, [searchParams, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginPhone || !loginPassword) {
      toast.error("Preencha telefone e senha.");
      return;
    }
    setLoading(true);
    try {
      const email = `${normalizePhone(loginPhone)}@reset.client`;
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: loginPassword,
      });
      if (error) {
        toast.error("Telefone ou senha incorretos.");
        return;
      }
      toast.success("Bem-vindo de volta!");
      navigate("/portal");
    } catch {
      toast.error("Erro ao fazer login.");
    } finally {
      setLoading(false);
    }
  };

  const validateCpf = (cpf: string) => {
    const c = cpf.replace(/\D/g, "");
    if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
    let s = 0;
    for (let i = 0; i < 9; i++) s += parseInt(c[i]) * (10 - i);
    let d = 11 - (s % 11); if (d >= 10) d = 0;
    if (d !== parseInt(c[9])) return false;
    s = 0;
    for (let i = 0; i < 10; i++) s += parseInt(c[i]) * (11 - i);
    d = 11 - (s % 11); if (d >= 10) d = 0;
    return d === parseInt(c[10]);
  };

  const normalizePhone = (raw: string) => {
    let p = (raw || "").replace(/\D/g, "");
    // Strip Brazilian country code if present (55 + 10/11 digits)
    if ((p.length === 12 || p.length === 13) && p.startsWith("55")) p = p.slice(2);
    return p;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = normalizePhone(signupPhone);
    const cpf = signupCpf.replace(/\D/g, "");
    const emailLower = signupEmail.trim().toLowerCase();

    if (!signupName.trim() || !phone || !emailLower || !cpf || !signupBirth ||
        !signupPlate.trim() || !signupVModel.trim() || !signupVColor.trim() ||
        !signupPassword || !signupPassword2) {
      toast.error("Preencha todos os campos."); return;
    }
    if (phone.length < 10 || phone.length > 11) {
      toast.error("WhatsApp inválido (DDD + número)."); return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
      toast.error("E-mail inválido."); return;
    }
    if (!validateCpf(cpf)) { toast.error("CPF inválido."); return; }
    if (signupPassword.length < 6) { toast.error("Senha deve ter no mínimo 6 caracteres."); return; }
    if (signupPassword !== signupPassword2) { toast.error("As senhas não coincidem."); return; }

    setLoading(true);
    try {
      const signupSlug = await resolvePortalSlugForSignup();
      if (!signupSlug) {
        logEstablishmentDebug("falha crítica: estabelecimento padrão vazio", {
          host: window.location.hostname,
          slug,
          defaultSlug: null,
          establishment: null,
          establishment_id: null,
          currentEstablishment: null,
        });
        toast.error("Não foi possível identificar a unidade Reset. Tente novamente em instantes.");
        return;
      }

      const authEmail = `${phone}@reset.client`;

      // 1. Try to create auth user. If already exists, try to sign in with the
      //    provided password — this handles the "pré-cadastro completo" flow
      //    where the user is re-submitting after partial completion.
      let alreadyHadAuth = false;
      const { error: signUpError } = await supabase.auth.signUp({
        email: authEmail,
        password: signupPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/portal`,
          data: { name: signupName, phone, role: "client", user_type: "cliente_final" },
        },
      });
      if (signUpError) {
        const msg = (signUpError.message || "").toLowerCase();
        if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
          alreadyHadAuth = true;
          // Try to use this password (could be the same person re-finishing signup)
          const { error: siErr } = await supabase.auth.signInWithPassword({
            email: authEmail, password: signupPassword,
          });
          if (siErr) {
            // Real existing account with different password
            toast.error("Este WhatsApp já possui uma conta. Entre com sua senha ou recupere o acesso.");
            setLoginPhone(phone);
            setTab("login");
            return;
          }
        } else {
          toast.error("Erro ao criar conta: " + signUpError.message);
          return;
        }
      }

      // 2. Ensure session
      let { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: authEmail, password: signupPassword,
        });
        if (signInErr) {
          toast.success("Conta criada! Confirme seu e-mail e faça login.");
          return;
        }
      }

      // 3. Complete profile + grant R$20 cashback (RPC handles dedup by phone/cpf/email
      //    and only grants the bonus when welcome_bonus_granted = false)
      const { data: result, error: rpcErr } = await supabase.rpc("complete_portal_signup", {
        p_slug: signupSlug,
        p_name: signupName.trim(),
        p_phone: phone,
        p_email: emailLower,
        p_cpf: cpf,
        p_birth_date: signupBirth,
        p_vehicle_brand: signupVModel.trim().split(" ")[0] || "-",
        p_vehicle_model: signupVModel.trim(),
        p_vehicle_plate: signupPlate.trim().toUpperCase(),
        p_vehicle_color: signupVColor.trim(),
      });

      if (rpcErr) {
        logEstablishmentDebug("erro retornado pelo cadastro no backend", {
          host: window.location.hostname,
          slug: signupSlug,
          defaultSlug: signupSlug,
          establishment: signupSlug,
          currentEstablishment: signupSlug,
          error: rpcErr,
        });
        toast.error(rpcErr.message || "Erro ao concluir cadastro.");
        return;
      }

      const r = result as { bonus_granted_now?: boolean; cashback_balance?: number; establishment_id?: string; owner_id?: string; establishment_slug?: string };
      logEstablishmentDebug("cadastro concluído com estabelecimento vinculado", {
        host: window.location.hostname,
        slug: signupSlug,
        defaultSlug: signupSlug,
        establishment: r?.establishment_slug || signupSlug,
        establishment_id: r?.establishment_id || r?.owner_id || null,
        business_id: r?.owner_id || null,
        tenant_id: r?.owner_id || null,
        empresa_id: r?.owner_id || null,
        currentEstablishment: result,
      });
      const wasExisting = (result as any)?.was_existing === true;
      if (r?.bonus_granted_now) {
        toast.success(`🎉 Você ganhou R$20 de cashback no seu ${wasExisting ? "cadastro ativado" : "primeiro cadastro"}!`);
      } else if (wasExisting || alreadyHadAuth) {
        toast.success("Encontramos seu pré-cadastro na Reset. Conta ativada com sucesso!");
      } else {
        toast.success("Conta criada com sucesso!");
      }
      navigate("/portal");
    } catch (err: any) {
      toast.error(err?.message || "Erro ao criar conta.");
    } finally {
      setLoading(false);
    }
  };

  if (tokenLoading) {
    return (
      <div className="min-h-screen bg-[#040404] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#fff000] mx-auto mb-3" />
          <p className="text-sm text-white/50">Autenticando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-6" style={{ background: "#040404" }}>
      {/* Yellow blur effects */}
      <div
        className="absolute top-[-150px] right-[-100px] w-[500px] h-[500px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(255,240,0,0.06) 0%, transparent 70%)" }}
      />
      <div
        className="absolute bottom-[-120px] left-[-80px] w-[400px] h-[400px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(255,240,0,0.04) 0%, transparent 70%)" }}
      />

      {/* Grid pattern overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      {/* Help button */}
      <Button
        variant="ghost"
        size="sm"
        className="absolute top-6 right-6 z-50 text-white/40 hover:text-white hover:bg-white/[0.06] gap-1.5"
        onClick={() => navigate("/portal/ajuda")}
      >
        <HelpCircle className="h-4 w-4" />
        <span className="text-xs">Ajuda</span>
      </Button>

      {/* Login card */}
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm relative z-10"
      >
        <Card
          className="border-white/[0.06] overflow-hidden"
          style={{
            background: "rgba(255,255,255,0.02)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
          }}
        >
          <div className="p-6 pb-0 flex flex-col items-center">
            {/* Logo */}
            <motion.img
              src="/logo-reset.jpg"
              alt="Reset"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="h-16 w-16 rounded-2xl object-cover mb-4"
              style={{ boxShadow: "0 0 30px rgba(255,240,0,0.25)" }}
            />
            <h1
              className="text-xl font-bold text-white mb-1"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              Portal Reset
            </h1>
            <p className="text-xs text-white/40 mb-6 text-center">
              Acesse seu historico, agende servicos e acompanhe sua fidelidade.
            </p>
          </div>

          <div className="px-6 pb-6">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="w-full bg-white/[0.04] border border-white/[0.06] mb-5">
                <TabsTrigger
                  value="login"
                  className="flex-1 text-xs font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[0_0_16px_rgba(255,240,0,0.3)]"
                >
                  Entrar
                </TabsTrigger>
                <TabsTrigger
                  value="signup"
                  className="flex-1 text-xs font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[0_0_16px_rgba(255,240,0,0.3)]"
                >
                  Criar Conta
                </TabsTrigger>
              </TabsList>

              {/* Login tab */}
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-3">
                  <Input
                    type="tel"
                    placeholder="Telefone"
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11"
                  />
                  <Input
                    type="password"
                    placeholder="Senha"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11"
                  />
                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90 h-11"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Entrar"
                    )}
                  </Button>
                </form>
              </TabsContent>

              {/* Signup tab */}
              <TabsContent value="signup">
                <div className="mb-3 rounded-lg border border-[#fff000]/30 bg-[#fff000]/[0.06] px-3 py-2 text-center">
                  <p className="text-[11px] font-semibold text-[#fff000]">
                    🎁 Ganhe R$20 de cashback ao se cadastrar
                  </p>
                </div>
                <form onSubmit={handleSignup} className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
                  <Input type="text" placeholder="Nome completo" value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  <Input type="tel" placeholder="WhatsApp (DDD + número)" value={signupPhone}
                    onChange={(e) => setSignupPhone(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  <Input type="email" placeholder="E-mail" value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  <Input type="text" inputMode="numeric" placeholder="CPF" value={signupCpf}
                    onChange={(e) => setSignupCpf(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wide text-white/40 pl-1">Data de nascimento</label>
                    <Input type="date" value={signupBirth}
                      onChange={(e) => setSignupBirth(e.target.value)}
                      className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input type="text" placeholder="Placa" value={signupPlate}
                      onChange={(e) => setSignupPlate(e.target.value.toUpperCase())}
                      className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11 uppercase" />
                    <Input type="text" placeholder="Cor" value={signupVColor}
                      onChange={(e) => setSignupVColor(e.target.value)}
                      className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  </div>
                  <Input type="text" placeholder="Modelo do veículo" value={signupVModel}
                    onChange={(e) => setSignupVModel(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  <Input type="password" placeholder="Criar senha (mín. 6)" value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  <Input type="password" placeholder="Confirmar senha" value={signupPassword2}
                    onChange={(e) => setSignupPassword2(e.target.value)}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 h-11" />
                  <Button type="submit" disabled={loading}
                    className="w-full bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90 h-11 mt-2">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar Conta e ganhar R$20"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            {/* Footer */}
            <p className="text-center text-[10px] text-white/25 mt-5">
              Voce tambem pode acessar via QR Code no estabelecimento.
            </p>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
