import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  Car,
  Lock,
  ShieldX,
  Wrench,
  DollarSign,
  Award,
  Calendar,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AccentCard, AnimatedCounter } from "@/components/ui/animated";

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } },
};

export default function VehiclePublic() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // Auth state
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Fetch vehicle with client join
  const { data: vehicle, isLoading: vehicleLoading } = useQuery({
    queryKey: ["vehicle-public", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicles")
        .select("*, clients(name, phone)")
        .eq("id", id!)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!session,
  });

  // Authorization: compare user phone with vehicle client phone
  const userPhone = session?.user?.email?.replace("@reset.client", "") ?? "";
  const clientPhone = (vehicle as any)?.clients?.phone ?? "";
  const isAuthorized = !!vehicle && userPhone === clientPhone;

  // Fetch services for this vehicle
  const { data: services } = useQuery({
    queryKey: ["vehicle-services", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("*, service_photos(*)")
        .eq("vehicle_id", id!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!id && isAuthorized,
  });

  // Fetch loyalty points
  const { data: loyaltyPoints } = useQuery({
    queryKey: ["vehicle-loyalty", vehicle?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("loyalty_points")
        .select("points")
        .eq("client_id", vehicle!.client_id);
      if (error) throw error;
      return (data ?? []).reduce((sum: number, r: any) => sum + (r.points ?? 0), 0);
    },
    enabled: !!vehicle?.client_id && isAuthorized,
  });

  // Signed URLs for photos
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!services) return;
    const photos = services.flatMap((s: any) => (s.service_photos ?? []).map((p: any) => p.photo_path));
    if (photos.length === 0) return;

    const load = async () => {
      const urls: Record<string, string> = {};
      for (const path of photos) {
        if (!path) continue;
        const { data } = await supabase.storage.from("service-photos").createSignedUrl(path, 3600);
        if (data?.signedUrl) urls[path] = data.signedUrl;
      }
      setPhotoUrls(urls);
    };
    load();
  }, [services]);

  // Loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#040404] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#fff000]/60" />
      </div>
    );
  }

  // Not logged in
  if (!session) {
    return (
      <div className="min-h-screen bg-[#040404] flex items-center justify-center p-6">
        <AccentCard className="max-w-sm w-full p-8 text-center">
          <div
            className="mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ background: "rgba(255,240,0,0.1)" }}
          >
            <Lock className="h-7 w-7 text-[#fff000]" />
          </div>
          <h2 className="text-lg font-bold text-white mb-2" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Acesso Restrito
          </h2>
          <p className="text-sm text-white/50 mb-6">
            Faca login no portal para visualizar o historico do veiculo.
          </p>
          <Button
            onClick={() => navigate("/portal/login")}
            className="w-full bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90"
          >
            Fazer Login no Portal
          </Button>
        </AccentCard>
      </div>
    );
  }

  // Vehicle loading
  if (vehicleLoading) {
    return (
      <div className="min-h-screen bg-[#040404] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#fff000]/60" />
      </div>
    );
  }

  // Not authorized
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-[#040404] flex items-center justify-center p-6">
        <AccentCard className="max-w-sm w-full p-8 text-center">
          <div
            className="mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ background: "rgba(248,113,113,0.1)" }}
          >
            <ShieldX className="h-7 w-7 text-red-400" />
          </div>
          <h2 className="text-lg font-bold text-white mb-2" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Acesso Negado
          </h2>
          <p className="text-sm text-white/50 mb-6">
            Voce nao tem permissao para visualizar este veiculo.
          </p>
          <Button
            variant="outline"
            onClick={() => navigate(-1)}
            className="border-white/10 text-white/70 hover:bg-white/5"
          >
            Voltar
          </Button>
        </AccentCard>
      </div>
    );
  }

  const totalServices = services?.length ?? 0;
  const totalInvested = (services ?? []).reduce((sum: number, s: any) => sum + (s.price ?? 0), 0);
  const points = loyaltyPoints ?? 0;

  return (
    <div className="min-h-screen bg-[#040404] relative overflow-hidden">
      {/* Yellow blur effects */}
      <div
        className="absolute top-[-100px] left-[-60px] w-[350px] h-[350px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(255,240,0,0.05) 0%, transparent 70%)" }}
      />

      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className="max-w-2xl mx-auto px-6 py-8 space-y-6 relative z-10"
      >
        {/* Vehicle header */}
        <motion.div variants={fadeUp}>
          <AccentCard className="p-6">
            <div className="flex items-start gap-4">
              <div
                className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ background: "rgba(255,240,0,0.1)" }}
              >
                <Car className="h-6 w-6 text-[#fff000]" />
              </div>
              <div className="flex-1 min-w-0">
                <h1
                  className="text-xl font-bold text-white mb-1"
                  style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                  {vehicle.brand} {vehicle.model}
                </h1>
                <div className="flex flex-wrap gap-2 mb-2">
                  {vehicle.plate && (
                    <Badge variant="outline" className="border-white/10 text-white/50 text-xs">
                      {vehicle.plate}
                    </Badge>
                  )}
                  {vehicle.color && (
                    <Badge variant="outline" className="border-white/10 text-white/50 text-xs">
                      {vehicle.color}
                    </Badge>
                  )}
                  {vehicle.year && (
                    <Badge variant="outline" className="border-white/10 text-white/50 text-xs">
                      {vehicle.year}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-white/40">
                  Proprietario: {(vehicle as any).clients?.name ?? "---"}
                </p>
              </div>
            </div>
          </AccentCard>
        </motion.div>

        {/* Stats row */}
        <motion.div variants={fadeUp} className="grid grid-cols-3 gap-3">
          {[
            { icon: Wrench, label: "Total Servicos", value: totalServices, prefix: "", suffix: "" },
            { icon: DollarSign, label: "Total Investido", value: totalInvested, prefix: "R$ ", suffix: "", decimals: 2 },
            { icon: Award, label: "Pontos Fidelidade", value: points, prefix: "", suffix: " pts" },
          ].map((stat) => (
            <AccentCard key={stat.label} className="p-4 text-center">
              <stat.icon className="h-5 w-5 text-[#fff000]/60 mx-auto mb-2" />
              <AnimatedCounter
                value={stat.value}
                prefix={stat.prefix}
                suffix={stat.suffix}
                decimals={(stat as any).decimals ?? 0}
                className="text-lg font-bold text-white block"
              />
              <span className="text-[10px] text-white/40 uppercase tracking-wider mt-1 block">
                {stat.label}
              </span>
            </AccentCard>
          ))}
        </motion.div>

        {/* Service history */}
        <motion.div variants={fadeUp}>
          <AccentCard className="p-6">
            <h2
              className="text-base font-bold text-white mb-4"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              Historico de Servicos
            </h2>

            {totalServices === 0 ? (
              <p className="text-sm text-white/40 text-center py-8">
                Nenhum servico registrado para este veiculo.
              </p>
            ) : (
              <div className="space-y-4">
                {(services ?? []).map((svc: any) => (
                  <div
                    key={svc.id}
                    className="rounded-xl p-4"
                    style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Badge
                        className="text-xs font-medium"
                        style={{ background: "rgba(255,240,0,0.12)", color: "#fff000", border: "none" }}
                      >
                        {svc.service_type ?? "Servico"}
                      </Badge>
                      <div className="flex items-center gap-2 text-xs text-white/40">
                        <Calendar className="h-3.5 w-3.5" />
                        {svc.created_at
                          ? new Date(svc.created_at).toLocaleDateString("pt-BR")
                          : "---"}
                      </div>
                    </div>

                    {svc.price != null && (
                      <p className="text-sm font-bold text-white mb-1">
                        R$ {Number(svc.price).toFixed(2)}
                      </p>
                    )}

                    {svc.notes && (
                      <p className="text-xs text-white/40 mb-3">{svc.notes}</p>
                    )}

                    {/* Photo grid */}
                    {svc.service_photos && svc.service_photos.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 mt-3">
                        {svc.service_photos.map((photo: any) => {
                          const url = photoUrls[photo.photo_path];
                          return url ? (
                            <div
                              key={photo.id}
                              className="aspect-square rounded-lg overflow-hidden bg-white/[0.03]"
                            >
                              <img
                                src={url}
                                alt="Foto do servico"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div
                              key={photo.id}
                              className="aspect-square rounded-lg bg-white/[0.03] flex items-center justify-center"
                            >
                              <ImageIcon className="h-5 w-5 text-white/20" />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </AccentCard>
        </motion.div>
      </motion.div>
    </div>
  );
}
