import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

type UserRole = "super_admin" | "admin" | "profissional" | "funcionario" | "funcionario_ponto" | "cliente_final" | null;

export const useUserRole = () => {
  const { user, loading: authLoading } = useAuth();
  const [role, setRole] = useState<UserRole>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserRole = async () => {
      if (!user) {
        setRole(null);
        setLoading(false);
        return;
      }

      try {
        // Verificar super_admin primeiro
        const { data: superAdmin } = await supabase
          .from("super_admins")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (superAdmin) {
          setRole("super_admin");
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id);

        if (error) throw error;

        if (!data || data.length === 0) {
          setRole(null);
          setLoading(false);
          return;
        }

        // Priority: admin > profissional > funcionario > cliente_final
        const rolePriority: Record<string, number> = {
          admin: 1,
          profissional: 2,
          funcionario: 3,
          funcionario_ponto: 4,
          cliente_final: 5
        };

        const highestRole = data.reduce((highest, current) => {
          const currentPriority = rolePriority[current.role as string] || 999;
          const highestPriority = rolePriority[highest.role as string] || 999;
          return currentPriority < highestPriority ? current : highest;
        });

        setRole(highestRole.role as UserRole);
      } catch (error) {
        console.error("Error fetching user role:", error);
        setRole(null);
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchUserRole();
    }
  }, [user, authLoading]);

  const isSuperAdmin = role === "super_admin";
  const isProfessional = role === "admin" || role === "profissional" || role === "funcionario" || role === "super_admin";
  const isClient = role === "cliente_final";
  const isPontoEmployee = role === "funcionario_ponto";

  return { role, loading: loading || authLoading, isProfessional, isClient, isPontoEmployee, isSuperAdmin };
};
