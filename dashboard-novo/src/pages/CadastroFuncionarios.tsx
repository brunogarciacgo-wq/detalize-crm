import { useState, useEffect } from "react";
import { Users, Plus, QrCode, Pencil, ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { StaggerContainer, FadeInItem, AccentCard } from "@/components/ui/animated";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";

// ── Types ───────────────────────────────────────────────────────────────────
interface Employee {
  id: string;
  name: string;
  email: string;
  active: boolean;
  entry_time: string;
  exit_time: string;
  lunch_start: string;
  lunch_end: string;
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function CadastroFuncionarios() {
  const { user, loading: authLoading } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  // Add employee dialog
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [creating, setCreating] = useState(false);

  // Schedule edit dialog
  const [editTarget, setEditTarget] = useState<Employee | null>(null);
  const [editEntry, setEditEntry] = useState("08:00");
  const [editLunchStart, setEditLunchStart] = useState("12:00");
  const [editLunchEnd, setEditLunchEnd] = useState("13:00");
  const [editExit, setEditExit] = useState("18:00");
  const [editActive, setEditActive] = useState(true);

  // QR Code dialog
  const [qrTarget, setQrTarget] = useState<Employee | null>(null);

  // ── Admin check ──
  useEffect(() => {
    if (!user) return;
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  // ── Fetch employees ──
  useEffect(() => {
    if (!isAdmin) return;
    fetchEmployees();
  }, [isAdmin]);

  async function fetchEmployees() {
    setLoading(true);
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["employee", "admin"]);

    if (!roles || roles.length === 0) {
      setEmployees([]);
      setLoading(false);
      return;
    }

    const userIds = roles.map((r) => r.user_id);

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name, email")
      .in("id", userIds);

    const { data: schedules } = await supabase
      .from("employee_schedules")
      .select("employee_id, entry_time, exit_time, lunch_start, lunch_end, active")
      .in("employee_id", userIds);

    const scheduleMap = new Map(
      (schedules ?? []).map((s) => [s.employee_id, s])
    );

    const list: Employee[] = (profiles ?? []).map((p) => {
      const sched = scheduleMap.get(p.id);
      return {
        id: p.id,
        name: p.name ?? p.email ?? "Sem nome",
        email: p.email ?? "",
        active: sched?.active ?? true,
        entry_time: sched?.entry_time ?? "08:00",
        exit_time: sched?.exit_time ?? "18:00",
        lunch_start: sched?.lunch_start ?? "12:00",
        lunch_end: sched?.lunch_end ?? "13:00",
      };
    });

    setEmployees(list);
    setLoading(false);
  }

  // ── Create employee ──
  async function handleCreate() {
    if (!newName || !newEmail || !newPassword) {
      toast.error("Preencha todos os campos");
      return;
    }
    setCreating(true);
    try {
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: newEmail,
        password: newPassword,
      });
      if (signUpErr) throw signUpErr;
      const newUserId = signUpData.user?.id;
      if (!newUserId) throw new Error("Falha ao criar usuario");

      await supabase.from("profiles").upsert({ id: newUserId, name: newName, email: newEmail });
      await supabase.from("user_roles").insert({ user_id: newUserId, role: "employee" });
      await supabase.from("employee_schedules").insert({
        employee_id: newUserId,
        entry_time: "08:00",
        exit_time: "18:00",
        lunch_start: "12:00",
        lunch_end: "13:00",
        active: true,
      });

      toast.success("Funcionario criado com sucesso");
      setShowAdd(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      fetchEmployees();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao criar funcionario");
    } finally {
      setCreating(false);
    }
  }

  // ── Open schedule editor ──
  function openScheduleEdit(emp: Employee) {
    setEditTarget(emp);
    setEditEntry(emp.entry_time);
    setEditLunchStart(emp.lunch_start);
    setEditLunchEnd(emp.lunch_end);
    setEditExit(emp.exit_time);
    setEditActive(emp.active);
  }

  async function handleSaveSchedule() {
    if (!editTarget) return;
    await supabase
      .from("employee_schedules")
      .upsert({
        employee_id: editTarget.id,
        entry_time: editEntry,
        exit_time: editExit,
        lunch_start: editLunchStart,
        lunch_end: editLunchEnd,
        active: editActive,
      });
    toast.success("Horario atualizado");
    setEditTarget(null);
    fetchEmployees();
  }

  // ── Toggle active ──
  async function toggleActive(emp: Employee) {
    await supabase
      .from("employee_schedules")
      .upsert({
        employee_id: emp.id,
        active: !emp.active,
        entry_time: emp.entry_time,
        exit_time: emp.exit_time,
        lunch_start: emp.lunch_start,
        lunch_end: emp.lunch_end,
      });
    fetchEmployees();
  }

  // ── Loading / auth states ──
  if (authLoading || isAdmin === null) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-[#fff000]/30 border-t-[#fff000] rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-white/50">
        <ShieldAlert className="w-16 h-16 text-red-400/60" />
        <h2 className="text-xl font-bold text-white/70">Acesso Restrito</h2>
        <p className="text-sm">Voce nao tem permissao para acessar esta pagina.</p>
      </div>
    );
  }

  return (
    <StaggerContainer className="px-6 py-6 space-y-6">
      {/* Header */}
      <FadeInItem>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#fff000]/10 border border-[#fff000]/20">
              <Users className="w-5 h-5 text-[#fff000]" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white tracking-tight">
                Cadastro de Funcionarios
              </h1>
              <p className="text-xs text-white/40">
                Gerencie sua equipe e horarios
              </p>
            </div>
          </div>
          <Button
            onClick={() => setShowAdd(true)}
            className="bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90"
          >
            <Plus className="w-4 h-4 mr-2" />
            Novo Funcionario
          </Button>
        </div>
      </FadeInItem>

      {/* Employee table */}
      <FadeInItem>
        <AccentCard className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-white/[0.06] hover:bg-transparent">
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Nome
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Horario
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  Status
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider">
                  QR Code
                </TableHead>
                <TableHead className="text-white/40 text-xs uppercase tracking-wider text-right">
                  Acoes
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-white/30">
                    Carregando...
                  </TableCell>
                </TableRow>
              ) : employees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-white/30">
                    <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    Nenhum funcionario cadastrado
                  </TableCell>
                </TableRow>
              ) : (
                employees.map((emp) => (
                  <TableRow
                    key={emp.id}
                    className="border-white/[0.04] hover:bg-white/[0.02]"
                  >
                    <TableCell>
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {emp.name}
                        </div>
                        <div className="text-xs text-white/30">{emp.email}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-white/60 font-mono">
                        {emp.entry_time} - {emp.exit_time}
                      </span>
                      <span className="text-xs text-white/30 ml-2">
                        (almoco {emp.lunch_start}-{emp.lunch_end})
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={emp.active ? "default" : "secondary"}
                        className={
                          emp.active
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : "bg-white/5 text-white/40 border-white/10"
                        }
                      >
                        {emp.active ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setQrTarget(emp)}
                        className="text-white/40 hover:text-[#fff000]"
                      >
                        <QrCode className="w-4 h-4" />
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openScheduleEdit(emp)}
                          className="text-white/40 hover:text-[#fff000]"
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Switch
                          checked={emp.active}
                          onCheckedChange={() => toggleActive(emp)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </AccentCard>
      </FadeInItem>

      {/* ── Add Employee Dialog ── */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="bg-[#0a0a0a] border-white/[0.08] text-white">
          <DialogHeader>
            <DialogTitle className="text-white">Novo Funcionario</DialogTitle>
            <DialogDescription className="text-white/40">
              Preencha os dados para criar um novo funcionario.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1 block">
                Nome
              </label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome completo"
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1 block">
                Email
              </label>
              <Input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="email@exemplo.com"
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1 block">
                Senha
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Senha inicial"
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowAdd(false)} className="text-white/50">
              Cancelar
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating}
              className="bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90"
            >
              {creating ? "Criando..." : "Criar Funcionario"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Schedule Edit Dialog ── */}
      <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
        <DialogContent className="bg-[#0a0a0a] border-white/[0.08] text-white">
          <DialogHeader>
            <DialogTitle className="text-white">
              Editar Horario — {editTarget?.name}
            </DialogTitle>
            <DialogDescription className="text-white/40">
              Ajuste o horario de trabalho do funcionario.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1 block">
                Entrada
              </label>
              <Input
                type="time"
                value={editEntry}
                onChange={(e) => setEditEntry(e.target.value)}
                className="bg-white/[0.04] border-white/[0.08] text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1 block">
                Saida
              </label>
              <Input
                type="time"
                value={editExit}
                onChange={(e) => setEditExit(e.target.value)}
                className="bg-white/[0.04] border-white/[0.08] text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1 block">
                Inicio Almoco
              </label>
              <Input
                type="time"
                value={editLunchStart}
                onChange={(e) => setEditLunchStart(e.target.value)}
                className="bg-white/[0.04] border-white/[0.08] text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-1 block">
                Fim Almoco
              </label>
              <Input
                type="time"
                value={editLunchEnd}
                onChange={(e) => setEditLunchEnd(e.target.value)}
                className="bg-white/[0.04] border-white/[0.08] text-white"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 py-2">
            <Switch checked={editActive} onCheckedChange={setEditActive} />
            <span className="text-sm text-white/60">
              {editActive ? "Funcionario ativo" : "Funcionario inativo"}
            </span>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditTarget(null)} className="text-white/50">
              Cancelar
            </Button>
            <Button
              onClick={handleSaveSchedule}
              className="bg-[#fff000] text-[#040404] font-bold hover:bg-[#fff000]/90"
            >
              Salvar Horario
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── QR Code Dialog ── */}
      <Dialog open={!!qrTarget} onOpenChange={() => setQrTarget(null)}>
        <DialogContent className="bg-[#0a0a0a] border-white/[0.08] text-white max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-white">QR Code — {qrTarget?.name}</DialogTitle>
            <DialogDescription className="text-white/40">
              Use este codigo para identificacao no ponto.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="w-40 h-40 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
              <QrCode className="w-16 h-16 text-[#fff000]/40" />
            </div>
            <p className="text-xs text-white/40 font-mono break-all text-center">
              QR Code: {qrTarget?.id}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </StaggerContainer>
  );
}
