import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

export interface Tenant {
  id: string;
  owner_id: string;
  business_name: string;
  slug: string;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  timezone: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface TenantConfig {
  id: string;
  tenant_id: string;
  brand_name: string;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string | null;
  font_family: string | null;
  app_name: string;
  welcome_message: string | null;
  footer_text: string | null;
  features: Record<string, boolean>;
  whatsapp_api_token: string | null;
  whatsapp_phone_number_id: string | null;
  whatsapp_business_account_id: string | null;
  fcm_server_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface TenantSubscription {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: string;
  billing_cycle: string;
  current_period_start: string;
  current_period_end: string;
  trial_end: string | null;
  plan?: {
    name: string;
    slug: string;
    max_clients: number | null;
    max_employees: number | null;
    max_monthly_appointments: number | null;
    features: string[];
  };
}

export const useTenant = () => {
  const { user } = useAuth();

  // Buscar tenant do usuario atual
  const { data: tenant, isLoading: tenantLoading } = useQuery({
    queryKey: ["tenant", user?.id],
    queryFn: async () => {
      if (!user) return null;

      // Primeiro tenta como owner
      const { data: ownedTenant } = await supabase
        .from("tenants")
        .select("*")
        .eq("owner_id", user.id)
        .eq("status", "active")
        .maybeSingle();

      if (ownedTenant) return ownedTenant as Tenant;

      // Se nao e owner, busca como membro
      const { data: membership } = await supabase
        .from("tenant_members")
        .select("tenant_id")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (membership) {
        const { data: memberTenant } = await supabase
          .from("tenants")
          .select("*")
          .eq("id", membership.tenant_id)
          .eq("status", "active")
          .maybeSingle();

        return memberTenant as Tenant | null;
      }

      return null;
    },
    enabled: !!user,
    staleTime: 10 * 60 * 1000, // 10 minutos
  });

  // Buscar configuracao do tenant
  const { data: config, isLoading: configLoading } = useQuery({
    queryKey: ["tenant-config", tenant?.id],
    queryFn: async () => {
      if (!tenant) return null;

      const { data, error } = await supabase
        .from("tenant_config")
        .select("*")
        .eq("tenant_id", tenant.id)
        .maybeSingle();

      if (error) throw error;
      return data as TenantConfig | null;
    },
    enabled: !!tenant,
    staleTime: 10 * 60 * 1000,
  });

  // Buscar assinatura ativa
  const { data: subscription, isLoading: subscriptionLoading } = useQuery({
    queryKey: ["tenant-subscription", tenant?.id],
    queryFn: async () => {
      if (!tenant) return null;

      const { data, error } = await supabase
        .from("subscriptions")
        .select("*, plans(*)")
        .eq("tenant_id", tenant.id)
        .in("status", ["trialing", "active", "past_due"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data as TenantSubscription | null;
    },
    enabled: !!tenant,
    staleTime: 10 * 60 * 1000,
  });

  const isOwner = !!user && !!tenant && tenant.owner_id === user.id;
  const isMember = !!tenant && !isOwner;
  const hasTenant = !!tenant;

  return {
    tenant,
    config,
    subscription,
    isOwner,
    isMember,
    hasTenant,
    loading: tenantLoading || configLoading || subscriptionLoading,
  };
};
