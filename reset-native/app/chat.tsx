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
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import {
  CaretLeft,
  PaperPlaneRight,
  WhatsappLogo,
  ChatCircleDots,
} from 'phosphor-react-native';
import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const WHATSAPP_NUMBER = '5517999999999';

// ─── Types ───────────────────────────────────────────────────────────────────

type ChatMessage = {
  id: string;
  room_id: string;
  sender_id: string;
  sender_type: 'client' | 'admin' | 'profissional';
  content: string;
  created_at: string;
};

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

// ─── Main Component ──────────────────────────────────────────────────────────

export default function ChatScreen() {
  const router = useRouter();
  const flatListRef = useRef<FlatList>(null);

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);

  useEffect(() => {
    initChat();
  }, []);

  useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel('chat-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload: any) => {
          const newMsg = payload.new as ChatMessage;
          setMessages((prev) => {
            // Avoid duplicates (our own sends arrive via both insert + realtime)
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  async function initChat() {
    try {
      const stored = await AsyncStorage.getItem('@reset_client_id');
      if (!stored) {
        setLoading(false);
        return;
      }
      setClientId(stored);

      // Find or create chat room
      let { data: room, error: roomError } = await supabase
        .from('chat_rooms')
        .select('id')
        .eq('client_id', stored)
        .limit(1)
        .maybeSingle();

      if (roomError) {
        console.log('Error fetching chat room:', roomError.message);
      }

      if (!room) {
        // Get tenant
        const { data: tenant } = await supabase
          .from('tenants')
          .select('id')
          .limit(1)
          .maybeSingle();

        const tenantId = tenant?.id;
        if (!tenantId) {
          console.log('No tenant found');
          setLoading(false);
          return;
        }

        // Create room
        const { data: newRoom, error: createError } = await supabase
          .from('chat_rooms')
          .insert({
            tenant_id: tenantId,
            client_id: stored,
          })
          .select('id')
          .single();

        if (createError) {
          console.log('Error creating chat room:', createError.message);
          setLoading(false);
          return;
        }

        room = newRoom;

        // Add client as participant
        await supabase.from('chat_participants').insert({
          room_id: room.id,
          user_id: stored,
          user_type: 'client',
        });
      }

      setRoomId(room.id);

      // Fetch existing messages
      const { data: msgs } = await supabase
        .from('chat_messages')
        .select('id, room_id, sender_id, sender_type, content, created_at')
        .eq('room_id', room.id)
        .order('created_at', { ascending: true });

      if (msgs) {
        setMessages(msgs);
      }
    } catch (e) {
      console.log('Chat init error:', e);
    } finally {
      setLoading(false);
    }
  }

  const handleSend = useCallback(async () => {
    if (!messageText.trim() || !roomId || !clientId || sending) return;

    const text = messageText.trim();
    setMessageText('');
    setSending(true);

    try {
      const { data: newMsg, error } = await supabase
        .from('chat_messages')
        .insert({
          room_id: roomId,
          sender_id: clientId,
          sender_type: 'client',
          content: text,
        })
        .select('id, room_id, sender_id, sender_type, content, created_at')
        .single();

      if (error) {
        console.log('Send error:', error.message);
        setMessageText(text); // Restore on failure
        return;
      }

      // Update chat room last message
      await supabase
        .from('chat_rooms')
        .update({
          last_message: text,
          last_message_at: new Date().toISOString(),
        })
        .eq('id', roomId);

      // Add locally if not already added by realtime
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
  }, [messageText, roomId, clientId, sending]);

  function openWhatsApp() {
    Linking.openURL(`https://wa.me/${WHATSAPP_NUMBER}`);
  }

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => (
      <MessageBubble message={item} isOwn={item.sender_type === 'client'} />
    ),
    []
  );

  const keyExtractor = useCallback((item: ChatMessage) => item.id, []);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <CaretLeft size={20} weight="bold" color="#f4f4f5" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chat</Text>
          <TouchableOpacity
            style={styles.whatsappButton}
            onPress={openWhatsApp}
            activeOpacity={0.7}
          >
            <WhatsappLogo size={22} weight="fill" color="#25d366" />
          </TouchableOpacity>
        </Animated.View>

        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
          {loading ? (
            <View style={styles.loadingCenter}>
              <ActivityIndicator size="large" color="#fff000" />
            </View>
          ) : messages.length === 0 ? (
            /* Empty State */
            <View style={styles.emptyCenter}>
              <Animated.View
                entering={FadeInUp.delay(100).duration(500)}
                style={styles.emptyContent}
              >
                <View style={styles.emptyIconCircle}>
                  <ChatCircleDots size={32} weight="light" color="#fff000" />
                </View>
                <Text style={styles.emptyTitle}>Inicie uma conversa</Text>
                <Text style={styles.emptySubtitle}>
                  Envie uma mensagem para a Reset Estetica. Responderemos o mais
                  rapido possivel.
                </Text>
              </Animated.View>
            </View>
          ) : (
            /* Message List */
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
                  <ActivityIndicator size={16} color="#040404" />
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

// ─── Styles ──────────────────────────────────────────────────────────────────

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
    paddingHorizontal: 20,
    paddingVertical: 16,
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
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  whatsappButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(37,211,102,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Loading
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty State
  emptyCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyContent: {
    alignItems: 'center',
    gap: 12,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#a1a1aa',
    textAlign: 'center',
    lineHeight: 20,
  },

  // Messages List
  messagesList: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },

  // Message Bubble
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
  },
  messageBubbleOther: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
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

  // Input Area
  inputSafeArea: {
    backgroundColor: '#0c0c0c',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    color: '#f4f4f5',
    lineHeight: 20,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  sendButtonDisabled: {
    backgroundColor: '#1a1a1a',
    shadowOpacity: 0,
    elevation: 0,
  },
});
