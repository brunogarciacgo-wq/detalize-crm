import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withTiming,
  withSpring,
  FadeInDown,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Trophy,
  ArrowLeft,
  Coins,
  Star,
  UserPlus,
  Gift,
  CheckCircle,
  ClockCountdown,
  Crown,
  Diamond,
  Medal,
  ShieldStar,
  Sparkle,
} from 'phosphor-react-native';
import { ScrollBackground } from '../components/ScrollBackground';
import { supabase } from '../lib/supabase';
import { Haptics } from '../lib/haptics';
import { usePressAnim } from '../hooks/usePressAnim';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ───────────────────────────────────────────────────────────────────

type LoyaltyPoints = {
  id: string;
  client_id: string;
  total_points: number;
  tier: string;
};

type Reward = {
  id: string;
  name: string;
  description: string;
  points_required: number;
  icon: string;
  is_active: boolean;
};

type Redemption = {
  id: string;
  created_at: string;
  points_spent: number;
  loyalty_rewards: { name: string } | null;
};

// ─── Tier Configuration ──────────────────────────────────────────────────────

const TIERS = [
  { name: 'Bronze', min: 0, max: 499, color: '#cd7f32', icon: Medal },
  { name: 'Prata', min: 500, max: 1499, color: '#c0c0c0', icon: ShieldStar },
  { name: 'Ouro', min: 1500, max: 2999, color: '#ffd700', icon: Crown },
  { name: 'Diamante', min: 3000, max: Infinity, color: '#b9f2ff', icon: Diamond },
];

function getTierInfo(points: number) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (points >= TIERS[i].min) {
      const tier = TIERS[i];
      const nextTier = i < TIERS.length - 1 ? TIERS[i + 1] : null;
      const progress = nextTier
        ? ((points - tier.min) / (nextTier.min - tier.min)) * 100
        : 100;
      return {
        ...tier,
        progress: Math.min(progress, 100),
        nextTier,
        pointsToNext: nextTier ? nextTier.min - points : 0,
      };
    }
  }
  return { ...TIERS[0], progress: 0, nextTier: TIERS[1], pointsToNext: TIERS[1].min };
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

// ─── Animated Counter ────────────────────────────────────────────────────────

function AnimatedPointsCounter({ target }: { target: number }) {
  const [display, setDisplay] = useState(0);
  const animValue = useSharedValue(0);

  useEffect(() => {
    if (target > 0) {
      animValue.value = 0;
      animValue.value = withTiming(target, { duration: 1200, easing: Easing.out(Easing.cubic) });

      // Update display via interval for count-up effect
      const startTime = Date.now();
      const duration = 1200;
      const interval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Cubic ease out
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(Math.round(eased * target));
        if (progress >= 1) clearInterval(interval);
      }, 16);
      return () => clearInterval(interval);
    }
  }, [target]);

  return (
    <Text style={styles.heroPoints}>{display.toLocaleString('pt-BR')}</Text>
  );
}

// ─── Animated Progress Bar ───────────────────────────────────────────────────

function AnimatedProgressBar({ progress, color }: { progress: number; color: string }) {
  const widthAnim = useSharedValue(0);

  useEffect(() => {
    widthAnim.value = withTiming(progress, { duration: 1000, easing: Easing.out(Easing.cubic) });
  }, [progress]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${widthAnim.value}%` as any,
    backgroundColor: color,
  }));

  return (
    <View style={styles.progressBarBg}>
      <Animated.View style={[styles.progressBarFill, barStyle]} />
    </View>
  );
}

// ─── Reward Card ─────────────────────────────────────────────────────────────

function RewardCard({
  reward,
  index,
  userPoints,
  onRedeem,
  redeeming,
}: {
  reward: Reward;
  index: number;
  userPoints: number;
  onRedeem: (reward: Reward) => void;
  redeeming: string | null;
}) {
  const press = usePressAnim(0.96);
  const canRedeem = userPoints >= reward.points_required;
  const isRedeeming = redeeming === reward.id;

  return (
    <Animated.View
      entering={FadeInDown.delay(400 + index * 80).duration(400)}
      style={press.animStyle}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        disabled={!canRedeem || isRedeeming}
      >
        <LinearGradient
          colors={['#0c0c0c', '#080808']}
          style={styles.rewardCard}
        >
          <View style={styles.rewardTop}>
            <View style={[styles.rewardIconCircle, canRedeem && { borderColor: 'rgba(255,240,0,0.3)' }]}>
              <Gift size={22} weight="fill" color={canRedeem ? '#fff000' : '#52525b'} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rewardName, !canRedeem && { color: '#52525b' }]}>{reward.name}</Text>
              <Text style={[styles.rewardDesc, !canRedeem && { color: '#3f3f46' }]}>{reward.description}</Text>
            </View>
            <View style={[styles.rewardPointsBadge, !canRedeem && { backgroundColor: 'rgba(255,255,255,0.04)' }]}>
              <Sparkle size={12} weight="fill" color={canRedeem ? '#040404' : '#52525b'} />
              <Text style={[styles.rewardPointsText, !canRedeem && { color: '#52525b' }]}>
                {reward.points_required.toLocaleString('pt-BR')}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.redeemButton, !canRedeem && styles.redeemButtonDisabled]}
            onPress={() => onRedeem(reward)}
            disabled={!canRedeem || isRedeeming}
            activeOpacity={0.85}
          >
            {isRedeeming ? (
              <ActivityIndicator color="#040404" size="small" />
            ) : (
              <Text style={[styles.redeemButtonText, !canRedeem && styles.redeemButtonTextDisabled]}>
                {canRedeem ? 'Resgatar' : `Faltam ${(reward.points_required - userPoints).toLocaleString('pt-BR')} pts`}
              </Text>
            )}
          </TouchableOpacity>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Redemption Item ─────────────────────────────────────────────────────────

function RedemptionItem({ item, index }: { item: Redemption; index: number }) {
  const formatRelativeDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Hoje';
    if (diffDays === 1) return 'Ontem';
    if (diffDays < 7) return `${diffDays} dias atras`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} sem atras`;
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(200 + index * 60).duration(350)}
      style={styles.redemptionItem}
    >
      <View style={styles.redemptionIconCircle}>
        <CheckCircle size={18} weight="fill" color="#10b981" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.redemptionName}>
          {item.loyalty_rewards?.name || 'Recompensa'}
        </Text>
        <Text style={styles.redemptionDate}>{formatRelativeDate(item.created_at)}</Text>
      </View>
      <Text style={styles.redemptionPoints}>-{item.points_spent.toLocaleString('pt-BR')} pts</Text>
    </Animated.View>
  );
}

// ─── How Points Work Item ────────────────────────────────────────────────────

function PointRuleItem({
  icon: IconComp,
  label,
  value,
  index,
}: {
  icon: React.ComponentType<any>;
  label: string;
  value: string;
  index: number;
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(300 + index * 80).duration(400)}
      style={styles.ruleItem}
    >
      <View style={styles.ruleIconCircle}>
        <IconComp size={18} weight="fill" color="#fff000" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.ruleLabel}>{label}</Text>
      </View>
      <Text style={styles.ruleValue}>{value}</Text>
    </Animated.View>
  );
}

// ════════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ════════════════════════════════════════════════════════════════════════════════

export default function FidelidadeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalPoints, setTotalPoints] = useState(0);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  useEffect(() => {
    fetchData();
  }, []);

  // ─── Data Fetching ─────────────────────────────────────────────────────────

  const fetchData = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.replace('/login' as any); return; }

    // Get client record
    const { data: clientData } = await supabase
      .from('clients')
      .select('id, owner_id')
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (!clientData) {
      setLoading(false);
      return;
    }

    setClientId(clientData.id);
    setOwnerId(clientData.owner_id);

    // Parallel queries
    const [pointsRes, rewardsRes, redemptionsRes, servicesRes] = await Promise.all([
      // Get loyalty points
      supabase
        .from('loyalty_points')
        .select('*')
        .eq('client_id', clientData.id)
        .maybeSingle(),

      // Get available rewards
      supabase
        .from('loyalty_rewards')
        .select('*')
        .eq('owner_id', clientData.owner_id)
        .eq('is_active', true)
        .order('points_required'),

      // Get redemption history
      supabase
        .from('loyalty_redemptions')
        .select('*, loyalty_rewards(name)')
        .eq('client_id', clientData.id)
        .order('created_at', { ascending: false }),

      // Fallback: calculate from services total
      supabase
        .from('services')
        .select('value')
        .eq('client_id', clientData.id),
    ]);

    // Points: use loyalty_points if exists, else fallback to floor(sum(services.value))
    if (pointsRes.data?.total_points != null) {
      setTotalPoints(pointsRes.data.total_points);
    } else {
      const fallback = (servicesRes.data || []).reduce(
        (sum: number, s: any) => sum + parseFloat(s.value || '0'),
        0
      );
      setTotalPoints(Math.floor(fallback));
    }

    setRewards(rewardsRes.data || []);
    setRedemptions((redemptionsRes.data as Redemption[]) || []);
    setLoading(false);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, []);

  // ─── Redeem Reward ─────────────────────────────────────────────────────────

  const handleRedeem = async (reward: Reward) => {
    if (!clientId || totalPoints < reward.points_required) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    Alert.alert(
      'Resgatar recompensa',
      `Deseja resgatar "${reward.name}" por ${reward.points_required.toLocaleString('pt-BR')} pontos?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Resgatar',
          onPress: async () => {
            setRedeeming(reward.id);

            // Insert redemption
            const { error: redemptionError } = await supabase
              .from('loyalty_redemptions')
              .insert({
                client_id: clientId,
                reward_id: reward.id,
                points_spent: reward.points_required,
              });

            if (redemptionError) {
              Alert.alert('Erro', 'Nao foi possivel resgatar. Tente novamente.');
              setRedeeming(null);
              return;
            }

            // Update points
            const newPoints = totalPoints - reward.points_required;
            await supabase
              .from('loyalty_points')
              .update({ total_points: newPoints })
              .eq('client_id', clientId);

            setTotalPoints(newPoints);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

            // Refresh redemptions
            const { data: newRedemptions } = await supabase
              .from('loyalty_redemptions')
              .select('*, loyalty_rewards(name)')
              .eq('client_id', clientId)
              .order('created_at', { ascending: false });

            setRedemptions((newRedemptions as Redemption[]) || []);
            setRedeeming(null);
          },
        },
      ]
    );
  };

  // ─── Tier Info ─────────────────────────────────────────────────────────────

  const tier = getTierInfo(totalPoints);
  const TierIcon = tier.icon;

  // ─── Point Rules ───────────────────────────────────────────────────────────

  const pointRules = [
    { icon: Coins, label: 'R$1 gasto = 1 ponto', value: '1 pt' },
    { icon: Star, label: 'Avaliacao 5 estrelas', value: '+50 pts' },
    { icon: UserPlus, label: 'Indicar um amigo', value: '+100 pts' },
  ];

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════════════════════════

  return (
    <View style={styles.container}>
      <ScrollBackground scrollY={scrollY} particleCount={20} />

      <Animated.ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#fff000"
            colors={['#fff000']}
          />
        }
      >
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
          <Text style={styles.headerTitle}>Programa de Fidelidade</Text>
          <View style={styles.headerIconCircle}>
            <Trophy size={20} weight="fill" color="#fff000" />
          </View>
        </Animated.View>

        {loading ? (
          <View style={styles.sectionsWrapper}>
            <View style={{ gap: 16 }}>
              <SkeletonPulse width="100%" height={200} borderRadius={20} />
              <SkeletonPulse width="100%" height={120} borderRadius={18} />
              <SkeletonPulse width="100%" height={160} borderRadius={18} />
            </View>
          </View>
        ) : (
          <View style={styles.sectionsWrapper}>
            {/* ─── Hero Points Card ──────────────────────────────────── */}
            <Animated.View entering={FadeInDown.delay(100).duration(500)}>
              <LinearGradient
                colors={['#141400', '#0c0c00', '#080808']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroCard}
              >
                {/* Tier Badge */}
                <View style={styles.heroTierRow}>
                  <View style={[styles.heroTierBadge, { backgroundColor: tier.color + '20', borderColor: tier.color + '40' }]}>
                    <TierIcon size={14} weight="fill" color={tier.color} />
                    <Text style={[styles.heroTierText, { color: tier.color }]}>{tier.name}</Text>
                  </View>
                </View>

                {/* Points */}
                <View style={styles.heroPointsRow}>
                  <AnimatedPointsCounter target={totalPoints} />
                  <Text style={styles.heroPointsLabel}>pontos acumulados</Text>
                </View>

                {/* Progress to next tier */}
                <View style={styles.heroProgressSection}>
                  <AnimatedProgressBar progress={tier.progress} color={tier.color} />
                  <View style={styles.heroProgressLabels}>
                    <Text style={styles.heroProgressCurrent}>{tier.name}</Text>
                    {tier.nextTier ? (
                      <Text style={styles.heroProgressNext}>
                        {tier.pointsToNext.toLocaleString('pt-BR')} pts para {tier.nextTier.name}
                      </Text>
                    ) : (
                      <Text style={[styles.heroProgressNext, { color: '#b9f2ff' }]}>
                        Nivel maximo!
                      </Text>
                    )}
                  </View>
                </View>

                {/* Yellow glow line */}
                <View style={styles.heroGlowLine} />
              </LinearGradient>
            </Animated.View>

            {/* ─── How Points Work ───────────────────────────────────── */}
            <Animated.View entering={FadeInDown.delay(200).duration(400)}>
              <Text style={styles.sectionLabel}>COMO GANHAR PONTOS</Text>
              <View style={styles.rulesContainer}>
                {pointRules.map((rule, i) => (
                  <PointRuleItem key={rule.label} icon={rule.icon} label={rule.label} value={rule.value} index={i} />
                ))}
              </View>
            </Animated.View>

            {/* ─── Available Rewards ──────────────────────────────────── */}
            <Animated.View entering={FadeInDown.delay(300).duration(400)}>
              <Text style={styles.sectionLabel}>RECOMPENSAS DISPONIVEIS</Text>
              {rewards.length > 0 ? (
                <View style={{ gap: 12 }}>
                  {rewards.map((reward, i) => (
                    <RewardCard
                      key={reward.id}
                      reward={reward}
                      index={i}
                      userPoints={totalPoints}
                      onRedeem={handleRedeem}
                      redeeming={redeeming}
                    />
                  ))}
                </View>
              ) : (
                <LinearGradient colors={['#0c0c0c', '#080808']} style={styles.emptyState}>
                  <View style={styles.emptyIconCircle}>
                    <Gift size={28} weight="duotone" color="#52525b" />
                  </View>
                  <Text style={styles.emptyTitle}>Recompensas em breve!</Text>
                  <Text style={styles.emptySubtitle}>
                    Novas recompensas serao adicionadas em breve. Continue acumulando pontos!
                  </Text>
                </LinearGradient>
              )}
            </Animated.View>

            {/* ─── Redemption History ─────────────────────────────────── */}
            <Animated.View entering={FadeInDown.delay(400).duration(400)}>
              <Text style={styles.sectionLabel}>HISTORICO DE RESGATES</Text>
              {redemptions.length > 0 ? (
                <View style={{ gap: 8 }}>
                  {redemptions.map((item, i) => (
                    <RedemptionItem key={item.id} item={item} index={i} />
                  ))}
                </View>
              ) : (
                <LinearGradient colors={['#0c0c0c', '#080808']} style={styles.emptyState}>
                  <View style={styles.emptyIconCircle}>
                    <ClockCountdown size={28} weight="duotone" color="#52525b" />
                  </View>
                  <Text style={styles.emptyTitle}>Nenhum resgate ainda</Text>
                  <Text style={styles.emptySubtitle}>
                    Seus resgates de recompensas aparecerão aqui
                  </Text>
                </LinearGradient>
              )}
            </Animated.View>
          </View>
        )}
      </Animated.ScrollView>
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
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    letterSpacing: -0.3,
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

  // ─── Sections ────────────────────────────────────────────────────────────
  sectionsWrapper: {
    paddingHorizontal: 24,
    gap: 28,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#a1a1aa',
    textTransform: 'uppercase',
    marginBottom: 12,
  },

  // ─── Hero Card ───────────────────────────────────────────────────────────
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    padding: 24,
    overflow: 'hidden',
  },
  heroTierRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  heroTierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  heroTierText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroPointsRow: {
    alignItems: 'center',
    marginBottom: 20,
  },
  heroPoints: {
    fontSize: 56,
    fontWeight: '900',
    color: '#fff000',
    lineHeight: 62,
    textShadowColor: 'rgba(255,240,0,0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 24,
  },
  heroPointsLabel: {
    fontSize: 13,
    color: '#a1a1aa',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  heroProgressSection: {
    gap: 8,
  },
  heroProgressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroProgressCurrent: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  heroProgressNext: {
    fontSize: 11,
    color: '#52525b',
  },
  heroGlowLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 8,
  },

  // ─── Progress Bar ────────────────────────────────────────────────────────
  progressBarBg: {
    width: '100%',
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 999,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },

  // ─── Point Rules ─────────────────────────────────────────────────────────
  rulesContainer: {
    gap: 8,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 16,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 16,
  },
  ruleIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,240,0,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f4f4f5',
  },
  ruleValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff000',
  },

  // ─── Reward Card ─────────────────────────────────────────────────────────
  rewardCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 18,
    gap: 14,
  },
  rewardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rewardIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,240,0,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 2,
  },
  rewardDesc: {
    fontSize: 12,
    color: '#a1a1aa',
    lineHeight: 16,
  },
  rewardPointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fff000',
  },
  rewardPointsText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#040404',
  },
  redeemButton: {
    height: 42,
    borderRadius: 12,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 6,
  },
  redeemButtonDisabled: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    shadowOpacity: 0,
    elevation: 0,
  },
  redeemButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#040404',
  },
  redeemButtonTextDisabled: {
    color: '#52525b',
  },

  // ─── Redemption History ──────────────────────────────────────────────────
  redemptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 14,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 14,
  },
  redemptionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(16,185,129,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  redemptionName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#f4f4f5',
  },
  redemptionDate: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  redemptionPoints: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ef4444',
  },

  // ─── Empty States ────────────────────────────────────────────────────────
  emptyState: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#52525b',
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#3f3f46',
    textAlign: 'center',
    lineHeight: 18,
  },
});
