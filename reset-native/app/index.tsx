import React, { useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  Dimensions,
  ImageSourcePropType,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path as SvgPath } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  useAnimatedProps,
  withRepeat,
  withTiming,
  withDelay,
  withSequence,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { ScrollBackground } from '../components/ScrollBackground';
import { YellowGlow } from '../components/YellowGlow';
import { GridBackground } from '../components/GridBackground';
import { usePressAnim } from '../hooks/usePressAnim';

// AnimatedPath: strokeLinecap="round" creates tapered dash ends (comet fade-in effect)
const AnimatedPath = Animated.createAnimatedComponent(SvgPath);

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// --- Constants ---
const YELLOW = '#fff000';
const BG = '#040404';
const TEXT_PRIMARY = '#f4f4f5';
const TEXT_GRAY = '#a1a1aa';
const TEXT_DARK_GRAY = '#52525b';
const CONTAINER_MAX_WIDTH = 430;
const CONTAINER_PX = 24; // px-6 = 24px

const PHOTOS: ImageSourcePropType[] = [
  require('../assets/images/IMG_3778.jpg'),
  require('../assets/images/IMG_4146.jpg'),
  require('../assets/images/IMG_4391.jpg'),
  require('../assets/images/IMG_5210.jpg'),
  require('../assets/images/IMG_5333.jpg'),
  require('../assets/images/IMG_7932.jpg'),
  require('../assets/images/IMG_8460.jpg'),
  require('../assets/images/IMG_8612.jpg'),
  require('../assets/images/IMG_8913.jpg'),
  require('../assets/images/IMG_9109.jpg'),
  require('../assets/images/IMG_9375.jpg'),
  require('../assets/images/IMG_9575.jpg'),
];

const CARD_WIDTH = 170;
const CARD_HEIGHT = 125;
const CARD_GAP = 12;
const TOTAL_CARD_WIDTH = CARD_WIDTH + CARD_GAP;
const CAROUSEL_SET_WIDTH = PHOTOS.length * TOTAL_CARD_WIDTH;

// --- Sonar Ring ---
// Web: 3 rings with sizes 160, 210, 260px, pulsing scale [0.5, 1.3], opacity [0.8, 0.1, 0.8]
const LOGO_CONTAINER_SIZE = 260;
function SonarRing({ delay, index }: { delay: number; index: number }) {
  const progress = useSharedValue(0);
  const ringSize = 160 + index * 50;
  // Center each ring inside the 260px container
  const centerOffset = (LOGO_CONTAINER_SIZE - ringSize) / 2;

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      )
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.5, 1.3]) }],
    opacity: interpolate(progress.value, [0, 0.5, 1], [0.8, 0.1, 0.8]),
    borderColor: YELLOW,
    borderWidth: 1,
    borderRadius: 999,
    position: 'absolute' as const,
    width: ringSize,
    height: ringSize,
    left: centerOffset,
    top: centerOffset,
  }));

  return <Animated.View style={animStyle} />;
}

// --- Logo Section ---
function LogoSection() {
  const logoAnim = useSharedValue(0);
  // Shine: starts at -160 (off left), sweeps to +320 (off right), matching web x: 0%→150% of 320px width
  const shineX = useSharedValue(-160);

  useEffect(() => {
    // Web: scale [1, 1.08, 1] + rotate [0, 2, -2, 0], duration 4s
    logoAnim.value = withRepeat(
      withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.ease) }),
      -1,
      false
    );
    // Web shine: x from 0% to 150% of 320px = 480px travel, duration 3s, repeatDelay 1s
    // Starting at left=-160 → end at -160+480=320 (fully off right)
    shineX.value = withRepeat(
      withSequence(
        withTiming(320, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withDelay(1000, withTiming(-160, { duration: 0 }))
      ),
      -1,
      false
    );
  }, []);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(logoAnim.value, [0, 0.5, 1], [1, 1.08, 1]) },
      { rotate: `${interpolate(logoAnim.value, [0, 0.33, 0.66, 1], [0, 2, -2, 0])}deg` },
    ],
  }));

  // Shine sweep: width=320 (200% of 160), animates translateX
  const shineStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    top: 0,
    left: 0,
    width: 320,
    height: 160,
    transform: [{ translateX: shineX.value }],
  }));

  return (
    <View style={styles.logoContainer}>
      {/* Sonar rings - matching web: 3 rings, delay i*600ms */}
      <SonarRing delay={0} index={0} />
      <SonarRing delay={600} index={1} />
      <SonarRing delay={1200} index={2} />

      {/* Logo circle with overflow hidden to clip the shine */}
      <View style={[styles.logoCircle, { overflow: 'hidden' }]}>
        <Animated.Image
          source={require('../assets/reset-logo.png')}
          style={[styles.logoImage, imageStyle]}
          resizeMode="cover"
        />
        {/* Shine sweep - diagonal yellow gradient slides left→right like web */}
        <Animated.View style={shineStyle} pointerEvents="none">
          <LinearGradient
            colors={['transparent', 'rgba(255,240,0,0.2)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: 320, height: 160 }}
          />
        </Animated.View>
      </View>
    </View>
  );
}

// --- Spinning Border Card ---
// Web: conic-gradient(transparent 0deg, #fff000 40deg, white 70deg, transparent 110deg)
// RN: 7-layer SVG AnimatedPath with strokeLinecap="round"
//
// All 7 layers share the SAME leading edge. Longer layers extend further into the tail.
// Round caps taper each dash end → smooth transparent→yellow→white fade.
//
// Calibrated to conic proportions (perimeter 556px, arc 110° = 170px):
//   • Fade-in zone  (0°→40°):   62px — atmospheric + haze layers
//   • Yellow body   (40°→70°):  46px — glow + body layers
//   • White tip     (70°→110°): 62px — core + white layers
//
// offset formula: anim - (layer_length - STREAK_MAIN)
//   → positive delta = layer shorter than main → leading edge pushed forward
//   → negative delta = layer longer  than main → tail extended backward
const PERIMETER  = 556;
const STREAK_MAIN = Math.round(PERIMETER * 110 / 360); // 170px — full 110° arc

// Rounded-rect SVG path drawn clockwise from top-left corner (open path for strokeLinecap)
const _inset = 1.5, _rx = 12.5;
const _pw = CARD_WIDTH  - _inset * 2; // 167
const _ph = CARD_HEIGHT - _inset * 2; // 122
const CARD_PATH =
  `M ${_inset + _rx} ${_inset}` +
  ` H ${_inset + _pw - _rx}` +
  ` A ${_rx} ${_rx} 0 0 1 ${_inset + _pw} ${_inset + _rx}` +
  ` V ${_inset + _ph - _rx}` +
  ` A ${_rx} ${_rx} 0 0 1 ${_inset + _pw - _rx} ${_inset + _ph}` +
  ` H ${_inset + _rx}` +
  ` A ${_rx} ${_rx} 0 0 1 ${_inset} ${_inset + _ph - _rx}` +
  ` V ${_inset + _rx}` +
  ` A ${_rx} ${_rx} 0 0 1 ${_inset + _rx} ${_inset}` +
  ` Z`;

function SpinningBorderCard({ source, index }: { source: ImageSourcePropType; index: number }) {
  const stagger = (index % PHOTOS.length) * (PERIMETER / PHOTOS.length);
  const anim = useSharedValue(stagger);

  useEffect(() => {
    anim.value = withRepeat(
      withTiming(stagger + PERIMETER, { duration: 3000, easing: Easing.linear }),
      -1,
      false
    );
  }, []);

  // Layer lengths — all leading edges aligned to anim + STREAK_MAIN
  const L1 = 320; // atmospheric: extends 150px before yellow starts
  const L2 = 250; // outer haze:  extends 80px before yellow
  const L3 = 210; // outer glow:  extends 40px before yellow
  const L4 = 185; // mid glow:    extends 15px before yellow
  const L5 = STREAK_MAIN;       // 170px — body: full yellow arc
  const L6 = Math.round(STREAK_MAIN * 0.82); // 139px — core yellow
  const L7 = Math.round(STREAK_MAIN * 0.29); // 49px  — white tip

  const p1 = useAnimatedProps(() => ({ strokeDashoffset: anim.value - (L1 - STREAK_MAIN) }));
  const p2 = useAnimatedProps(() => ({ strokeDashoffset: anim.value - (L2 - STREAK_MAIN) }));
  const p3 = useAnimatedProps(() => ({ strokeDashoffset: anim.value - (L3 - STREAK_MAIN) }));
  const p4 = useAnimatedProps(() => ({ strokeDashoffset: anim.value - (L4 - STREAK_MAIN) }));
  const p5 = useAnimatedProps(() => ({ strokeDashoffset: anim.value }));
  const p6 = useAnimatedProps(() => ({ strokeDashoffset: anim.value + (STREAK_MAIN - L6) }));
  const p7 = useAnimatedProps(() => ({ strokeDashoffset: anim.value + (STREAK_MAIN - L7) }));

  return (
    <View style={styles.carouselCard}>
      <Svg width={CARD_WIDTH} height={CARD_HEIGHT} style={StyleSheet.absoluteFill}>
        {/* L1 — Atmospheric: 22px, 0.05 — very wide diffuse halo, long tail */}
        <AnimatedPath animatedProps={p1} d={CARD_PATH} fill="none"
          stroke="rgba(255,240,0,0.05)" strokeWidth={22} strokeLinecap="round"
          strokeDasharray={`${L1} ${PERIMETER - L1}`} />
        {/* L2 — Outer haze: 14px, 0.11 — wide soft glow */}
        <AnimatedPath animatedProps={p2} d={CARD_PATH} fill="none"
          stroke="rgba(255,240,0,0.11)" strokeWidth={14} strokeLinecap="round"
          strokeDasharray={`${L2} ${PERIMETER - L2}`} />
        {/* L3 — Outer glow: 9px, 0.20 — approaches yellow zone */}
        <AnimatedPath animatedProps={p3} d={CARD_PATH} fill="none"
          stroke="rgba(255,240,0,0.20)" strokeWidth={9} strokeLinecap="round"
          strokeDasharray={`${L3} ${PERIMETER - L3}`} />
        {/* L4 — Mid glow: 6px, 0.38 — brightening into yellow body */}
        <AnimatedPath animatedProps={p4} d={CARD_PATH} fill="none"
          stroke="rgba(255,240,0,0.38)" strokeWidth={6} strokeLinecap="round"
          strokeDasharray={`${L4} ${PERIMETER - L4}`} />
        {/* L5 — Yellow body: 3.5px, 0.78 — full 110° arc, solid yellow */}
        <AnimatedPath animatedProps={p5} d={CARD_PATH} fill="none"
          stroke="rgba(255,240,0,0.78)" strokeWidth={3.5} strokeLinecap="round"
          strokeDasharray={`${L5} ${PERIMETER - L5}`} />
        {/* L6 — Core yellow: 2.5px, 1.0 — bright sharp yellow at leading end */}
        <AnimatedPath animatedProps={p6} d={CARD_PATH} fill="none"
          stroke={YELLOW} strokeWidth={2.5} strokeLinecap="round"
          strokeDasharray={`${L6} ${PERIMETER - L6}`} />
        {/* L7 — White tip: 2px, 1.0 — hot bright leading point */}
        <AnimatedPath animatedProps={p7} d={CARD_PATH} fill="none"
          stroke="rgba(255,255,255,0.97)" strokeWidth={2} strokeLinecap="round"
          strokeDasharray={`${L7} ${PERIMETER - L7}`} />
      </Svg>
      <View style={styles.cardImageContainer}>
        <Image source={source} style={styles.cardImage} resizeMode="cover" />
      </View>
    </View>
  );
}

// --- Auto-scrolling Marquee Carousel ---
function MarqueeCarousel() {
  const translateX = useSharedValue(0);

  useEffect(() => {
    // 35 seconds total animation duration (matching web)
    translateX.value = withRepeat(
      withTiming(-CAROUSEL_SET_WIDTH, {
        duration: 35000,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  // Duplicate photos for seamless loop
  const duplicatedPhotos = [...PHOTOS, ...PHOTOS];

  return (
    <View style={styles.carouselWrapper}>
      {/* Left fade gradient */}
      <LinearGradient
        colors={['#040404', 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.carouselFadeLeft}
        pointerEvents="none"
      />
      <Animated.View style={[styles.carouselTrack, animStyle]}>
        {duplicatedPhotos.map((photo, index) => (
          <SpinningBorderCard key={index} source={photo} index={index} />
        ))}
      </Animated.View>
      {/* Right fade gradient */}
      <LinearGradient
        colors={['transparent', '#040404']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.carouselFadeRight}
        pointerEvents="none"
      />
    </View>
  );
}

// --- Stats Bar ---
function StatsBar() {
  const stats = [
    { value: '500+', label: 'CLIENTES' },
    { value: '4.9★', label: 'AVALIAÇÃO' },
    { value: '6', label: 'ANOS' },
  ];

  return (
    <View style={styles.statsOuter}>
      {/* Yellow accent line at top */}
      <LinearGradient
        colors={['transparent', 'rgba(255,240,0,0.6)', 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.statsAccentLine}
      />
      <LinearGradient
        colors={['#0c0c0c', '#080808']}
        style={styles.statsCard}
      >
        <View style={styles.statsRow}>
          {stats.map((stat, i) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <LinearGradient
                  colors={['transparent', 'rgba(255,255,255,0.1)', 'transparent']}
                  style={styles.statDivider}
                />
              )}
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>
      </LinearGradient>
    </View>
  );
}

// --- How It Works Step ---
function HowItWorksStep({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepIcon}>
        <Text style={styles.stepNumber}>{number}</Text>
        {/* Inner glow overlay */}
        <View style={styles.stepIconGlow} />
      </View>
      <View style={styles.stepText}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepDescription}>{description}</Text>
      </View>
    </View>
  );
}

// --- CTA Button ---
function CTAButton() {
  const router = useRouter();
  const shine = useSharedValue(-1);
  const press = usePressAnim(0.97);

  useEffect(() => {
    shine.value = withRepeat(
      withSequence(
        withDelay(2000, withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) })),
        withTiming(-1, { duration: 0 })
      ),
      -1,
      false
    );
  }, []);

  const shineStyle = useAnimatedStyle(() => ({
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 18,
    opacity: interpolate(shine.value, [-1, -0.2, 0, 0.2, 1], [0, 0, 0.3, 0, 0]),
  }));

  return (
    <Animated.View style={press.animStyle}>
      <Pressable
        onPress={() => router.push('/booking')}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={styles.ctaButton}
      >
        <View style={styles.ctaTextRow}>
          <Text style={styles.ctaText}>AGENDAR SERVIÇO</Text>
          <Text style={styles.ctaArrow}>→</Text>
        </View>
        <Animated.View style={shineStyle}>
          <LinearGradient
            colors={['transparent', 'rgba(255,255,255,0.6)', 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ flex: 1, borderRadius: 18 }}
          />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

// --- Section Fade-In Reveal ---
// Matches figma-app Framer Motion: initial={{ opacity:0, y:20 }} → animate={{ opacity:1, y:0 }}
function FadeInSection({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: object;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(20);

  useEffect(() => {
    opacity.value = withDelay(delay, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }));
    translateY.value = withDelay(delay, withTiming(0, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[animStyle, style]}>{children}</Animated.View>;
}

// --- Main Landing Screen ---
export default function LandingScreen() {
  const router = useRouter();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });

  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} />
      <GridBackground />

      <SafeAreaView style={styles.safeArea}>
        <Animated.ScrollView
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Logo */}
          <FadeInSection delay={0} style={{ alignItems: 'center' }}>
            <LogoSection />
          </FadeInSection>

          {/* 2. Tagline */}
          <FadeInSection delay={200} style={{ width: '100%' }}>
            <Text style={styles.tagline}>
              {'ESTÉTICA AUTOMOTIVA · BARRETOS'}
            </Text>
          </FadeInSection>

          {/* 3. Headline */}
          <FadeInSection delay={350} style={{ width: '100%', alignItems: 'center' }}>
            <View style={styles.headlineContainer}>
              <Text style={styles.headlineBig}>SEU</Text>
              <Text style={styles.headlineBig}>CARRO</Text>
              <View style={styles.headlineGap} />
              <Text style={styles.headlineYellow}>MERECE</Text>
              <Text style={styles.headlineSub}>O MELHOR TRATAMENTO</Text>
            </View>
          </FadeInSection>

          {/* 4. Photo Carousel */}
          <FadeInSection delay={500} style={{ width: SCREEN_WIDTH }}>
            <MarqueeCarousel />
          </FadeInSection>

          {/* 5. Stats Bar */}
          <FadeInSection delay={700} style={{ width: '100%' }}>
            <StatsBar />
          </FadeInSection>

          {/* 6. How It Works — individual stagger (figma: delay 1.6 + i*0.15s) */}
          <FadeInSection delay={900} style={{ width: '100%' }}>
            <View style={styles.howSection}>
              <Text style={styles.howTitle}>COMO FUNCIONA</Text>

              <FadeInSection delay={960}>
                <HowItWorksStep
                  number="01"
                  title="Escolha o serviço"
                  description="Navegue e selecione o tratamento ideal"
                />
              </FadeInSection>
              <FadeInSection delay={1110}>
                <HowItWorksStep
                  number="02"
                  title="Agende o horário"
                  description="Defina data e período que prefere"
                />
              </FadeInSection>
              <FadeInSection delay={1260}>
                <HowItWorksStep
                  number="03"
                  title="Receba seu carro"
                  description="Impecável e com garantia Reset"
                />
              </FadeInSection>
            </View>
          </FadeInSection>

          {/* 7. CTA Button */}
          <FadeInSection delay={1100} style={{ width: '100%' }}>
            <View style={styles.ctaContainer}>
              <CTAButton />
            </View>
          </FadeInSection>

          {/* 8. Login Link */}
          <FadeInSection delay={1250}>
            <Pressable
              onPress={() => router.push('/login')}
              style={styles.loginRow}
            >
              <Text style={styles.loginText}>
                {'Já tenho conta · '}
                <Text style={styles.loginYellow}>Entrar →</Text>
              </Text>
            </Pressable>
          </FadeInSection>

          {/* 9. Footer */}
          <FadeInSection delay={1400}>
            <Text style={styles.footer}>
              {'© 2026 Reset Estética · Barretos, SP'}
            </Text>
          </FadeInSection>
        </Animated.ScrollView>
      </SafeAreaView>
    </View>
  );
}

// --- Styles ---
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  safeArea: {
    flex: 1,
    zIndex: 1, // ensure content always renders above background
  },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: CONTAINER_PX,
    paddingTop: 48,
    paddingBottom: 64,
    maxWidth: CONTAINER_MAX_WIDTH,
    alignSelf: 'center',
    width: '100%',
  },

  // Logo
  logoContainer: {
    width: LOGO_CONTAINER_SIZE,
    height: LOGO_CONTAINER_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -40,
  },
  logoCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 2,
    borderColor: YELLOW,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(255, 240, 0, 1)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 40,
    elevation: 20,
  },
  logoImage: {
    width: 156,
    height: 156,
    borderRadius: 78,
  },

  // Tagline
  tagline: {
    marginTop: 8,
    fontSize: 9,
    letterSpacing: 6,
    color: YELLOW,
    opacity: 0.6,
    textAlign: 'center',
    fontWeight: '700',
    marginBottom: 40,
  },

  // Headline
  headlineContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  headlineBig: {
    fontSize: 64,
    fontWeight: '900',
    color: TEXT_PRIMARY,
    lineHeight: 64 * 0.95,
    textAlign: 'center',
    textShadowColor: 'rgba(255, 240, 0, 0.15)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 60,
    letterSpacing: -1,
  },
  headlineGap: {
    height: 4,
  },
  headlineYellow: {
    fontSize: 48,
    fontWeight: '900',
    color: YELLOW,
    lineHeight: 54,
    textAlign: 'center',
    textShadowColor: 'rgba(255, 240, 0, 0.85)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 60,
    marginBottom: 32,
  },
  headlineSub: {
    fontSize: 20,
    fontWeight: '700',
    color: TEXT_GRAY,
    textAlign: 'center',
    letterSpacing: 1,
  },

  // Carousel
  carouselWrapper: {
    width: SCREEN_WIDTH,
    height: CARD_HEIGHT + 8,
    overflow: 'hidden',
    marginBottom: 48,
  },
  carouselTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    height: CARD_HEIGHT + 8,
  },
  carouselFadeLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 48,
    zIndex: 10,
  },
  carouselFadeRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 48,
    zIndex: 10,
  },
  carouselCard: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 14,
    marginRight: CARD_GAP,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Web: absolute inset-[2px], rounded-[12px], overflow:hidden, bg:#040404
  cardImageContainer: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 2,
    bottom: 2,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#040404',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },

  // Stats
  statsOuter: {
    width: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 32,
    elevation: 10,
  },
  statsAccentLine: {
    height: 2,
    width: '100%',
  },
  statsCard: {
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '900',
    color: YELLOW,
    textShadowColor: 'rgba(255, 240, 0, 0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  statLabel: {
    marginTop: 4,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 2,
    color: TEXT_DARK_GRAY,
    textTransform: 'uppercase',
  },
  statDivider: {
    width: 1,
    height: 48,
  },

  // How it works
  howSection: {
    width: '100%',
    marginBottom: 48,
  },
  howTitle: {
    fontSize: 9,
    letterSpacing: 3,
    color: TEXT_GRAY,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '900',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  stepIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: YELLOW,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(255, 240, 0, 1)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 8,
    overflow: 'hidden',
  },
  stepIconGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  stepNumber: {
    fontSize: 16,
    fontWeight: '900',
    color: BG,
  },
  stepText: {
    flex: 1,
    marginLeft: 16,
    paddingTop: 2,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 13,
    color: TEXT_GRAY,
    lineHeight: 13 * 1.5,
  },

  // CTA
  ctaContainer: {
    width: '100%',
    marginBottom: 20,
  },
  ctaButton: {
    width: '100%',
    height: 62,
    borderRadius: 18,
    backgroundColor: YELLOW,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: 'rgba(255, 240, 0, 1)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.7,
    shadowRadius: 40,
    elevation: 15,
  },
  ctaTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '900',
    color: BG,
  },
  ctaArrow: {
    fontSize: 20,
    fontWeight: '900',
    color: BG,
  },

  // Login
  loginRow: {
    paddingVertical: 8,
  },
  loginText: {
    fontSize: 13,
    color: TEXT_GRAY,
  },
  loginYellow: {
    color: YELLOW,
    fontWeight: '500',
  },

  // Footer
  footer: {
    marginTop: 64,
    fontSize: 10,
    color: TEXT_DARK_GRAY,
    textAlign: 'center',
  },
});
