import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  useAnimatedScrollHandler,
} from 'react-native-reanimated';
import {
  CaretLeft,
  PaperPlaneRight,
  ChatCircleDots,
  Clock,
  WhatsappLogo,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { ScrollBackground } from '../../components/ScrollBackground';
import { GridBackground } from '../../components/GridBackground';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ──────────────────────────────────────────────────────────────────

type ChatMessage = {
  id: string;
  room_id: string;
  sender_id: string;
  sender_type: 'client' | 'admin' | 'profissional';
  content: string;
  created_at: string;
};

type ChatRoom = {
  id: string;
  client_id: string;
  client_name: string;
  last_message?: string;
  last_message_at?: string;
  appointment_time?: string;
};

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ─── SkeletonPulse ──────────────────────────────────────────────────────────

function SkeletonPulse({ width, height, borderRadius = 8, style }: any) {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 800, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.3, { duration: 800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: 'rgba(255,255,255,0.08)',
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

// ─── Loading Skeleton ───────────────────────────────────────────────────────

function ChatListSkeleton() {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
          <SkeletonPulse width={48} height={48} borderRadius={24} />
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonPulse width={120 + i * 20} height={14} borderRadius={7} />
            <SkeletonPulse width={180} height={12} borderRadius={6} />
          </View>
          <SkeletonPulse width={50} height={22} borderRadius={11} />
        </View>
      ))}
    </View>
  );
}

// ─── Message Bubble ─────────────────────────────────────────────────────────

function MessageBubble({ message, isOwn }: { message: ChatMessage; isOwn: boolean }) {
  const date = new Date(message.created_at);
  const timeStr = `${date.getHours().toString().padStart(2, '0')}:${date
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;

  return (
    <View
      style={[
        styles.messageBubbleWrapper,
        isOwn ? styles.messageBubbleRight : styles.messageBubbleLeft,
      ]}
    >
      <View
        style={[
          styles.messageBubble,
          isOwn ? styles.messageBubbleOwn : styles.messageBubbleOther,
        ]}
      >
        <Text
          style={[
            styles.messageText,
            isOwn ? styles.messageTextOwn : styles.messageTextOther,
          ]}
        >
          {message.content}
        </Text>
        <Text
          style={[
            styles.messageTime,
            isOwn ? styles.messageTimeOwn : styles.messageTimeOther,
          ]}
        >
          {timeStr}
        </Text>
      </View>
    </View>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function DetailerChatScreen() {
  const flatListRef = useRef<FlatList>(null);
  const scrollY = useSharedValue(0);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Fetch today's clients and their chat rooms
  useEffect(() => {
    initDetailerChat();
  }, []);

  // Realtime subscription for selected room
  useEffect(() => {
    if (!selectedRoom) return;

    const channel = supabase
      .channel(`detailer-chat-${selectedRoom.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${selectedRoom.id}`,
        },
        (payload: any) => {
          const newMsg = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedRoom]);

  async function initDetailerChat() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);

      const today = getTodayISO();

      // Get today's appointments with client info
      const { data: appointments } = await supabase
        .from('appointments')
        .select(`
          id,
          appointment_time,
          client_id,
          clients ( id, name )
        `)
        .eq('appointment_date', today)
        .order('appointment_time', { ascending: true });

      if (!appointments || appointments.length === 0) {
        setLoading(false);
        return;
      }

      // Build unique client list
      const clientMap = new Map<string, { name: string; time: string }>();
      for (const appt of appointments as any[]) {
        if (appt.clients?.id && !clientMap.has(appt.clients.id)) {
          clientMap.set(appt.clients.id, {
            name: appt.clients.name || 'Cliente',
            time: appt.appointment_time,
          });
        }
      }

      // Get or create chat rooms for each client
      const chatRooms: ChatRoom[] = [];
      for (const [clientId, info] of clientMap) {
        let { data: room } = await supabase
          .from('chat_rooms')
          .select('id, last_message, last_message_at')
          .eq('client_id', clientId)
          .limit(1)
          .maybeSingle();

        if (!room) {
          // Get tenant
          const { data: tenant } = await supabase
            .from('tenants')
            .select('id')
            .limit(1)
            .maybeSingle();

          if (tenant) {
            const { data: newRoom } = await supabase
              .from('chat_rooms')
              .insert({ tenant_id: tenant.id, client_id: clientId })
              .select('id, last_message, last_message_at')
              .single();

            if (newRoom) {
              // Add professional as participant
              await supabase.from('chat_participants').insert({
                room_id: newRoom.id,
                user_id: user.id,
                user_type: 'profissional',
              });
              room = newRoom;
            }
          }
        }

        if (room) {
          chatRooms.push({
            id: room.id,
            client_id: clientId,
            client_name: info.name,
            last_message: room.last_message || undefined,
            last_message_at: room.last_message_at || undefined,
            appointment_time: info.time,
          });
        }
      }

      setRooms(chatRooms);
    } catch (e) {
      console.log('Detailer chat init error:', e);
    } finally {
      setLoading(false);
    }
  }

  // Open a chat room
  const openRoom = async (room: ChatRoom) => {
    setSelectedRoom(room);
    setMessages([]);

    try {
      const { data: msgs } = await supabase
        .from('chat_messages')
        .select('id, room_id, sender_id, sender_type, content, created_at')
        .eq('room_id', room.id)
        .order('created_at', { ascending: true });

      if (msgs) {
        setMessages(msgs);
      }
    } catch (e) {
      console.log('Load messages error:', e);
    }
  };

  // Send message
  const handleSend = useCallback(async () => {
    if (!messageText.trim() || !selectedRoom || !userId || sending) return;

    const text = messageText.trim();
    setMessageText('');
    setSending(true);

    try {
      const { data: newMsg, error } = await supabase
        .from('chat_messages')
        .insert({
          room_id: selectedRoom.id,
          sender_id: userId,
          sender_type: 'profissional',
          content: text,
        })
        .select('id, room_id, sender_id, sender_type, content, created_at')
        .single();

      if (error) {
        console.log('Send error:', error.message);
        setMessageText(text);
        return;
      }

      // Update chat room last message
      await supabase
        .from('chat_rooms')
        .update({
          last_message: text,
          last_message_at: new Date().toISOString(),
        })
        .eq('id', selectedRoom.id);

      if (newMsg) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
      }
    } catch (e) {
      console.log('Send error:', e);
      setMessageText(text);
    } finally {
      setSending(false);
    }
  }, [messageText, selectedRoom, userId, sending]);

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => (
      <MessageBubble message={item} isOwn={item.sender_type === 'profissional'} />
    ),
    []
  );

  const keyExtractor = useCallback((item: ChatMessage) => item.id, []);

  const openWhatsApp = (room: ChatRoom) => {
    // Open wa.me with client name hint
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(`Ola ${room.client_name}!`)}`);
  };

  // ─── Room List View ─────────────────────────────────────────────────────────

  if (!selectedRoom) {
    return (
      <View style={styles.root}>
        {/* Background Layers */}
        <ScrollBackground scrollY={scrollY} particleCount={15} totalHeight={1200} />

        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {/* Header */}
          <Animated.View entering={FadeInDown.duration(400)}>
            <LinearGradient
              colors={['rgba(255,240,0,0.04)', 'rgba(4,4,4,0)']}
              style={styles.header}
            >
              <ChatCircleDots size={20} weight="bold" color="#fff000" />
              <Text style={styles.headerTitle}>Chat com Clientes</Text>
            </LinearGradient>
          </Animated.View>

          {loading ? (
            <ChatListSkeleton />
          ) : rooms.length === 0 ? (
            <View style={styles.emptyCenter}>
              <Animated.View
                entering={FadeInUp.delay(100).duration(500)}
                style={styles.emptyContent}
              >
                <LinearGradient
                  colors={['#0c0c0c', '#080808']}
                  style={styles.emptyCardGradient}
                >
                  <View style={styles.emptyIconCircle}>
                    <ChatCircleDots size={36} weight="light" color="#fff000" />
                  </View>
                  <Text style={styles.emptyTitle}>Nenhum chat disponivel</Text>
                  <Text style={styles.emptySubtitle}>
                    Os chats aparecerao quando houver clientes agendados para hoje.
                  </Text>
                </LinearGradient>
              </Animated.View>
            </View>
          ) : (
            <FlatList
              data={rooms}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.roomsList}
              showsVerticalScrollIndicator={false}
              renderItem={({ item, index }) => (
                <Animated.View entering={FadeInDown.delay(100 + index * 60).duration(400)}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => openRoom(item)}
                  >
                    <LinearGradient
                      colors={['#0c0c0c', '#080808']}
                      style={styles.roomCard}
                    >
                      {/* Avatar with initial letter */}
                      <View style={styles.roomAvatarContainer}>
                        <View style={styles.roomAvatar}>
                          <Text style={styles.roomAvatarText}>
                            {(item.client_name || 'C')[0].toUpperCase()}
                          </Text>
                        </View>
                        {/* Online dot (decorative) */}
                        <View style={styles.onlineDot} />
                      </View>

                      <View style={styles.roomInfo}>
                        <View style={styles.roomTopRow}>
                          <Text style={styles.roomName}>{item.client_name}</Text>
                          {item.appointment_time && (
                            <View style={styles.roomTimeBadge}>
                              <Clock size={10} weight="bold" color="#fff000" />
                              <Text style={styles.roomTimeText}>{item.appointment_time}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.roomLastMessage} numberOfLines={1}>
                          {item.last_message || 'Nenhuma mensagem ainda'}
                        </Text>
                      </View>

                      {/* WhatsApp button */}
                      <TouchableOpacity
                        style={styles.whatsappMini}
                        activeOpacity={0.7}
                        onPress={(e) => {
                          e.stopPropagation();
                          openWhatsApp(item);
                        }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <WhatsappLogo size={18} weight="fill" color="#25D366" />
                      </TouchableOpacity>
                    </LinearGradient>
                  </TouchableOpacity>
                </Animated.View>
              )}
            />
          )}
        </SafeAreaView>
      </View>
    );
  }

  // ─── Chat View ──────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>
      {/* Background Layers */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <GridBackground />
      </View>

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Chat Header */}
        <Animated.View entering={FadeInDown.duration(400)}>
          <LinearGradient
            colors={['rgba(255,240,0,0.03)', 'rgba(4,4,4,0)']}
            style={styles.chatHeader}
          >
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setSelectedRoom(null)}
              activeOpacity={0.7}
            >
              <CaretLeft size={20} weight="bold" color="#f4f4f5" />
            </TouchableOpacity>
            <View style={styles.chatHeaderInfo}>
              {/* Avatar in header */}
              <View style={styles.chatHeaderAvatarRow}>
                <View style={styles.chatHeaderAvatar}>
                  <Text style={styles.chatHeaderAvatarText}>
                    {(selectedRoom.client_name || 'C')[0].toUpperCase()}
                  </Text>
                </View>
                <View style={styles.chatHeaderOnline} />
              </View>
              <Text style={styles.chatHeaderName}>{selectedRoom.client_name}</Text>
              <Text style={styles.chatHeaderSub}>
                {selectedRoom.appointment_time ? `Agendado ${selectedRoom.appointment_time}` : 'Chat'}
              </Text>
            </View>
            {/* WhatsApp in header */}
            <TouchableOpacity
              style={styles.headerWhatsapp}
              activeOpacity={0.7}
              onPress={() => openWhatsApp(selectedRoom)}
            >
              <WhatsappLogo size={20} weight="fill" color="#25D366" />
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>

        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyCenter}>
              <Animated.View
                entering={FadeInUp.delay(100).duration(500)}
                style={styles.emptyContent}
              >
                <LinearGradient
                  colors={['#0c0c0c', '#080808']}
                  style={styles.emptyCardGradient}
                >
                  <View style={styles.emptyIconCircle}>
                    <ChatCircleDots size={36} weight="light" color="#fff000" />
                  </View>
                  <Text style={styles.emptyTitle}>Inicie a conversa</Text>
                  <Text style={styles.emptySubtitle}>
                    Envie uma mensagem para {selectedRoom.client_name}.
                  </Text>
                </LinearGradient>
              </Animated.View>
            </View>
          ) : (
            <FlatList
              ref={flatListRef}
              data={messages}
              renderItem={renderMessage}
              keyExtractor={keyExtractor}
              contentContainerStyle={styles.messagesList}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() =>
                flatListRef.current?.scrollToEnd({ animated: true })
              }
              onLayout={() =>
                flatListRef.current?.scrollToEnd({ animated: false })
              }
            />
          )}

          {/* Input Area */}
          <SafeAreaView edges={['bottom']} style={styles.inputSafeArea}>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.textInput}
                placeholder="Digite sua mensagem..."
                placeholderTextColor="#52525b"
                value={messageText}
                onChangeText={setMessageText}
                multiline
                maxLength={1000}
                returnKeyType="default"
              />
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  !messageText.trim() && styles.sendButtonDisabled,
                ]}
                onPress={handleSend}
                disabled={!messageText.trim() || sending}
                activeOpacity={0.7}
              >
                {sending ? (
                  <SkeletonPulse width={18} height={18} borderRadius={9} />
                ) : (
                  <PaperPlaneRight
                    size={18}
                    weight="fill"
                    color={messageText.trim() ? '#040404' : '#52525b'}
                  />
                )}
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#040404',
  },
  safeArea: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f4f4f5',
  },

  // Chat Header
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatHeaderInfo: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  chatHeaderAvatarRow: {
    position: 'relative',
    marginBottom: 4,
  },
  chatHeaderAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatHeaderAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#040404',
  },
  chatHeaderOnline: {
    position: 'absolute',
    bottom: 0,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#040404',
  },
  chatHeaderName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  chatHeaderSub: {
    fontSize: 12,
    color: '#71717a',
  },
  headerWhatsapp: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(37,211,102,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(37,211,102,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Room List
  roomsList: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  roomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 10,
  },
  roomAvatarContainer: {
    position: 'relative',
  },
  roomAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#040404',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#0c0c0c',
  },
  roomInfo: {
    flex: 1,
    gap: 4,
  },
  roomTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roomName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f4f4f5',
  },
  roomTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,240,0,0.08)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  roomTimeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff000',
  },
  roomLastMessage: {
    fontSize: 13,
    color: '#71717a',
  },
  whatsappMini: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(37,211,102,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(37,211,102,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty
  emptyCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  emptyContent: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  emptyCardGradient: {
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#a1a1aa',
    textAlign: 'center',
    lineHeight: 20,
  },

  // Messages
  messagesList: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  messageBubbleWrapper: {
    marginBottom: 8,
    maxWidth: '80%',
  },
  messageBubbleRight: {
    alignSelf: 'flex-end',
  },
  messageBubbleLeft: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  messageBubbleOwn: {
    backgroundColor: '#fff000',
    borderBottomRightRadius: 4,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  messageBubbleOther: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  messageTextOwn: {
    color: '#040404',
  },
  messageTextOther: {
    color: '#f4f4f5',
  },
  messageTime: {
    fontSize: 10,
    marginTop: 4,
    textAlign: 'right',
  },
  messageTimeOwn: {
    color: 'rgba(4,4,4,0.5)',
  },
  messageTimeOther: {
    color: '#52525b',
  },

  // Input
  inputSafeArea: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#f4f4f5',
    maxHeight: 100,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  sendButtonDisabled: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    shadowOpacity: 0,
    elevation: 0,
  },
});
