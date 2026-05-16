import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  FlatList,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withTiming,
  FadeInDown,
  FadeIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  BellSlash,
  ArrowLeft,
  CalendarCheck,
  CheckCircle,
  Trophy,
  ChatCircle,
  Megaphone,
  Clock,
} from 'phosphor-react-native';
import { ScrollBackground } from '../components/ScrollBackground';
import { supabase } from '../lib/supabase';
import { Haptics } from '../lib/haptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ───────────────────────────────────────────────────────────────────

type Notification = {
  id: string;
  created_at: string;
  type: string;
  title: string;
  message: string;
  status: string;
  recipient: string;
};

// ─── Icon Mapping ────────────────────────────────────────────────────────────

function getNotificationIcon(type: string) {
  switch (type?.toLowerCase()) {
    case 'appointment':
    case 'agendamento':
    case 'booking':
      return { Icon: CalendarCheck, color: '#3b82f6' };
    case 'service':
    case 'servico':
    case 'completed':
      return { Icon: CheckCircle, color: '#10b981' };
    case 'loyalty':
    case 'pontos':
    case 'points':
      return { Icon: Trophy, color: '#ffd700' };
    case 'message':
    case 'mensagem':
    case 'chat':
      return { Icon: ChatCircle, color: '#f97316' };
    case 'promotion':
    case 'promo':
      return { Icon: Megaphone, color: '#ec4899' };
    default:
      return { Icon: Bell, color: '#a1a1aa' };
  }
}

// ─── Relative Time ───────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 1) return 'Agora';
  if (diffMin < 60) return `${diffMin}min atras`;
  if (diffHour < 24) return `${diffHour}h atras`;
  if (diffDay === 1) return 'Ontem';
  if (diffDay < 7) return `${diffDay} dias atras`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)} sem atras`;
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

// ─── Skeleton Pulse ──────────────────────────────────────────────────────────

function SkeletonPulse({ width, height, borderRadius = 8, style }: {
  width: number | string; height: number; borderRadius?: number; style?: any;
}) {
  const opacity = useSharedValue(0.3);
  useEffect(() => {
    opacity.value = withTiming(0.7, { duration: 800 }, () => {
      opacity.value = withTiming(0.3, { duration: 800 });
    });
  }, []);
  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[{ width: width as any, height, borderRadius, backgroundColor: 'rgba(255,255,255,0.06)' }, animStyle, style]}
    />
  );
}

// ─── Notification Card ───────────────────────────────────────────────────────

function NotificationCard({
  item,
  index,
  onPress,
}: {
  item: Notification;
  index: number;
  onPress: (id: string) => void;
}) {
  const { Icon, color } = getNotificationIcon(item.type);
  const isUnread = item.status !== 'delivered' && item.status !== 'read';

  return (
    <Animated.View entering={FadeInDown.delay(100 + index * 50).duration(350)}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onPress(item.id)}
        style={styles.notifCardOuter}
      >
        <LinearGradient
          colors={isUnread ? ['#0d0d04', '#080808'] : ['#0c0c0c', '#080808']}
          style={[
            styles.notifCard,
            isUnread && styles.notifCardUnread,
          ]}
        >
          {/* Unread indicator dot */}
          {isUnread && <View style={styles.unreadDot} />}

          {/* Icon */}
          <View style={[styles.notifIconCircle, { backgroundColor: color + '12' }]}>
            <Icon size={20} weight="fill" color={color} />
          </View>

          {/* Content */}
          <View style={styles.notifContent}>
            <View style={styles.notifTitleRow}>
              <Text
                style={[styles.notifTitle, isUnread && styles.notifTitleUnread]}
                numberOfLines={1}
              >
                {item.title || 'Notificacao'}
              </Text>
              <View style={styles.notifTimeRow}>
                <Clock size={10} color="#52525b" />
                <Text style={styles.notifTime}>{formatRelativeTime(item.created_at)}</Text>
              </View>
            </View>
            <Text style={styles.notifMessage} numberOfLines={2}>
              {item.message}
            </Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ════════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ════════════════════════════════════════════════════════════════════════════════

export default function NotificacoesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [userIdentifier, setUserIdentifier] = useState<string | null>(null);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  useEffect(() => {
    fetchNotifications();
  }, []);

  // ─── Data Fetching ─────────────────────────────────────────────────────────

  const fetchNotifications = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.replace('/login' as any); return; }

    // Get user phone/email for recipient matching
    const { data: clientData } = await supabase
      .from('clients')
      .select('phone')
      .eq('user_id', session.user.id)
      .maybeSingle();

    const phone = clientData?.phone || session.user.phone || '';
    const email = session.user.email || '';
    setUserIdentifier(phone || email);

    // Query notifications for this user
    // Try phone first, then email
    let query = supabase
      .from('notification_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (phone) {
      // Clean phone for matching
      const cleanPhone = phone.replace(/\D/g, '');
      query = query.or(`recipient.eq.${phone},recipient.eq.${cleanPhone},recipient.eq.${email}`);
    } else if (email) {
      query = query.eq('recipient', email);
    }

    const { data, error } = await query;

    if (!error && data) {
      setNotifications(data);
      const unread = data.filter((n: Notification) => n.status !== 'delivered' && n.status !== 'read').length;
      setUnreadCount(unread);
    }

    setLoading(false);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  }, []);

  // ─── Mark as Read ──────────────────────────────────────────────────────────

  const handleNotificationPress = async (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Update status in Supabase
    await supabase
      .from('notification_logs')
      .update({ status: 'delivered' })
      .eq('id', id)
      .neq('status', 'delivered');

    // Update local state
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, status: 'delivered' } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  // ─── Mark All as Read ──────────────────────────────────────────────────────

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const unreadIds = notifications
      .filter((n) => n.status !== 'delivered' && n.status !== 'read')
      .map((n) => n.id);

    if (unreadIds.length > 0) {
      await supabase
        .from('notification_logs')
        .update({ status: 'delivered' })
        .in('id', unreadIds);
    }

    setNotifications((prev) =>
      prev.map((n) => ({ ...n, status: 'delivered' }))
    );
    setUnreadCount(0);
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  const renderNotification = ({ item, index }: { item: Notification; index: number }) => (
    <NotificationCard item={item} index={index} onPress={handleNotificationPress} />
  );

  const renderEmpty = () => (
    <Animated.View entering={FadeIn.delay(300).duration(500)} style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <BellSlash size={36} weight="duotone" color="#52525b" />
      </View>
      <Text style={styles.emptyTitle}>Nenhuma notificacao ainda</Text>
      <Text style={styles.emptySubtitle}>
        Suas notificacoes de agendamentos, servicos e pontos aparecerao aqui
      </Text>
    </Animated.View>
  );

  const renderSkeleton = () => (
    <View style={{ gap: 12, paddingHorizontal: 24 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={styles.skeletonCard}>
          <SkeletonPulse width={44} height={44} borderRadius={12} />
          <View style={{ flex: 1, gap: 8 }}>
            <SkeletonPulse width="70%" height={16} borderRadius={6} />
            <SkeletonPulse width="90%" height={12} borderRadius={6} />
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollBackground scrollY={scrollY} particleCount={15} />

      {/* ─── Header ───────────────────────────────────────────────── */}
      <Animated.View
        entering={FadeInDown.duration(400)}
        style={[styles.header, { paddingTop: insets.top + 14 }]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.back(); }}
          activeOpacity={0.7}
        >
          <ArrowLeft size={20} weight="bold" color="#f4f4f5" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Notificacoes</Text>
          {unreadCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>

        {unreadCount > 0 ? (
          <TouchableOpacity
            style={styles.markAllButton}
            onPress={handleMarkAllRead}
            activeOpacity={0.7}
          >
            <CheckCircle size={18} weight="fill" color="#fff000" />
          </TouchableOpacity>
        ) : (
          <View style={styles.headerIconCircle}>
            <Bell size={20} weight="fill" color="#fff000" />
          </View>
        )}
      </Animated.View>

      {/* ─── Notification List ─────────────────────────────────────── */}
      {loading ? (
        renderSkeleton()
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderNotification}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 40 + insets.bottom },
            notifications.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          onScroll={(e) => { scrollY.value = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#fff000"
              colors={['#fff000']}
            />
          }
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      )}
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════════
// STYLES
// ════════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040404',
  },

  // ─── Header ──────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    letterSpacing: -0.3,
  },
  headerBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  headerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  headerIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markAllButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ─── List ────────────────────────────────────────────────────────────────
  listContent: {
    paddingHorizontal: 24,
    paddingTop: 4,
  },
  listContentEmpty: {
    flex: 1,
    justifyContent: 'center',
  },

  // ─── Notification Card ───────────────────────────────────────────────────
  notifCardOuter: {
    // Wrapper for press
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
    position: 'relative',
  },
  notifCardUnread: {
    borderColor: 'rgba(255,240,0,0.12)',
  },
  unreadDot: {
    position: 'absolute',
    top: 16,
    left: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 4,
  },
  notifIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifContent: {
    flex: 1,
    gap: 4,
  },
  notifTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#a1a1aa',
    flex: 1,
  },
  notifTitleUnread: {
    color: '#f4f4f5',
    fontWeight: '700',
  },
  notifTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  notifTime: {
    fontSize: 10,
    color: '#52525b',
  },
  notifMessage: {
    fontSize: 13,
    color: '#71717a',
    lineHeight: 18,
  },

  // ─── Empty State ─────────────────────────────────────────────────────────
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
    gap: 12,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#52525b',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#3f3f46',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 260,
  },

  // ─── Skeleton ────────────────────────────────────────────────────────────
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
  },
});
