import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withTiming,
  withRepeat,
  withSequence,
  FadeInDown,
  FadeInUp,
  FadeIn,
  Easing,
} from 'react-native-reanimated';
import {
  Lightning,
  CurrencyDollar,
  HourglassHigh,
  CheckCircle,
  Clock,
  Car,
  User,
  Plus,
  CalendarBlank,
  CaretRight,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { ScrollBackground } from '../../components/ScrollBackground';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ──────────────────────────────────────────────────────────────────

type Appointment = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  service_type: string;
  vehicle_type: string;
  status: string;
  estimated_value?: number;
  client_name?: string;
  plate?: string;
};

type RecentService = {
  id: string;
  service_type: string;
  service_date: string;
  value: number;
  client_name?: string;
  completed_time?: string;
};

type DayCount = {
  day: string;
  label: string;
  count: number;
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatDateHeader(): string {
  const now = new Date();
  return `${DAY_LABELS[now.getDay()]}, ${now.getDate()} ${MONTH_LABELS[now.getMonth()]}`;
}

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatCurrency(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

function getLast7Days(): { iso: string; label: string }[] {
  const days: { iso: string; label: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({ iso, label: DAY_LABELS[d.getDay()] });
  }
  return days;
}

// ─── Skeleton Pulse ─────────────────────────────────────────────────────────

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

// ─── KPI Card ───────────────────────────────────────────────────────────────

function KPICard({
  icon: Icon,
  label,
  value,
  color,
  delay,
}: {
  icon: React.ComponentType<{ size: number; color: string; weight: string }>;
  label: string;
  value: string | number;
  color: string;
  delay: number;
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(delay).duration(400)}
      style={styles.kpiCardWrapper}
    >
      <LinearGradient
        colors={['#0c0c0c', '#080808']}
        style={styles.kpiCard}
      >
        <View
          style={[
            styles.kpiIconCircle,
            {
              backgroundColor: `${color}18`,
              shadowColor: color,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.4,
              shadowRadius: 16,
              elevation: 8,
            },
          ]}
        >
          <Icon size={22} color={color} weight="fill" />
        </View>
        <Text style={styles.kpiValue}>{value}</Text>
        <Text style={styles.kpiLabel}>{label}</Text>
      </LinearGradient>
    </Animated.View>
  );
}

// ─── Animated Bar ───────────────────────────────────────────────────────────

function AnimatedBar({
  height: targetHeight,
  maxHeight,
  delay,
  label,
  count,
  isToday,
}: {
  height: number;
  maxHeight: number;
  delay: number;
  label: string;
  count: number;
  isToday: boolean;
}) {
  const barHeight = useSharedValue(0);

  useEffect(() => {
    barHeight.value = withTiming(targetHeight, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, [targetHeight]);

  const barStyle = useAnimatedStyle(() => ({
    height: barHeight.value,
  }));

  return (
    <View style={styles.barColumn}>
      {count > 0 && (
        <Text style={styles.barCount}>{count}</Text>
      )}
      <View style={[styles.barTrack, { height: maxHeight }]}>
        <Animated.View
          style={[
            styles.barFill,
            {
              opacity: isToday ? 1 : 0.5,
            },
            barStyle,
          ]}
        />
      </View>
      <Text style={[styles.barLabel, isToday && styles.barLabelActive]}>
        {label}
      </Text>
    </View>
  );
}

// ─── Recent Service Row ─────────────────────────────────────────────────────

function RecentServiceRow({
  service,
  index,
}: {
  service: RecentService;
  index: number;
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(600 + 80 * index).duration(400)}
      style={styles.recentCard}
    >
      <LinearGradient
        colors={['#0c0c0c', '#080808']}
        style={styles.recentCardInner}
      >
        <View style={styles.recentLeft}>
          <View style={styles.recentCheckCircle}>
            <CheckCircle size={18} weight="fill" color="#22c55e" />
          </View>
          <View style={styles.recentInfo}>
            <Text style={styles.recentClientName} numberOfLines={1}>
              {service.client_name || 'Cliente'}
            </Text>
            <Text style={styles.recentServiceType} numberOfLines={1}>
              {service.service_type}
            </Text>
          </View>
        </View>
        <View style={styles.recentRight}>
          <Text style={styles.recentValue}>
            {formatCurrency(service.value || 0)}
          </Text>
          {service.completed_time && (
            <Text style={styles.recentTime}>{service.completed_time}</Text>
          )}
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

// ─── Loading Skeleton ───────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <View style={styles.skeletonContainer}>
      {/* Header skeleton */}
      <View style={styles.skeletonHeader}>
        <SkeletonPulse width={40} height={40} borderRadius={12} />
        <View style={{ marginLeft: 12 }}>
          <SkeletonPulse width={140} height={18} borderRadius={6} />
          <SkeletonPulse width={90} height={13} borderRadius={6} style={{ marginTop: 6 }} />
        </View>
      </View>

      {/* KPI grid skeleton */}
      <View style={styles.kpiGrid}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.kpiCardWrapper}>
            <SkeletonPulse width="100%" height={110} borderRadius={18} />
          </View>
        ))}
      </View>

      {/* Chart skeleton */}
      <SkeletonPulse width="100%" height={200} borderRadius={18} style={{ marginTop: 16 }} />

      {/* Next service skeleton */}
      <SkeletonPulse width="100%" height={160} borderRadius={18} style={{ marginTop: 16 }} />

      {/* Recent list skeleton */}
      {[0, 1, 2].map((i) => (
        <SkeletonPulse
          key={i}
          width="100%"
          height={68}
          borderRadius={16}
          style={{ marginTop: 10 }}
        />
      ))}
    </View>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const router = useRouter();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userName, setUserName] = useState('Detailer');
  const [ownerId, setOwnerId] = useState<string | null>(null);

  // Data
  const [todayAppointments, setTodayAppointments] = useState<Appointment[]>([]);
  const [weeklyData, setWeeklyData] = useState<DayCount[]>([]);
  const [recentServices, setRecentServices] = useState<RecentService[]>([]);

  // Derived KPIs
  const totalToday = todayAppointments.length;
  const pendingCount = todayAppointments.filter((a) => a.status === 'pending').length;
  const completedCount = todayAppointments.filter((a) => a.status === 'completed').length;
  const revenueToday = todayAppointments
    .filter((a) => a.status === 'completed')
    .reduce((sum, a) => sum + (a.estimated_value || 0), 0);

  // Next pending/in_progress appointment
  const nextService = todayAppointments.find(
    (a) => a.status === 'pending' || a.status === 'in_progress'
  ) || null;

  // ── Fetch user ──────────────────────────────────────────────────────────

  const fetchUser = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setOwnerId(user.id);

      const { data: client } = await supabase
        .from('clients')
        .select('name')
        .eq('id', user.id)
        .single();

      if (client?.name) {
        const firstName = client.name.split(' ')[0];
        setUserName(firstName);
      } else {
        const emailName = user.email?.split('@')[0] || 'Detailer';
        setUserName(emailName.charAt(0).toUpperCase() + emailName.slice(1));
      }
    } catch (e) {
      console.log('Fetch user error:', e);
    }
  }, []);

  // ── Fetch dashboard data ────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    if (!ownerId) return;

    try {
      const today = getTodayISO();

      // Today's appointments
      const { data: appts } = await supabase
        .from('appointments')
        .select(`
          id,
          appointment_date,
          appointment_time,
          service_type,
          vehicle_type,
          status,
          estimated_value,
          clients ( name, phone )
        `)
        .eq('appointment_date', today)
        .eq('owner_id', ownerId)
        .order('appointment_time', { ascending: true });

      const mappedAppts: Appointment[] = (appts || []).map((a: any) => ({
        ...a,
        client_name: a.clients?.name || 'Cliente',
      }));
      setTodayAppointments(mappedAppts);

      // Last 7 days for bar chart
      const last7 = getLast7Days();
      const sevenDaysAgo = last7[0].iso;

      const { data: weekServices } = await supabase
        .from('appointments')
        .select('appointment_date')
        .eq('owner_id', ownerId)
        .gte('appointment_date', sevenDaysAgo)
        .lte('appointment_date', today);

      const countMap: Record<string, number> = {};
      (weekServices || []).forEach((s: any) => {
        countMap[s.appointment_date] = (countMap[s.appointment_date] || 0) + 1;
      });

      const weekly: DayCount[] = last7.map((d) => ({
        day: d.iso,
        label: d.label,
        count: countMap[d.iso] || 0,
      }));
      setWeeklyData(weekly);

      // Recent completed services
      const { data: recent } = await supabase
        .from('appointments')
        .select(`
          id,
          service_type,
          appointment_date,
          appointment_time,
          estimated_value,
          status,
          clients ( name )
        `)
        .eq('owner_id', ownerId)
        .eq('status', 'completed')
        .order('appointment_date', { ascending: false })
        .limit(5);

      const mappedRecent: RecentService[] = (recent || []).map((r: any) => ({
        id: r.id,
        service_type: r.service_type,
        service_date: r.appointment_date,
        value: r.estimated_value || 0,
        client_name: r.clients?.name || 'Cliente',
        completed_time: r.appointment_time,
      }));
      setRecentServices(mappedRecent);
    } catch (e) {
      console.log('Dashboard fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [ownerId]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    if (ownerId) {
      fetchData();
    }
  }, [ownerId, fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // ── Bar chart calculations ──────────────────────────────────────────────

  const maxCount = Math.max(...weeklyData.map((d) => d.count), 1);
  const BAR_MAX_HEIGHT = 120;
  const todayISO = getTodayISO();

  // ── Loading state ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.root}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <DashboardSkeleton />
        </SafeAreaView>
      </View>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Animated.ScrollView
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#fff000"
              colors={['#fff000']}
            />
          }
        >
          {/* ── Header ─────────────────────────────────────────────────── */}
          <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.logoCircle}>
                <Lightning size={20} weight="fill" color="#fff000" />
              </View>
              <View>
                <Text style={styles.headerGreeting}>
                  Ola, {userName}
                </Text>
                <Text style={styles.headerDate}>{formatDateHeader()}</Text>
              </View>
            </View>
          </Animated.View>

          {/* ── KPI Grid (2x2) ─────────────────────────────────────────── */}
          <View style={styles.kpiGrid}>
            <KPICard
              icon={Lightning}
              label="Servicos Hoje"
              value={totalToday}
              color="#fff000"
              delay={100}
            />
            <KPICard
              icon={CurrencyDollar}
              label="Receita do Dia"
              value={formatCurrency(revenueToday)}
              color="#22c55e"
              delay={200}
            />
            <KPICard
              icon={HourglassHigh}
              label="Pendentes"
              value={pendingCount}
              color="#f97316"
              delay={300}
            />
            <KPICard
              icon={CheckCircle}
              label="Concluidos"
              value={completedCount}
              color="#22c55e"
              delay={400}
            />
          </View>

          {/* ── Weekly Bar Chart ────────────────────────────────────────── */}
          <Animated.View
            entering={FadeInDown.delay(450).duration(500)}
            style={styles.chartSection}
          >
            <LinearGradient
              colors={['#0c0c0c', '#080808']}
              style={styles.chartCard}
            >
              <View style={styles.chartHeader}>
                <Text style={styles.sectionTitle}>Servicos da Semana</Text>
                <Text style={styles.chartMaxLabel}>max: {maxCount}</Text>
              </View>
              <View style={styles.barsContainer}>
                {weeklyData.map((day, i) => (
                  <AnimatedBar
                    key={day.day}
                    height={
                      day.count > 0
                        ? (day.count / maxCount) * BAR_MAX_HEIGHT
                        : 4
                    }
                    maxHeight={BAR_MAX_HEIGHT}
                    delay={500 + i * 50}
                    label={day.label}
                    count={day.count}
                    isToday={day.day === todayISO}
                  />
                ))}
              </View>
            </LinearGradient>
          </Animated.View>

          {/* ── Proximo Servico (Hero Card) ─────────────────────────────── */}
          <Animated.View
            entering={FadeInUp.delay(500).duration(500)}
            style={styles.nextServiceSection}
          >
            <Text style={styles.sectionTitle}>Proximo Servico</Text>

            {nextService ? (
              <View style={styles.nextServiceCard}>
                <LinearGradient
                  colors={['#0c0c0c', '#080808']}
                  style={styles.nextServiceInner}
                >
                  {/* Time badge */}
                  <View style={styles.nextTimeRow}>
                    <View style={styles.nextTimeBadge}>
                      <Clock size={14} weight="bold" color="#fff000" />
                      <Text style={styles.nextTimeText}>
                        {nextService.appointment_time}
                      </Text>
                    </View>
                    <View style={[
                      styles.nextStatusBadge,
                      {
                        backgroundColor: nextService.status === 'in_progress'
                          ? 'rgba(255,240,0,0.12)'
                          : 'rgba(249,115,22,0.12)',
                      },
                    ]}>
                      <View style={[
                        styles.nextStatusDot,
                        {
                          backgroundColor: nextService.status === 'in_progress'
                            ? '#fff000'
                            : '#f97316',
                        },
                      ]} />
                      <Text style={[
                        styles.nextStatusText,
                        {
                          color: nextService.status === 'in_progress'
                            ? '#fff000'
                            : '#f97316',
                        },
                      ]}>
                        {nextService.status === 'in_progress' ? 'Em Andamento' : 'Pendente'}
                      </Text>
                    </View>
                  </View>

                  {/* Service info */}
                  <Text style={styles.nextServiceName}>
                    {nextService.service_type}
                  </Text>

                  <View style={styles.nextDetailRow}>
                    <User size={14} weight="regular" color="#a1a1aa" />
                    <Text style={styles.nextDetailText}>
                      {nextService.client_name}
                    </Text>
                  </View>

                  <View style={styles.nextDetailRow}>
                    <Car size={14} weight="regular" color="#a1a1aa" />
                    <Text style={styles.nextDetailText}>
                      {nextService.vehicle_type}
                      {nextService.plate ? ` - ${nextService.plate}` : ''}
                    </Text>
                  </View>

                  {/* CTA Button */}
                  <TouchableOpacity
                    style={styles.startButton}
                    activeOpacity={0.8}
                    onPress={() => router.push('/detailer/servico')}
                  >
                    <Text style={styles.startButtonText}>Iniciar Servico</Text>
                    <CaretRight size={16} weight="bold" color="#040404" />
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            ) : (
              <View style={styles.emptyNextCard}>
                <LinearGradient
                  colors={['#0c0c0c', '#080808']}
                  style={styles.emptyNextInner}
                >
                  <View style={styles.emptyIconCircle}>
                    <CalendarBlank size={32} weight="light" color="#fff000" />
                  </View>
                  <Text style={styles.emptyNextTitle}>
                    Sem servicos pendentes
                  </Text>
                  <Text style={styles.emptyNextSubtitle}>
                    Todos os servicos do dia foram concluidos ou nenhum foi agendado.
                  </Text>
                </LinearGradient>
              </View>
            )}
          </Animated.View>

          {/* ── Servicos Recentes ───────────────────────────────────────── */}
          {recentServices.length > 0 && (
            <View style={styles.recentSection}>
              <Animated.Text
                entering={FadeInDown.delay(580).duration(400)}
                style={styles.sectionTitle}
              >
                Servicos Recentes
              </Animated.Text>

              {recentServices.map((service, index) => (
                <RecentServiceRow
                  key={service.id}
                  service={service}
                  index={index}
                />
              ))}
            </View>
          )}

          {/* Bottom spacing for FAB */}
          <View style={{ height: 100 }} />
        </Animated.ScrollView>

        {/* ── FAB ────────────────────────────────────────────────────── */}
        <Animated.View
          entering={FadeIn.delay(800).duration(400)}
          style={styles.fabContainer}
        >
          <TouchableOpacity
            style={styles.fab}
            activeOpacity={0.8}
            onPress={() => router.push('/detailer/agenda')}
          >
            <Plus size={24} weight="bold" color="#040404" />
          </TouchableOpacity>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const KPI_GAP = 10;
const KPI_CARD_WIDTH = (SCREEN_WIDTH - 40 - KPI_GAP) / 2;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#040404',
  },
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },

  // ── Header ──────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    marginBottom: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoCircle: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(255,240,0,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerGreeting: {
    fontSize: 19,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  headerDate: {
    fontSize: 13,
    color: '#a1a1aa',
    marginTop: 2,
  },

  // ── KPI Grid ────────────────────────────────────────────────────────────
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: KPI_GAP,
    marginTop: 16,
  },
  kpiCardWrapper: {
    width: KPI_CARD_WIDTH,
  },
  kpiCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 16,
    alignItems: 'center',
    gap: 8,
    minHeight: 110,
    justifyContent: 'center',
  },
  kpiIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f4f4f5',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#71717a',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },

  // ── Chart ───────────────────────────────────────────────────────────────
  chartSection: {
    marginTop: 20,
  },
  chartCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 20,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  chartMaxLabel: {
    fontSize: 11,
    color: '#52525b',
    fontWeight: '500',
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  barColumn: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  barCount: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff000',
    marginBottom: 2,
  },
  barTrack: {
    width: '100%',
    maxWidth: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.03)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    backgroundColor: '#fff000',
    borderRadius: 6,
    width: '100%',
    minHeight: 4,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#52525b',
  },
  barLabelActive: {
    color: '#fff000',
    fontWeight: '700',
  },

  // ── Section Title ───────────────────────────────────────────────────────
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 12,
  },

  // ── Next Service ────────────────────────────────────────────────────────
  nextServiceSection: {
    marginTop: 24,
  },
  nextServiceCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  nextServiceInner: {
    padding: 18,
    gap: 12,
  },
  nextTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,240,0,0.10)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  nextTimeText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff000',
  },
  nextStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  nextStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  nextStatusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  nextServiceName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#f4f4f5',
    marginTop: 2,
  },
  nextDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nextDetailText: {
    fontSize: 13,
    color: '#a1a1aa',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff000',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
    gap: 6,
  },
  startButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#040404',
  },

  // ── Empty Next ──────────────────────────────────────────────────────────
  emptyNextCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  emptyNextInner: {
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyNextTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  emptyNextSubtitle: {
    fontSize: 13,
    color: '#a1a1aa',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 12,
  },

  // ── Recent Services ─────────────────────────────────────────────────────
  recentSection: {
    marginTop: 24,
  },
  recentCard: {
    marginBottom: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  recentCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  recentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  recentCheckCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(34,197,94,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentInfo: {
    flex: 1,
  },
  recentClientName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f4f4f5',
  },
  recentServiceType: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 2,
  },
  recentRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  recentValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#22c55e',
  },
  recentTime: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 2,
  },

  // ── FAB ─────────────────────────────────────────────────────────────────
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    right: 24,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },

  // ── Skeleton ────────────────────────────────────────────────────────────
  skeletonContainer: {
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    marginBottom: 16,
  },
});
