import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Search, Send, Phone, MoreVertical, Loader2, MessageSquare } from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
interface ChatRoom {
  id: string;
  tenant_id: string;
  client_id: string | null;
  title: string | null;
  last_message: string | null;
  last_message_at: string | null;
  is_active: boolean;
  created_at: string;
  clients: { name: string; phone: string } | null;
}

interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string | null;
  sender_type: string;
  content: string;
  message_type: string;
  is_read: boolean;
  created_at: string;
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Chat() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ── Fetch chat rooms ────────────────────────────────────────────────────
  const { data: rooms = [], isLoading: roomsLoading } = useQuery({
    queryKey: ["chat_rooms", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_rooms")
        .select("*, clients(name, phone)")
        .order("last_message_at", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as ChatRoom[];
    },
    enabled: !!user?.id,
  });

  // Auto-select first room
  useEffect(() => {
    if (!activeRoomId && rooms.length > 0) {
      setActiveRoomId(rooms[0].id);
    }
  }, [rooms, activeRoomId]);

  // ── Fetch messages for selected room ────────────────────────────────────
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ["chat_messages", activeRoomId],
    queryFn: async () => {
      if (!activeRoomId) return [];
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("room_id", activeRoomId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as ChatMessage[];
    },
    enabled: !!activeRoomId,
  });

  // ── Realtime subscription for new messages ──────────────────────────────
  useEffect(() => {
    if (!activeRoomId) return;
    const channel = supabase
      .channel(`chat-messages-${activeRoomId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=eq.${activeRoomId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["chat_messages", activeRoomId] });
          queryClient.invalidateQueries({ queryKey: ["chat_rooms"] });
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeRoomId, queryClient]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Send message mutation ───────────────────────────────────────────────
  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!activeRoomId || !user?.id) throw new Error("Missing room or user");
      const { error: msgError } = await supabase.from("chat_messages").insert({
        room_id: activeRoomId,
        sender_id: user.id,
        sender_type: "admin",
        content,
        message_type: "text",
      });
      if (msgError) throw msgError;
      const { error: roomError } = await supabase
        .from("chat_rooms")
        .update({ last_message: content, last_message_at: new Date().toISOString() })
        .eq("id", activeRoomId);
      if (roomError) throw roomError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat_messages", activeRoomId] });
      queryClient.invalidateQueries({ queryKey: ["chat_rooms"] });
    },
    onError: () => toast.error("Erro ao enviar mensagem"),
  });

  const handleSend = () => {
    if (!newMessage.trim()) return;
    sendMutation.mutate(newMessage.trim());
    setNewMessage("");
  };

  // ── Derived data ────────────────────────────────────────────────────────
  const filteredRooms = rooms.filter(r =>
    (r.clients?.name ?? r.title ?? "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const currentRoom = rooms.find(r => r.id === activeRoomId);
  const clientName = currentRoom?.clients?.name ?? currentRoom?.title ?? "Conversa";
  const clientPhone = currentRoom?.clients?.phone ?? "";

  const formatTime = (iso: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
    if (diffDays === 0) return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (diffDays === 1) return "Ontem";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}
      className="flex h-[calc(100vh-73px)]" style={{ overflow: "hidden" }}>

      {/* Conversations Sidebar */}
      <div className="flex flex-col" style={{
        width: 320, flexShrink: 0,
        background: c.isDark ? "rgba(255,255,255,0.015)" : "#fafafa",
        borderRight: `1px solid ${c.dividerColor}`,
      }}>
        {/* Search */}
        <div className="px-4 py-3" style={{ borderBottom: `1px solid ${c.dividerColor}` }}>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
            <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar conversa..."
              style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: "100%" }}
              className="placeholder:text-gray-500" />
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto">
          {roomsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <MessageSquare className="w-8 h-8" style={{ color: c.textDim }} />
              <p className="text-xs" style={{ color: c.textMuted }}>Nenhuma conversa encontrada</p>
            </div>
          ) : (
            filteredRooms.map((room, i) => {
              const name = room.clients?.name ?? room.title ?? "Sem nome";
              return (
                <motion.div key={room.id}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  onClick={() => setActiveRoomId(room.id)}
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer"
                  style={{
                    background: activeRoomId === room.id ? c.accentDim : "transparent",
                    borderLeft: activeRoomId === room.id ? `3px solid ${c.accent}` : "3px solid transparent",
                    borderBottom: `1px solid ${c.dividerColor}`,
                  }}>
                  <div className="relative flex-shrink-0">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold"
                      style={{ background: c.avatarBg, color: c.accent }}>{name[0]}</div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold truncate" style={{ color: c.textPrimary }}>{name}</span>
                      <span className="text-xs flex-shrink-0 ml-2" style={{ color: c.textMuted }}>
                        {formatTime(room.last_message_at)}
                      </span>
                    </div>
                    <p className="text-xs truncate mt-0.5" style={{ color: c.textMuted }}>
                      {room.last_message ?? "Sem mensagens"}
                    </p>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {!currentRoom ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 mx-auto mb-3" style={{ color: c.textDim }} />
              <p className="text-sm" style={{ color: c.textMuted }}>Selecione uma conversa</p>
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold"
                    style={{ background: c.avatarBg, color: c.accent }}>{clientName[0]}</div>
                </div>
                <div>
                  <p className="text-sm font-semibold" style={{ color: c.textPrimary }}>{clientName}</p>
                  {clientPhone && (
                    <p className="text-xs" style={{ color: c.textMuted }}>{clientPhone}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {clientPhone && (
                  <button
                    onClick={() => window.open(`https://wa.me/55${clientPhone.replace(/\D/g, "")}`, "_blank")}
                    className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ background: "rgba(37,211,102,0.12)", border: "1px solid rgba(37,211,102,0.25)" }}>
                    <Phone className="w-4 h-4" style={{ color: "#25d366" }} />
                  </button>
                )}
                <button className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                  <MoreVertical className="w-4 h-4" style={{ color: c.textMuted }} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3" style={{ background: c.isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)" }}>
              {messagesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <MessageSquare className="w-8 h-8" style={{ color: c.textDim }} />
                  <p className="text-xs" style={{ color: c.textMuted }}>Nenhuma mensagem ainda</p>
                </div>
              ) : (
                messages.map((msg, i) => {
                  const isSent = msg.sender_type === "admin";
                  const time = new Date(msg.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
                  return (
                    <motion.div key={msg.id}
                      initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: i * 0.03, duration: 0.25 }}
                      className={`flex ${isSent ? "justify-end" : "justify-start"}`}>
                      <div style={{
                        maxWidth: "70%",
                        padding: "10px 14px",
                        borderRadius: isSent ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                        background: isSent ? c.accent : (c.isDark ? "rgba(255,255,255,0.06)" : "#fff"),
                        color: isSent ? "#040404" : c.textPrimary,
                        border: isSent ? "none" : `1px solid ${c.cardBorder}`,
                        boxShadow: isSent ? "0 2px 8px rgba(255,240,0,0.15)" : c.cardShadow,
                      }}>
                        <p className="text-sm" style={{ fontFamily: "'Inter',sans-serif", lineHeight: 1.5 }}>{msg.content}</p>
                        <p className="text-xs mt-1 text-right" style={{ color: isSent ? "rgba(4,4,4,0.5)" : c.textMuted }}>{time}</p>
                      </div>
                    </motion.div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="px-5 py-3" style={{ borderTop: `1px solid ${c.dividerColor}` }}>
              <div className="flex items-center gap-3">
                <input
                  value={newMessage}
                  onChange={e => setNewMessage(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSend()}
                  placeholder="Digite sua mensagem..."
                  style={{
                    flex: 1, background: c.inputBg, border: `1px solid ${c.inputBorder}`,
                    borderRadius: 12, color: c.textPrimary, fontSize: 13,
                    fontFamily: "'Inter',sans-serif", padding: "10px 14px", outline: "none",
                  }}
                  className="placeholder:text-gray-500"
                />
                <motion.button onClick={handleSend} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  disabled={sendMutation.isPending}
                  className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
                  style={{ background: c.accent, border: "none", flexShrink: 0, opacity: sendMutation.isPending ? 0.6 : 1 }}>
                  {sendMutation.isPending
                    ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: "#040404" }} />
                    : <Send className="w-4 h-4" style={{ color: "#040404" }} />
                  }
                </motion.button>
              </div>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
