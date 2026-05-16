import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  FadeInDown,
  FadeInLeft,
} from 'react-native-reanimated';
import {
  CaretLeft,
  Clock,
  Package,
  Drop,
  Star,
  Wrench,
  CheckCircle,
  ChatCircle,
  Car,
  CalendarBlank,
} from 'phosphor-react-native';
import { ScrollBackground } from '../components/ScrollBackground';
import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ───────────────────────────────────────────────────────────────────

type StatusStep = {
  key: string;
  label: string;
  icon: React.ComponentType<{ size: number; weight: string; color: string }>;
  timestamp?: string;
};

type ActiveService = {
  id: string;
  service_type: string;
  vehicle_type: string;
  appointment_date: string;
  appointment_time: string;
};

type StatusUpdate = {
  id: string;
  status_step: string;
  created_at: string;
};

const TIMELINE_STEPS: StatusStep[] = [
  { key: 'recebido', label: 'Recebido', icon: Package },
  { key: 'lavagem', label: 'Lavagem', icon: Drop },
  { key: 'polimento', label: 'Polimento', icon: Star },
  { key: 'finalizacao', label: 'Finalizacao', icon: Wrench },
  { key: 'pronto', label: 'Pronto', icon: CheckCircle },
];

// ─── Pulse Dot Component ────────────────────────────────────────────────────

function PulseDot() {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.3, { duration: 800 }),
        withTiming(1, { duration: 800 })
      ),
      -1,
      false
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.timelineDotActive, animStyle]}>
      <View style={styles.timelineDotInner} />
    </Animated.View>
  );
}

// ─── Timeline Step Component ────────────────────────────────────────────────

function TimelineStepRow({
  step,
  index,
  currentStepIndex,
  completedSteps,
}: {
  step: StatusStep;
  index: number;
  currentStepIndex: number;
  completedSteps: Map<string, string>;
}) {
  const isCompleted = index < currentStepIndex;
  const isCurrent = index === currentStepIndex;
  const isFuture = index > currentStepIndex;
  const isLast = index === TIMELINE_STEPS.length - 1;

  const IconComp = step.icon;
  const dotColor = isCompleted || isCurrent ? '#fff000' : '#27272a';
  const lineColor = isCompleted ? '#fff000' : '#27272a';
  const textColor = isCurrent ? '#fff000' : isCompleted ? '#f4f4f5' : '#52525b';
  const iconColor = isCompleted || isCurrent ? '#040404' : '#52525b';

  const timestamp = completedSteps.get(step.key);

  return (
    <Animated.View
      entering={FadeInLeft.delay(200 + index * 80).duration(400)}
      style={styles.timelineRow}
    >
      {/* Left: dot + line */}
      <View style={styles.timelineLeft}>
        {isCurrent ? (
          <PulseDot />
        ) : (
          <View
            style={[
              styles.timelineDot,
              {
                backgroundColor: dotColor,
                ...(isCompleted || isCurrent
                  ? {
                      shadowColor: '#fff000',
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 0.4,
                      shadowRadius: 12,
                      elevation: 6,
                    }
                  : {}),
              },
            ]}
          >
            {isCompleted ? (
              <CheckCircle size={14} weight="bold" color={iconColor} />
            ) : (
              <View
                style={[
                  styles.timelineDotCenter,
                  { backgroundColor: isFuture ? '#3f3f46' : '#040404' },
                ]}
              />
            )}
          </View>
        )}
        {!isLast && (
          <View style={[styles.timelineLine, { backgroundColor: lineColor }]} />
        )}
      </View>

      {/* Right: content */}
      <View style={styles.timelineContent}>
        <View style={styles.timelineIconRow}>
          <View
            style={[
              styles.timelineIconCircle,
              {
                backgroundColor:
                  isCompleted || isCurrent
                    ? 'rgba(255,240,0,0.1)'
                    : 'rgba(255,255,255,0.04)',
              },
            ]}
          >
            <IconComp
              size={18}
              weight={isCompleted || isCurrent ? 'fill' : 'regular'}
              color={isCompleted || isCurrent ? '#fff000' : '#52525b'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.timelineLabel, { color: textColor }]}>
              {step.label}
            </Text>
            {timestamp && (
              <Text style={styles.timelineTimestamp}>{timestamp}</Text>
            )}
            {isCurrent && !timestamp && (
              <Text style={styles.timelineCurrentHint}>Em andamento...</Text>
            )}
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function StatusScreen() {
  const router = useRouter();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const [loading, setLoading] = useState(true);
  const [activeService, setActiveService] = useState<ActiveService | null>(null);
  const [statusUpdates, setStatusUpdates] = useState<StatusUpdate[]>([]);

  // Compute current step index and timestamps
  const completedSteps = new Map<string, string>();
  statusUpdates.forEach((u) => {
    const date = new Date(u.created_at);
    const timeStr = `${date.getHours().toString().padStart(2, '0')}:${date
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;
    completedSteps.set(u.status_step, timeStr);
  });

  const currentStepIndex = (() => {
    let maxIndex = -1;
    statusUpdates.forEach((u) => {
      const idx = TIMELINE_STEPS.findIndex((s) => s.key === u.status_step);
      if (idx > maxIndex) maxIndex = idx;
    });
    // If the last completed step is "pronto", show all completed
    if (maxIndex >= 0 && TIMELINE_STEPS[maxIndex]?.key === 'pronto') {
      return TIMELINE_STEPS.length; // all done
    }
    return maxIndex + 1; // next step is current
  })();

  useEffect(() => {
    fetchActiveService();
  }, []);

  useEffect(() => {
    if (!activeService) return;

    const channel = supabase
      .channel('status-updates')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'service_status_updates',
          filter: `service_id=eq.${activeService.id}`,
        },
        (payload: any) => {
          setStatusUpdates((prev) => [...prev, payload.new as StatusUpdate]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeService?.id]);

  async function fetchActiveService() {
    try {
      // Get session user phone from stored client data
      const stored = await AsyncStorage.getItem('@reset_client_id');
      if (!stored) {
        setLoading(false);
        return;
      }

      // Fetch active appointment
      const { data: appt, error } = await supabase
        .from('appointments')
        .select('id, service_type, vehicle_type, appointment_date, appointment_time')
        .eq('client_id', stored)
        .eq('status', 'in_progress')
        .order('appointment_date', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.log('Error fetching active service:', error.message);
        setLoading(false);
        return;
      }

      if (appt) {
        setActiveService(appt);

        // Fetch existing status updates
        const { data: updates } = await supabase
          .from('service_status_updates')
          .select('id, status_step, created_at')
          .eq('service_id', appt.id)
          .order('created_at', { ascending: true });

        if (updates) {
          setStatusUpdates(updates);
        }
      }
    } catch (e) {
      console.log('Status fetch error:', e);
    } finally {
      setLoading(false);
    }
  }

  function formatServiceDate(dateStr: string): string {
    const date = new Date(dateStr + 'T00:00:00');
    const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
    const months = [
      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
    ];
    return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]}`;
  }

  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} totalHeight={1600} />

      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <CaretLeft size={20} weight="bold" color="#f4f4f5" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Acompanhamento</Text>
          <View style={styles.headerSpacer} />
        </Animated.View>

        {loading ? (
          <View style={styles.loadingCenter}>
            <ActivityIndicator size="large" color="#fff000" />
          </View>
        ) : !activeService ? (
          /* Empty State */
          <View style={styles.emptyCenter}>
            <Animated.View
              entering={FadeInDown.delay(100).duration(500)}
              style={styles.emptyCard}
            >
              <View style={styles.emptyIconCircle}>
                <Clock size={28} weight="light" color="#fff000" />
              </View>
              <Text style={styles.emptyTitle}>
                Nenhum servico em andamento
              </Text>
              <Text style={styles.emptySubtitle}>
                Quando voce tiver um servico ativo, acompanhe o progresso aqui
                em tempo real.
              </Text>
              <TouchableOpacity
                style={styles.emptyBookButton}
                onPress={() => router.push('/booking' as any)}
                activeOpacity={0.8}
              >
                <Text style={styles.emptyBookButtonText}>Agendar Servico</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        ) : (
          /* Active Service */
          <Animated.ScrollView
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Service Info Card */}
            <Animated.View
              entering={FadeInDown.delay(100).duration(500)}
              style={styles.serviceCard}
            >
              <View style={styles.serviceCardHeader}>
                <View style={styles.serviceStatusBadge}>
                  <View style={styles.serviceStatusDot} />
                  <Text style={styles.serviceStatusText}>Em andamento</Text>
                </View>
              </View>

              <Text style={styles.serviceType}>
                {activeService.service_type}
              </Text>

              <View style={styles.serviceDetailsRow}>
                <View style={styles.serviceDetailItem}>
                  <Car size={14} weight="bold" color="#a1a1aa" />
                  <Text style={styles.serviceDetailText}>
                    {activeService.vehicle_type}
                  </Text>
                </View>
                <View style={styles.serviceDetailItem}>
                  <CalendarBlank size={14} weight="bold" color="#a1a1aa" />
                  <Text style={styles.serviceDetailText}>
                    {formatServiceDate(activeService.appointment_date)}{' '}
                    {activeService.appointment_time}
                  </Text>
                </View>
              </View>

              {/* Progress indicator */}
              <View style={styles.progressRow}>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${Math.min(
                          100,
                          (currentStepIndex / TIMELINE_STEPS.length) * 100
                        )}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.progressText}>
                  {currentStepIndex >= TIMELINE_STEPS.length
                    ? '100%'
                    : `${Math.round(
                        (currentStepIndex / TIMELINE_STEPS.length) * 100
                      )}%`}
                </Text>
              </View>
            </Animated.View>

            {/* Timeline */}
            <Animated.View
              entering={FadeInDown.delay(300).duration(500)}
              style={styles.timelineCard}
            >
              <Text style={styles.sectionLabel}>PROGRESSO DO SERVICO</Text>

              {TIMELINE_STEPS.map((step, index) => (
                <TimelineStepRow
                  key={step.key}
                  step={step}
                  index={index}
                  currentStepIndex={currentStepIndex}
                  completedSteps={completedSteps}
                />
              ))}
            </Animated.View>

            {/* Chat Button */}
            <Animated.View entering={FadeInDown.delay(500).duration(400)}>
              <TouchableOpacity
                style={styles.chatButton}
                onPress={() => router.push('/chat' as any)}
                activeOpacity={0.8}
              >
                <ChatCircle size={20} weight="bold" color="#040404" />
                <Text style={styles.chatButtonText}>Abrir Chat</Text>
              </TouchableOpacity>
            </Animated.View>

            <View style={{ height: 40 }} />
          </Animated.ScrollView>
        )}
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
    zIndex: 10,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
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
  headerSpacer: {
    width: 40,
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
    paddingHorizontal: 24,
  },
  emptyCard: {
    borderRadius: 18,
    backgroundColor: '#0c0c0c',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 32,
    alignItems: 'center',
    gap: 12,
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
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#a1a1aa',
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyBookButton: {
    marginTop: 8,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  emptyBookButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#040404',
  },

  // Scroll Content
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },

  // Service Card
  serviceCard: {
    borderRadius: 18,
    backgroundColor: '#0c0c0c',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 24,
    marginBottom: 16,
  },
  serviceCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  serviceStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255,240,0,0.1)',
  },
  serviceStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
  },
  serviceStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff000',
  },
  serviceType: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f4f4f5',
    marginBottom: 12,
  },
  serviceDetailsRow: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 20,
  },
  serviceDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  serviceDetailText: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#fff000',
    borderRadius: 999,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff000',
    minWidth: 36,
    textAlign: 'right',
  },

  // Timeline Card
  timelineCard: {
    borderRadius: 18,
    backgroundColor: '#0c0c0c',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 24,
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#a1a1aa',
    textTransform: 'uppercase',
    marginBottom: 20,
  },

  // Timeline Row
  timelineRow: {
    flexDirection: 'row',
    minHeight: 72,
  },
  timelineLeft: {
    width: 28,
    alignItems: 'center',
  },
  timelineDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotActive: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  timelineDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#040404',
  },
  timelineDotCenter: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginVertical: 4,
    borderRadius: 1,
  },

  // Timeline Content
  timelineContent: {
    flex: 1,
    paddingLeft: 16,
    paddingBottom: 24,
  },
  timelineIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timelineIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  timelineTimestamp: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 2,
  },
  timelineCurrentHint: {
    fontSize: 11,
    color: '#fff000',
    marginTop: 2,
    fontWeight: '500',
  },

  // Chat Button
  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  chatButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#040404',
  },
});
