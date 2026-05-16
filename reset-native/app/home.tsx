import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Dimensions,
  ActivityIndicator,
} from 'react-native';

const resetLogo = require('../assets/reset-logo.png');
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withRepeat,
  withTiming,
  withSequence,
  FadeInDown,
  FadeInLeft,
  SlideInDown,
} from 'react-native-reanimated';
import {
  CalendarPlus,
  Car,
  ClockCounterClockwise,
  Trophy,
  Plus,
  CalendarBlank,
  SignOut,
  WarningCircle,
  Phone,
  ChatCircle,
  ArrowsClockwise,
  Bell,
  Crown,
  ArrowRight,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BackgroundParticles } from '../components/BackgroundParticles';
import { GridBackground } from '../components/GridBackground';
import { ScrollBackground } from '../components/ScrollBackground';
import { supabase } from '../lib/supabase';
import { usePressAnim } from '../hooks/usePressAnim';
import { Haptics } from '../lib/haptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ───────────────────────────────────────────────────────────────────

type NextAppointment = {
  appointment_time: string;
  appointment_date: string;
  service_type: string;
  vehicle_type: string;
  estimated_value?: string;
  vehicles?: { model: string; color: string; brand: string } | null;
} | null;

type RecentService = {
  service_type: string;
  service_date: string;
  value: string;
  vehicle_type: string;
};

type ClientData = {
  id: string;
  name: string;
  phone: string;
};

// ─── Skeleton Pulse Component ────────────────────────────────────────────────

function SkeletonPulse({
  width,
  height,
  borderRadius = 8,
  style,
}: {
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: any;
}) {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 800 }),
        withTiming(0.3, { duration: 800 })
      ),
      -1,
      false
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: 'rgba(255,255,255,0.06)',
        },
        animStyle,
        style,
      ]}
    />
  );
}

// ─── Quick Action Card (top-level so hooks work correctly) ───────────────────

type QuickAction = {
  icon: React.ComponentType<{ size: number; weight: string; color: string }>;
  label: string;
  subtitle: string;
  color: string;
  path: string;
};

function QuickActionCard({
  action, index, onPress,
}: { action: QuickAction; index: number; onPress: () => void }) {
  const press = usePressAnim(0.95);
  const IconComp = action.icon;
  return (
    <Animated.View
      entering={FadeInDown.delay(300 + index * 60).duration(400)}
      style={[styles.quickCardWrapper, press.animStyle]}
    >
      <TouchableOpacity
        style={styles.quickCard}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        activeOpacity={1}
      >
        <View style={[styles.quickIconCircle, { backgroundColor: action.color + '15' }]}>
          <IconComp size={18} weight="fill" color={action.color} />
        </View>
        <Text style={styles.quickCardTitle}>{action.label}</Text>
        <Text style={styles.quickCardSubtitle}>{action.subtitle}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function FABButton({ insetBottom }: { insetBottom: number }) {
  const router = useRouter();
  const press = usePressAnim(0.92);
  return (
    <Animated.View
      entering={SlideInDown.delay(800).springify()}
      style={[styles.fabContainer, { bottom: 24 + insetBottom }, press.animStyle]}
    >
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/booking' as any)}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        activeOpacity={1}
      >
        <Plus size={24} weight="bold" color="#040404" />
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Client data
  const [client, setClient] = useState<ClientData | null>(null);
  const [loadingClient, setLoadingClient] = useState(true);

  // Next appointment
  const [nextAppointment, setNextAppointment] = useState<NextAppointment>(undefined as any);
  const [loadingAppt, setLoadingAppt] = useState(true);

  // Loyalty points
  const [totalPoints, setTotalPoints] = useState(0);
  const [loadingPoints, setLoadingPoints] = useState(true);

  // Recent services
  const [recentServices, setRecentServices] = useState<RecentService[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);

  // Vehicles count
  const [vehicleCount, setVehicleCount] = useState(0);

  // Notification unread count
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  // Total spent (for loyalty progress)
  const [totalSpent, setTotalSpent] = useState(0);

  // No client linked state
  const [noClientLinked, setNoClientLinked] = useState(false);
  const [linkPhone, setLinkPhone] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState('');

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });

  useEffect(() => {
    fetchAllData();
  }, []);

  // ─── Data Fetching ───────────────────────────────────────────────────────

  const fetchAllData = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      router.replace('/login' as any);
      return;
    }

    const { data: clientData } = await supabase
      .from('clients')
      .select('id, name, phone')
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (!clientData) {
      const phone = session.user.phone || '';
      const cleanPhoneNum = phone.replace(/\D/g, '').replace(/^55/, '');
      if (cleanPhoneNum.length >= 10) {
        await supabase.rpc('handle_mobile_login', {
          p_phone: cleanPhoneNum,
          p_name: session.user.user_metadata?.full_name || null,
        });
        const { data: retryClient } = await supabase
          .from('clients')
          .select('id, name, phone')
          .eq('user_id', session.user.id)
          .maybeSingle();
        if (retryClient) {
          setClient(retryClient);
          setLoadingClient(false);
          await fetchClientData(retryClient.id);
          return;
        }
      }
      setNoClientLinked(true);
      setLoadingClient(false);
      setLoadingAppt(false);
      setLoadingPoints(false);
      setLoadingServices(false);
      return;
    }

    setClient(clientData);
    setLoadingClient(false);
    // Fetch notification count in background
    fetchNotifCount(clientData.phone || '', session.user.email || '');
    await fetchClientData(clientData.id);
  };

  const fetchNotifCount = async (phone: string, email: string) => {
    try {
      const cleanPhone = phone.replace(/\D/g, '');
      const filters = [phone, cleanPhone, email].filter(Boolean);
      if (filters.length === 0) return;

      const { count } = await supabase
        .from('notification_logs')
        .select('id', { count: 'exact', head: true })
        .in('recipient', filters)
        .neq('status', 'delivered');

      setUnreadNotifCount(count || 0);
    } catch {}
  };

  const fetchClientData = async (clientId: string) => {
    const [apptRes, servicesRes, pointsRes, vehiclesRes, totalRes] = await Promise.all([
      supabase
        .from('appointments')
        .select(
          'appointment_time, appointment_date, service_type, vehicle_type, estimated_value, vehicles(model, color, brand)'
        )
        .eq('client_id', clientId)
        .eq('status', 'pending')
        .gte('appointment_date', new Date().toISOString().split('T')[0])
        .order('appointment_date', { ascending: true })
        .order('appointment_time', { ascending: true })
        .limit(1)
        .maybeSingle(),

      supabase
        .from('services')
        .select('service_type, service_date, value, vehicle_type')
        .eq('client_id', clientId)
        .order('service_date', { ascending: false })
        .limit(5),

      supabase
        .from('loyalty_points')
        .select('total_points')
        .eq('client_id', clientId)
        .maybeSingle(),

      supabase
        .from('vehicles')
        .select('id', { count: 'exact', head: true })
        .eq('client_id', clientId),

      supabase.from('services').select('value').eq('client_id', clientId),
    ]);

    setNextAppointment(apptRes.data as NextAppointment);
    setLoadingAppt(false);

    setRecentServices(servicesRes.data || []);
    setLoadingServices(false);

    setTotalPoints(pointsRes.data?.total_points || 0);
    setLoadingPoints(false);

    setVehicleCount(vehiclesRes.count || 0);

    const spent = (totalRes.data || []).reduce(
      (sum: number, s: any) => sum + parseFloat(s.value || '0'),
      0
    );
    setTotalSpent(spent);
    if (!pointsRes.data) {
      setTotalPoints(Math.floor(spent));
    }
  };

  // ─── Link Phone ──────────────────────────────────────────────────────────

  const handleLinkPhone = async () => {
    setLinkError('');
    setLinkLoading(true);
    const digits = linkPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setLinkError('Número inválido. Use DDD + número.');
      setLinkLoading(false);
      return;
    }

    const { error: rpcError } = await supabase.rpc('handle_mobile_login', {
      p_phone: digits,
      p_name: null,
    });

    if (rpcError) {
      setLinkError('Erro ao vincular. Tente novamente.');
      setLinkLoading(false);
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session) {
      const { data: linkedClient } = await supabase
        .from('clients')
        .select('id, name, phone')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (linkedClient) {
        setClient(linkedClient);
        setNoClientLinked(false);
        setLoadingClient(false);
        await fetchClientData(linkedClient.id);
        setLinkLoading(false);
        return;
      }
    }

    setLinkError('Nenhum cliente encontrado com este número. Verifique e tente novamente.');
    setLinkLoading(false);
  };

  const formatPhoneInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/' as any);
  };

  // ─── Loyalty Tier ────────────────────────────────────────────────────────

  const getLoyaltyTier = (points: number) => {
    if (points >= 5000) return { name: 'DIAMANTE', next: null, progress: 100 };
    if (points >= 3000) return { name: 'VIP', next: 5000, progress: ((points - 3000) / 2000) * 100 };
    if (points >= 1000) return { name: 'GOLD', next: 3000, progress: ((points - 1000) / 2000) * 100 };
    return { name: 'BRONZE', next: 1000, progress: (points / 1000) * 100 };
  };

  const tier = getLoyaltyTier(totalPoints);

  // ─── Helpers ─────────────────────────────────────────────────────────────

  const formatCurrency = (value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return `R$ ${num.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T12:00:00');
    return date
      .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
      .replace('.', '');
  };

  const firstName = client?.name?.split(' ')[0] || 'Cliente';

  const quickActions = [
    {
      icon: CalendarPlus,
      label: 'Agendar',
      subtitle: 'Novo serviço',
      color: '#fff000',
      path: '/booking',
    },
    {
      icon: Car,
      label: 'Veículos',
      subtitle: vehicleCount > 0 ? `${vehicleCount} cadastrado${vehicleCount > 1 ? 's' : ''}` : 'Meus carros',
      color: '#3b82f6',
      path: '/vehicles',
    },
    {
      icon: ClockCounterClockwise,
      label: 'Histórico',
      subtitle: recentServices.length > 0 ? `${recentServices.length} recentes` : 'Ver serviços',
      color: '#8b5cf6',
      path: '/home',
    },
    {
      icon: Trophy,
      label: 'Pontos',
      subtitle: totalPoints > 0 ? `${totalPoints.toLocaleString('pt-BR')} pts` : 'Fidelidade',
      color: '#10b981',
      path: '/fidelidade',
    },
    {
      icon: ChatCircle,
      label: 'Chat',
      subtitle: 'Fale conosco',
      color: '#f97316',
      path: '/chat',
    },
    {
      icon: ArrowsClockwise,
      label: 'Status',
      subtitle: 'Acompanhar',
      color: '#06b6d4',
      path: '/status',
    },
  ];

  // ════════════════════════════════════════════════════════════════════════════
  // NO CLIENT LINKED SCREEN
  // ════════════════════════════════════════════════════════════════════════════

  if (noClientLinked) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.bgLayers}>
          <GridBackground />
          <BackgroundParticles count={15} />
        </View>

        <View style={styles.linkScreenCenter}>
          <Animated.View entering={FadeInDown.duration(500)} style={styles.linkScreenContent}>
            {/* Warning Icon */}
            <View style={styles.warningIconCircle}>
              <WarningCircle size={36} weight="fill" color="#fff000" />
            </View>

            <Text style={styles.linkTitle}>Conta não vinculada</Text>
            <Text style={styles.linkDescription}>
              Sua conta não está vinculada a nenhum cliente. Informe o telefone cadastrado na{' '}
              <Text style={styles.linkHighlight}>Reset</Text> para vincular seu histórico.
            </Text>

            {/* Error */}
            {linkError !== '' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{linkError}</Text>
              </View>
            )}

            {/* Phone Label */}
            <Text style={styles.inputLabel}>TELEFONE CADASTRADO</Text>

            {/* Phone Input */}
            <View style={styles.phoneInputRow}>
              <View style={styles.phonePrefix}>
                <Phone size={18} weight="bold" color="#a1a1aa" />
                <Text style={styles.phonePrefixText}>+55</Text>
                <View style={styles.phoneDivider} />
              </View>
              <TextInput
                style={styles.phoneInput}
                value={formatPhoneInput(linkPhone)}
                onChangeText={(t) => setLinkPhone(t.replace(/\D/g, ''))}
                placeholder="(00) 00000-0000"
                placeholderTextColor="#52525b"
                keyboardType="phone-pad"
                maxLength={16}
              />
            </View>

            {/* Link Button */}
            <TouchableOpacity
              style={[styles.linkButton, linkLoading && styles.linkButtonDisabled]}
              onPress={handleLinkPhone}
              disabled={linkLoading}
              activeOpacity={0.85}
            >
              {linkLoading ? (
                <ActivityIndicator color="#040404" size="small" />
              ) : (
                <Text style={styles.linkButtonText}>Vincular minha conta</Text>
              )}
            </TouchableOpacity>

            {/* Logout Link */}
            <TouchableOpacity onPress={handleLogout} style={styles.logoutLink}>
              <Text style={styles.logoutLinkText}>Sair e usar outra conta</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // MAIN HOME SCREEN
  // ════════════════════════════════════════════════════════════════════════════

  return (
    <View style={styles.container}>
      {/* Web uses BackgroundParticles count={25} on Home */}
      <ScrollBackground scrollY={scrollY} particleCount={25} />

      <Animated.ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 100 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
      >
        {/* ─── Header ─────────────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={[styles.header, { paddingTop: insets.top + 14 }]}
        >
          <View style={styles.headerLeft}>
            {/* Logo Circle — uses same reset-logo.png as landing screen */}
            <View style={styles.logoCircle}>
              <Image source={resetLogo} style={styles.logoImage} resizeMode="cover" />
            </View>
            <View>
              <Text style={styles.greetingLabel}>Olá,</Text>
              {loadingClient ? (
                <SkeletonPulse width={112} height={20} borderRadius={6} />
              ) : (
                <Text style={styles.greetingName}>{firstName}</Text>
              )}
            </View>
          </View>

          <View style={styles.headerRight}>
            {/* Notification Bell */}
            <TouchableOpacity
              style={styles.notifBellButton}
              activeOpacity={0.7}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push('/notificacoes' as any); }}
            >
              <Bell size={18} weight="fill" color="#a1a1aa" />
              {unreadNotifCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Points Badge */}
            <TouchableOpacity
              style={styles.pointsBadge}
              activeOpacity={0.85}
              onPress={() => router.push('/fidelidade' as any)}
            >
              <Trophy size={16} weight="fill" color="#040404" />
              {loadingPoints ? (
                <SkeletonPulse
                  width={40}
                  height={16}
                  borderRadius={4}
                  style={{ backgroundColor: 'rgba(4,4,4,0.2)' }}
                />
              ) : (
                <Text style={styles.pointsBadgeText}>{totalPoints.toLocaleString('pt-BR')}</Text>
              )}
            </TouchableOpacity>

            {/* Logout Button */}
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.7}>
              <SignOut size={16} color="#a1a1aa" />
            </TouchableOpacity>
          </View>
        </Animated.View>

        <View style={styles.sectionsWrapper}>
          {/* ─── Next Appointment Card ──────────────────────────────── */}
          <Animated.View entering={FadeInDown.delay(100).duration(400)}>
            {loadingAppt ? (
              <View style={styles.appointmentCard}>
                <View style={[styles.yellowStrip, { backgroundColor: 'rgba(255,240,0,0.2)' }]} />
                <View style={styles.appointmentBody}>
                  <SkeletonPulse width={112} height={48} borderRadius={10} />
                  <SkeletonPulse width={176} height={16} borderRadius={8} style={{ marginTop: 12 }} />
                  <View style={[styles.appointmentDivider, { marginTop: 16 }]}>
                    <View>
                      <SkeletonPulse width={144} height={16} borderRadius={8} />
                      <SkeletonPulse width={112} height={12} borderRadius={8} style={{ marginTop: 8 }} />
                    </View>
                    <SkeletonPulse width={20} height={20} borderRadius={4} />
                  </View>
                </View>
              </View>
            ) : nextAppointment ? (
              <View style={styles.appointmentCard}>
                <View style={styles.yellowStrip} />
                <View style={styles.appointmentBody}>
                  <Text style={styles.sectionLabel}>PRÓXIMO AGENDAMENTO</Text>
                  <Text style={styles.appointmentTime}>
                    {nextAppointment.appointment_time.slice(0, 5)}
                  </Text>
                  <Text style={styles.appointmentDate}>
                    {new Date(nextAppointment.appointment_date + 'T12:00:00')
                      .toLocaleDateString('pt-BR', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                      })
                      .replace(/^\w/, (c) => c.toUpperCase())}
                  </Text>

                  <View style={styles.appointmentDetailsRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.appointmentService}>{nextAppointment.service_type}</Text>
                      <Text style={styles.appointmentVehicle}>
                        {nextAppointment.vehicles
                          ? `${nextAppointment.vehicles.brand} ${nextAppointment.vehicles.model} · ${nextAppointment.vehicles.color}`
                          : nextAppointment.vehicle_type}
                      </Text>
                    </View>
                    {nextAppointment.estimated_value && (
                      <Text style={styles.appointmentValue}>
                        {formatCurrency(nextAppointment.estimated_value)}
                      </Text>
                    )}
                  </View>
                </View>
              </View>
            ) : (
              /* Empty State */
              <View style={styles.appointmentCard}>
                <View style={[styles.yellowStrip, { backgroundColor: 'rgba(255,255,255,0.06)' }]} />
                <View style={styles.appointmentEmptyBody}>
                  <View style={styles.emptyCalendarCircle}>
                    <CalendarBlank size={28} weight="duotone" color="#fff000" />
                  </View>
                  <Text style={styles.emptyTitle}>Nenhum agendamento</Text>
                  <Text style={styles.emptySubtitle}>Você não tem serviços marcados</Text>
                  <TouchableOpacity
                    style={styles.emptyBookButton}
                    onPress={() => router.push('/booking' as any)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.emptyBookButtonText}>Agendar agora</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Animated.View>

          {/* ─── Loyalty Points Card ────────────────────────────────── */}
          <Animated.View entering={FadeInDown.delay(150).duration(400)}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push('/fidelidade' as any); }}
            >
              <LinearGradient
                colors={['#141400', '#0c0c00', '#080808']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.loyaltyHeroCard}
              >
                <View style={styles.loyaltyHeroLeft}>
                  <View style={styles.loyaltyHeroIconCircle}>
                    <Trophy size={22} weight="fill" color="#fff000" />
                  </View>
                  <View style={{ flex: 1 }}>
                    {loadingPoints ? (
                      <>
                        <SkeletonPulse width={80} height={20} borderRadius={6} />
                        <SkeletonPulse width={100} height={12} borderRadius={6} style={{ marginTop: 4 }} />
                      </>
                    ) : (
                      <>
                        <View style={styles.loyaltyHeroPointsRow}>
                          <Text style={styles.loyaltyHeroPoints}>
                            {totalPoints.toLocaleString('pt-BR')}
                          </Text>
                          <View style={styles.loyaltyHeroTierBadge}>
                            <Text style={styles.loyaltyHeroTierText}>{tier.name}</Text>
                          </View>
                        </View>
                        <Text style={styles.loyaltyHeroLabel}>pontos acumulados</Text>
                      </>
                    )}
                  </View>
                </View>
                <View style={styles.loyaltyHeroAction}>
                  <Text style={styles.loyaltyHeroActionText}>Ver Programa</Text>
                  <ArrowRight size={14} weight="bold" color="#040404" />
                </View>
                {/* Glow line */}
                <View style={styles.loyaltyHeroGlowLine} />
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          {/* ─── Quick Actions Grid ─────────────────────────────────── */}
          <Animated.View entering={FadeInDown.delay(200).duration(400)}>
            <Text style={styles.sectionLabel}>ACESSO RÁPIDO</Text>
            <View style={styles.quickGrid}>
              {quickActions.map((action, i) => (
                <QuickActionCard
                  key={action.label}
                  action={action}
                  index={i}
                  onPress={() => router.push(action.path as any)}
                />
              ))}
            </View>
          </Animated.View>

          {/* ─── Loyalty Strip ──────────────────────────────────────── */}
          <Animated.View entering={FadeInDown.delay(400).duration(400)} style={styles.loyaltyCard}>
            {loadingPoints ? (
              <View>
                <View style={styles.loyaltyHeaderRow}>
                  <SkeletonPulse width={80} height={32} borderRadius={6} />
                  <SkeletonPulse width={48} height={24} borderRadius={6} />
                </View>
                <SkeletonPulse
                  width="100%"
                  height={8}
                  borderRadius={999}
                  style={{ marginTop: 12 }}
                />
              </View>
            ) : (
              <>
                <View style={styles.loyaltyHeaderRow}>
                  <View>
                    <Text style={styles.loyaltyPoints}>{totalPoints.toLocaleString('pt-BR')}</Text>
                    <Text style={styles.loyaltySubLabel}>pontos acumulados</Text>
                  </View>
                  <View style={styles.tierBadge}>
                    <Text style={styles.tierBadgeText}>{tier.name}</Text>
                  </View>
                </View>

                <Text style={styles.loyaltyProgramLabel}>Programa de Fidelidade</Text>

                {/* Progress Bar */}
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${Math.min(tier.progress, 100)}%` as any },
                    ]}
                  />
                </View>

                <Text style={styles.progressHint}>
                  {tier.next
                    ? `${(tier.next - totalPoints).toLocaleString('pt-BR')} pontos para ${
                        tier.next >= 5000 ? 'DIAMANTE' : tier.next >= 3000 ? 'VIP' : 'GOLD'
                      }`
                    : 'Nível máximo alcançado!'}
                </Text>
              </>
            )}
          </Animated.View>

          {/* ─── Recent Services ────────────────────────────────────── */}
          <Animated.View entering={FadeInDown.delay(500).duration(400)}>
            <View style={styles.recentHeader}>
              <Text style={styles.sectionLabel}>SERVIÇOS RECENTES</Text>
              {recentServices.length > 0 && (
                <TouchableOpacity activeOpacity={0.7}>
                  <Text style={styles.seeAllLink}>Ver todos</Text>
                </TouchableOpacity>
              )}
            </View>

            {loadingServices ? (
              <View style={{ gap: 12 }}>
                {[1, 2, 3].map((i) => (
                  <View key={i} style={styles.serviceItem}>
                    <SkeletonPulse width={8} height={8} borderRadius={4} />
                    <View style={{ flex: 1, gap: 8 }}>
                      <SkeletonPulse width={128} height={16} borderRadius={6} />
                      <SkeletonPulse width={80} height={12} borderRadius={6} />
                    </View>
                    <SkeletonPulse width={64} height={16} borderRadius={6} />
                  </View>
                ))}
              </View>
            ) : recentServices.length > 0 ? (
              <View style={{ gap: 12 }}>
                {recentServices.map((service, i) => (
                  <Animated.View
                    key={i}
                    entering={FadeInLeft.delay(600 + i * 100).duration(400)}
                    style={styles.serviceItem}
                  >
                    <View style={styles.serviceYellowDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.serviceItemName}>{service.service_type}</Text>
                      <Text style={styles.serviceItemDate}>{formatDate(service.service_date)}</Text>
                    </View>
                    <Text style={styles.serviceItemValue}>{formatCurrency(service.value)}</Text>
                  </Animated.View>
                ))}
              </View>
            ) : (
              <View style={styles.servicesEmpty}>
                <ClockCounterClockwise size={24} color="#52525b" />
                <Text style={styles.servicesEmptyText}>Nenhum serviço realizado ainda</Text>
                <Text style={styles.servicesEmptyHint}>Seus serviços aparecerão aqui</Text>
              </View>
            )}
          </Animated.View>
        </View>
      </Animated.ScrollView>

      {/* ─── FAB (with press animation) ─────────────────────────────── */}
      <FABButton insetBottom={insets.bottom} />
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════════
// Styles
// ════════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040404',
  },
  bgLayers: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },

  // ─── Header ──────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.4)',
    backgroundColor: '#0c0c0c',
    overflow: 'hidden',         // clips the logo image to the circle
    alignItems: 'center',
    justifyContent: 'center',
    // glow: boxShadow: 0 0 12px rgba(255,240,0,0.2)
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  greetingLabel: {
    fontSize: 12,
    color: '#a1a1aa',
    marginBottom: 2,
  },
  greetingName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f4f4f5',
    letterSpacing: -0.3,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff000',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    // glow
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  pointsBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#040404',
  },
  logoutButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ─── Sections Wrapper ────────────────────────────────────────────────────
  sectionsWrapper: {
    paddingHorizontal: 24,
    gap: 24,
  },

  // ─── Appointment Card ────────────────────────────────────────────────────
  appointmentCard: {
    borderRadius: 20,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    // No overflow:hidden — allows yellowStrip glow shadow to bleed out
  },
  yellowStrip: {
    height: 3,
    backgroundColor: '#fff000',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    // Glow shadow visible now that card has no overflow:hidden
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 8,
  },
  appointmentBody: {
    padding: 24,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#a1a1aa',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  appointmentTime: {
    fontSize: 52,
    fontWeight: '800',
    color: '#fff000',
    lineHeight: 56,
    marginBottom: 4,
    // text shadow via shadow props
    textShadowColor: 'rgba(255, 240, 0, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  appointmentDate: {
    fontSize: 14,
    color: '#a1a1aa',
    marginBottom: 16,
  },
  appointmentDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  appointmentService: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 4,
  },
  appointmentVehicle: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  appointmentValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff000',
  },
  appointmentDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },

  // Empty Appointment
  appointmentEmptyBody: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  emptyCalendarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,240,0,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  emptyBookButton: {
    marginTop: 4,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  emptyBookButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#040404',
  },

  // ─── Quick Actions ───────────────────────────────────────────────────────
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickCardWrapper: {
    width: (SCREEN_WIDTH - 48 - 24) / 3,
  },
  quickCard: {
    borderRadius: 16,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 14,
  },
  quickIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 2,
  },
  quickCardSubtitle: {
    fontSize: 11,
    color: '#a1a1aa',
  },

  // ─── Loyalty Strip ───────────────────────────────────────────────────────
  loyaltyCard: {
    borderRadius: 18,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 20,
  },
  loyaltyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  loyaltyPoints: {
    fontSize: 30,
    fontWeight: '800',
    color: '#fff000',
    lineHeight: 34,
  },
  loyaltySubLabel: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  tierBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fff000',
  },
  tierBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#040404',
  },
  loyaltyProgramLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 8,
  },
  progressBarBg: {
    width: '100%',
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#fff000',
    borderRadius: 999,
    // glow
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  progressHint: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 8,
  },

  // ─── Recent Services ─────────────────────────────────────────────────────
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 0,
  },
  seeAllLink: {
    fontSize: 12,
    color: '#fff000',
    fontWeight: '500',
  },
  serviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderRadius: 16,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
  },
  serviceYellowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff000',
    // glow
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  serviceItemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 2,
  },
  serviceItemDate: {
    fontSize: 11,
    color: '#a1a1aa',
  },
  serviceItemValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff000',
  },
  servicesEmpty: {
    borderRadius: 16,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  servicesEmptyText: {
    fontSize: 13,
    color: '#52525b',
  },
  servicesEmptyHint: {
    fontSize: 11,
    color: '#3f3f46',
  },

  // ─── Notification Bell ────────────────────────────────────────────────────
  notifBellButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#040404',
  },
  notifBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#fff',
  },

  // ─── Loyalty Hero Card ───────────────────────────────────────────────────
  loyaltyHeroCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    padding: 18,
    overflow: 'hidden',
    gap: 14,
  },
  loyaltyHeroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  loyaltyHeroIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,240,0,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  loyaltyHeroPointsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loyaltyHeroPoints: {
    fontSize: 22,
    fontWeight: '800',
    color: '#fff000',
    textShadowColor: 'rgba(255,240,0,0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  loyaltyHeroTierBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#fff000',
  },
  loyaltyHeroTierText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#040404',
    letterSpacing: 0.5,
  },
  loyaltyHeroLabel: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  loyaltyHeroAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fff000',
    borderRadius: 12,
    paddingVertical: 10,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  loyaltyHeroActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#040404',
  },
  loyaltyHeroGlowLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 6,
  },

  // ─── FAB ─────────────────────────────────────────────────────────────────
  fabContainer: {
    position: 'absolute',
    right: 24,
    zIndex: 50,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    // glow
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },

  // ─── Link Screen (No Client) ────────────────────────────────────────────
  linkScreenCenter: {
    flex: 1,
    justifyContent: 'center',
    zIndex: 10,
    paddingHorizontal: 24,
  },
  linkScreenContent: {
    alignItems: 'center',
  },
  warningIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  linkTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f4f4f5',
    marginBottom: 8,
    textAlign: 'center',
  },
  linkDescription: {
    fontSize: 14,
    color: '#a1a1aa',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  linkHighlight: {
    color: '#fff000',
    fontWeight: '600',
  },
  errorBox: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    color: '#f87171',
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#a1a1aa',
    textTransform: 'uppercase',
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  phoneInputRow: {
    width: '100%',
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    marginBottom: 16,
    overflow: 'hidden',
  },
  phonePrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
  },
  phonePrefixText: {
    fontSize: 15,
    color: '#a1a1aa',
  },
  phoneDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginLeft: 4,
  },
  phoneInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#f4f4f5',
  },
  linkButton: {
    width: '100%',
    height: 54,
    borderRadius: 14,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 8,
  },
  linkButtonDisabled: {
    opacity: 0.6,
    shadowOpacity: 0,
  },
  linkButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#040404',
  },
  logoutLink: {
    paddingVertical: 8,
  },
  logoutLinkText: {
    fontSize: 13,
    color: '#a1a1aa',
  },
});
