import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Animated,
  Easing,
  TextInput,
  Alert,
  ActivityIndicator,
  Image,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CaretLeft,
  CaretRight,
  CalendarBlank,
  Clock,
  Car,
  CreditCard,
  QrCode,
  MapPin,
  Copy,
  Lock,
  Check,
  Motorcycle,
  Jeep,
} from 'phosphor-react-native';
import { supabase } from '../lib/supabase';
import Reanimated, { useSharedValue, useAnimatedScrollHandler } from 'react-native-reanimated';
import { ScrollBackground } from '../components/ScrollBackground';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Haptics } from '../lib/haptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TOTAL_STEPS = 6;
const PENDING_BOOKING_KEY = '@reset_pending_booking';
const resetLogo = require('../assets/reset-logo.png');

// ─── Types ───────────────────────────────────────────────────────────────────

type VehicleType = 'tradicional' | 'suv' | 'moto_comum' | 'moto_esportiva';

interface VehicleOption {
  type: VehicleType;
  name: string;
  description: string;
  icon: React.ReactNode;
}

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  duration: string;
  durationHours: number;
  description: string;
  color: string;
}

interface TimeSlot {
  time: string;
  available: boolean;
}

type PaymentMethod = 'local' | 'pix' | 'card';

interface BookingState {
  vehicleType: VehicleType | null;
  service: ServiceItem | null;
  date: Date | null;
  time: string | null;
  paymentMethod: PaymentMethod | null;
}

// ─── Service Catalog (FALLBACK — overridden by Supabase service_pricing) ─────

const SERVICE_CATALOG_FALLBACK: Record<VehicleType, ServiceItem[]> = {
  tradicional: [
    { id: 'trad_premium', name: 'Resetagem Premium', price: 550, duration: '6 horas', durationHours: 6, description: 'Pré lavagem, lavagem detalhada externa, limpeza detalhada interna, limpeza detalhada do console central, aspiração/limpeza dos tapetes/carpetes, limpeza das borrachas dos vidros, limpeza das borrachas de vedação das portas, limpeza dos trilhos dos bancos, limpeza do step e compartimento do step, aplicação de selante nos pneus e step. + remoção das rodas e limpeza detalhada por dentro das rodas, caixa de rodas e disco de freio, cristalização de pintura e descontaminação dos vidros.', color: '#fff000' },
    { id: 'trad_plus', name: 'Resetagem Detalhada Plus', price: 250, duration: '4 horas', durationHours: 4, description: 'Pré lavagem, lavagem detalhada externa, limpeza detalhada interna, limpeza detalhada do console central, aspiração/limpeza dos tapetes/carpetes, limpeza das borrachas dos vidros, limpeza das borrachas de vedação das portas, limpeza dos trilhos dos bancos, limpeza do step e compartimento do step, aplicação de selante nos pneus e step e enceramento técnico. + remoção das rodas e limpeza detalhada por dentro das rodas, caixa de rodas e disco de freio.', color: '#3b82f6' },
    { id: 'trad_detalhada', name: 'Resetagem Detalhada', price: 180, duration: '2 horas', durationHours: 2, description: 'Pré lavagem, lavagem detalhada externa, limpeza detalhada interna, limpeza detalhada do console central, aspiração/limpeza dos tapetes/carpetes, limpeza das borrachas dos vidros, limpeza das borrachas de vedação das portas, limpeza dos trilhos dos bancos, limpeza do step e compartimento do step, aplicação de selante nos pneus e step e cera líquida cristalizadora.', color: '#fff000' },
    { id: 'trad_polimento', name: 'Polimento Técnico', price: 1100, duration: '8 horas', durationHours: 8, description: 'Correção de pintura com remoção de riscos superficiais, oxidações e restauração total do brilho original do veículo.', color: '#fff000' },
    { id: 'trad_vitrificacao', name: 'Vitrificação de Pintura', price: 600, duration: '6 horas', durationHours: 6, description: 'Proteção cerâmica de alta performance contra agentes químicos, raios UV e dejetos de pássaros, com durabilidade extrema.', color: '#8b5cf6' },
    { id: 'trad_higienizacao', name: 'Higienização de Estofados', price: 400, duration: '4 horas', durationHours: 4, description: 'Limpeza profunda de bancos, teto, carpetes e painéis com extração de sujeira e eliminação de ácaros e bactérias.', color: '#fff000' },
  ],
  suv: [
    { id: 'suv_premium', name: 'Resetagem Premium', price: 650, duration: '7 horas', durationHours: 7, description: 'Pré lavagem, lavagem detalhada externa, limpeza detalhada interna, limpeza detalhada do console central, aspiração/limpeza dos tapetes/carpetes, limpeza das borrachas dos vidros, limpeza das borrachas de vedação das portas, limpeza dos trilhos dos bancos, limpeza do step e compartimento do step, aplicação de selante nos pneus e step. + remoção das rodas e limpeza detalhada por dentro das rodas, caixa de rodas e disco de freio, cristalização de pintura e descontaminação dos vidros.', color: '#fff000' },
    { id: 'suv_plus', name: 'Resetagem Detalhada Plus', price: 280, duration: '5 horas', durationHours: 5, description: 'Pré lavagem, lavagem detalhada externa, limpeza detalhada interna, limpeza detalhada do console central, aspiração/limpeza dos tapetes/carpetes, limpeza das borrachas dos vidros, limpeza das borrachas de vedação das portas, limpeza dos trilhos dos bancos, limpeza do step e compartimento do step, aplicação de selante nos pneus e step e enceramento técnico. + remoção das rodas e limpeza detalhada por dentro das rodas, caixa de rodas e disco de freio.', color: '#3b82f6' },
    { id: 'suv_detalhada', name: 'Resetagem Detalhada', price: 210, duration: '3 horas', durationHours: 3, description: 'Pré lavagem, lavagem detalhada externa, limpeza detalhada interna, limpeza detalhada do console central, aspiração/limpeza dos tapetes/carpetes, limpeza das borrachas dos vidros, limpeza das borrachas de vedação das portas, limpeza dos trilhos dos bancos, limpeza do step e compartimento do step, aplicação de selante nos pneus e step e cera líquida cristalizadora.', color: '#fff000' },
    { id: 'suv_vitrificacao', name: 'Vitrificação de Pintura', price: 750, duration: '7 horas', durationHours: 7, description: 'Proteção cerâmica de alta performance contra agentes químicos, raios UV e dejetos de pássaros, com durabilidade extrema para veículos grandes.', color: '#8b5cf6' },
    { id: 'suv_polimento', name: 'Polimento Técnico', price: 1300, duration: '10 horas', durationHours: 10, description: 'Correção de pintura com remoção de riscos superficiais, oxidações e restauração total do brilho original do veículo.', color: '#fff000' },
    { id: 'suv_higienizacao', name: 'Higienização de Estofados', price: 400, duration: '5 horas', durationHours: 5, description: 'Limpeza profunda de bancos, teto, carpetes e painéis com extração de sujeira e eliminação de ácaros e bactérias.', color: '#fff000' },
  ],
  moto_comum: [
    { id: 'moto_premium', name: 'Resetagem Premium', price: 200, duration: '3 horas', durationHours: 3, description: 'Pré lavagem, lavagem, polimento na pintura, tratamento e renovação nos plásticos, aplicação de selante nos pneus e aplicação de cera cristalizadora.', color: '#fff000' },
    { id: 'moto_completa', name: 'Resetagem Completa', price: 90, duration: '1 hora', durationHours: 1, description: 'Pré lavagem, lavagem, aplicação de cera cristalizadora, aplicação de selante nos pneus e tratamento e renovação nos plásticos.', color: '#fff000' },
  ],
  moto_esportiva: [
    { id: 'esport_premium', name: 'Resetagem Premium', price: 350, duration: '4 horas', durationHours: 4, description: 'Pré lavagem, lavagem, polimento na pintura, tratamento e renovação nos plásticos, aplicação de selante nos pneus e aplicação de cera cristalizadora.', color: '#fff000' },
    { id: 'esport_completa', name: 'Resetagem Completa', price: 120, duration: '2 horas', durationHours: 2, description: 'Pré lavagem, lavagem, aplicação de cera cristalizadora, aplicação de selante nos pneus e tratamento e renovação nos plásticos.', color: '#fff000' },
  ],
};

const VEHICLE_LABELS: Record<VehicleType, string> = {
  tradicional: 'Veículos Tradicionais',
  suv: "SUV's & Caminhonetes",
  moto_comum: 'Motos Comuns',
  moto_esportiva: 'Motos Esportivas',
};

const VEHICLE_DESCRIPTIONS: Record<VehicleType, string> = {
  tradicional: '(Hatch, sedã e utilitários)',
  suv: '(SW4, Tiggo8Pró, Amarok, Hilux, RAM...)',
  moto_comum: '(Biz, Titan, Twister..)',
  moto_esportiva: '(S1000, CBR, Ninja..)',
};

const TIME_SLOTS = [
  '08:00', '09:00', '10:00', '11:00',
  '13:00', '14:00', '15:00', '16:00', '17:00',
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCurrency(value: number): string {
  return `R$${value.toLocaleString('pt-BR')}`;
}

function formatDate(date: Date): string {
  const days = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  const months = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  return `${days[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]}`;
}

function formatDateLong(date: Date): string {
  const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  return `${days[date.getDay()]}, ${date.getDate()} de ${months[date.getMonth()]}`;
}

function getNext14Days(): Date[] {
  const days: Date[] = [];
  const today = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  return days;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// ─── Progress Bar ────────────────────────────────────────────────────────────

function ProgressBar({ step }: { step: number }) {
  return (
    <View style={styles.progressContainer}>
      {Array.from({ length: TOTAL_STEPS }, (_, i) => (
        <View key={i} style={styles.progressSegmentWrapper}>
          <View
            style={[
              styles.progressSegment,
              i < step && styles.progressSegmentActive,
            ]}
          />
          {i < step && (
            <View style={styles.progressGlow} />
          )}
        </View>
      ))}
    </View>
  );
}

// ─── SuccessCircle with Pulsing Rings & Sparkles ────────────────────────────

function SuccessCircle() {
  const rings = React.useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;
  const rotation = React.useRef(new Animated.Value(0)).current;
  const sparkles = React.useRef(
    Array.from({ length: 8 }, () => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      scale: new Animated.Value(0),
      opacity: new Animated.Value(1),
    }))
  ).current;

  useEffect(() => {
    // Pulsing rings with staggered delays
    rings.forEach((ring, i) => {
      Animated.loop(
        Animated.sequence([
          Animated.delay(300 + i * 200),
          Animated.timing(ring, {
            toValue: 1,
            duration: 2000,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      ).start();
    });

    // Continuous rotation for gradient overlay
    Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    // One-shot sparkle explosion
    Animated.parallel(
      sparkles.map((s, i) => {
        const angle = (i / 8) * Math.PI * 2;
        return Animated.sequence([
          Animated.delay(600 + i * 50),
          Animated.parallel([
            Animated.timing(s.scale, { toValue: 1, duration: 200, useNativeDriver: true }),
            Animated.timing(s.x, {
              toValue: Math.cos(angle) * 80,
              duration: 1000,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(s.y, {
              toValue: Math.sin(angle) * 80,
              duration: 1000,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(s.opacity, {
              toValue: 0,
              duration: 600,
              delay: 400,
              useNativeDriver: true,
            }),
          ]),
        ]);
      })
    ).start();
  }, []);

  const spin = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', marginBottom: 16, height: 220 }}>
      {/* Pulsing rings */}
      {rings.map((ring, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: 120 + i * 40,
            height: 120 + i * 40,
            borderRadius: (120 + i * 40) / 2,
            borderWidth: 2,
            borderColor: '#fff000',
            opacity: ring.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.8, 0.1, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }],
          }}
        />
      ))}

      {/* Main yellow circle */}
      <View
        style={{
          width: 120,
          height: 120,
          borderRadius: 60,
          backgroundColor: '#fff000',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          zIndex: 1,
          shadowColor: '#fff000',
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.8,
          shadowRadius: 30,
          elevation: 20,
        }}
      >
        {/* Rotating gradient overlay */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ rotate: spin }] },
          ]}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0.4)', 'transparent', 'rgba(255,255,255,0.2)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
        <Check size={64} weight="bold" color="#040404" />
      </View>

      {/* Sparkles */}
      {sparkles.map((s, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: '#fff000',
            opacity: s.opacity,
            transform: [
              { translateX: s.x },
              { translateY: s.y },
              { scale: s.scale },
            ],
          }}
        />
      ))}
    </View>
  );
}

// ─── AnimatedStrip (summary card top accent) ────────────────────────────────

function AnimatedStrip() {
  const translateX = React.useRef(new Animated.Value(-SCREEN_WIDTH)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(translateX, {
          toValue: SCREEN_WIDTH * 2,
          duration: 2000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.delay(1000),
        Animated.timing(translateX, { toValue: -SCREEN_WIDTH, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View style={{ height: 4, overflow: 'hidden' }}>
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          bottom: 0,
          width: SCREEN_WIDTH,
          transform: [{ translateX }],
        }}
      >
        <LinearGradient
          colors={['transparent', '#fff000', 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}

// ─── ConfirmShineButton ───────────────────────────────────────────────────────

function ConfirmShineButton({
  onPress,
  disabled,
  children,
  style,
}: {
  onPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  style?: object;
}) {
  const shineX = React.useRef(new Animated.Value(-SCREEN_WIDTH)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shineX, {
          toValue: SCREEN_WIDTH * 2,
          duration: 2000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.delay(1000),
        Animated.timing(shineX, { toValue: -SCREEN_WIDTH, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <TouchableOpacity
      style={[
        {
          backgroundColor: '#fff000',
          borderRadius: 18,
          height: 64,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          overflow: 'hidden',
          shadowColor: '#fff000',
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.7,
          shadowRadius: 20,
          elevation: 15,
        },
        style,
        disabled && { opacity: 0.6 },
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      {/* Shine sweep */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          width: SCREEN_WIDTH,
          transform: [{ translateX: shineX }],
        }}
      >
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.4)', 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
      {children}
    </TouchableOpacity>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function BookingScreen() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [booking, setBooking] = useState<BookingState>({
    vehicleType: null,
    service: null,
    date: null,
    time: null,
    paymentMethod: null,
  });
  const [bookedSlots, setBookedSlots] = useState<{ date: string; time: string }[]>([]);
  const [serviceCatalog, setServiceCatalog] = useState<Record<VehicleType, ServiceItem[]>>(SERVICE_CATALOG_FALLBACK);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serviceIndex, setServiceIndex] = useState(0);
  const [expandedDesc, setExpandedDesc] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  // Card form state (Step 6)
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [pixTimer, setPixTimer] = useState(900); // 15 minutes

  // ─── Fetch service catalog from Supabase ──────────────────────────────
  useEffect(() => {
    const fetchCatalog = async () => {
      try {
        const { data, error } = await supabase
          .from('service_pricing')
          .select('price, duration_minutes, vehicle_category, service_types!inner(name)')
          .eq('is_active', true)
          .order('price');

        if (error || !data || data.length === 0) return; // Keep fallback

        // Map DB vehicle_category to app VehicleType
        const categoryMap: Record<string, VehicleType> = {
          'tradicional': 'tradicional',
          'suv_caminhonete': 'suv',
          'moto_comum': 'moto_comum',
          'moto_esportiva': 'moto_esportiva',
        };

        // Color map for services
        const colorMap: Record<string, string> = {
          'Resetagem Premium': '#fff000',
          'Resetagem Detalhada Plus': '#3b82f6',
          'Resetagem Detalhada': '#fff000',
          'Polimento Técnico': '#fff000',
          'Vitrificação de Pintura': '#8b5cf6',
          'Higienização de Estofados': '#fff000',
          'Resetagem Premium Moto': '#fff000',
          'Resetagem Completa Moto': '#fff000',
        };

        const catalog: Record<VehicleType, ServiceItem[]> = {
          tradicional: [], suv: [], moto_comum: [], moto_esportiva: [],
        };

        for (const row of data) {
          const vehicleType = categoryMap[row.vehicle_category];
          if (!vehicleType) continue;
          const serviceName = (row as any).service_types?.name || 'Serviço';
          const hours = Math.round(row.duration_minutes / 60);
          const durationLabel = hours === 1 ? '1 hora' : `${hours} horas`;

          // Find matching fallback for description
          const fallbackService = SERVICE_CATALOG_FALLBACK[vehicleType]?.find(s => s.name === serviceName);

          catalog[vehicleType].push({
            id: `${vehicleType}_${serviceName.toLowerCase().replace(/\s+/g, '_')}`,
            name: serviceName,
            price: Number(row.price),
            duration: durationLabel,
            durationHours: hours,
            description: fallbackService?.description || `${serviceName} para ${vehicleType}`,
            color: colorMap[serviceName] || '#fff000',
          });
        }

        // Only update if we got real data for at least one category
        const hasData = Object.values(catalog).some(arr => arr.length > 0);
        if (hasData) {
          // Merge: keep fallback for categories that got no DB data
          const merged = { ...SERVICE_CATALOG_FALLBACK };
          for (const key of Object.keys(catalog) as VehicleType[]) {
            if (catalog[key].length > 0) merged[key] = catalog[key];
          }
          setServiceCatalog(merged);
          console.log('[BOOKING] Catalog loaded from Supabase:', Object.fromEntries(
            Object.entries(merged).map(([k, v]) => [k, v.length + ' services'])
          ));
        }
      } catch (err) {
        console.log('[BOOKING] Catalog fetch failed, using fallback:', err);
      }
    };
    fetchCatalog();
  }, []);

  // Scroll background tracking
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });

  // Step transition animations
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // Step 1 – vehicle card stagger anims
  const vehicleCardAnims = useRef(
    [0, 1, 2, 3].map(() => ({
      opacity: new Animated.Value(0),
      translateY: new Animated.Value(20),
      scale: new Animated.Value(1),
    }))
  ).current;

  // Step 4 – payment card stagger anims
  const paymentCardAnims = useRef(
    [0, 1, 2].map(() => ({
      opacity: new Animated.Value(0),
      translateY: new Animated.Value(20),
    }))
  ).current;

  // Step 2 – service item scale/opacity (10 slots pre-allocated)
  const serviceItemAnims = useRef(
    Array.from({ length: 10 }, (_, i) => ({
      scale: new Animated.Value(i === 0 ? 1 : 0.9),
      opacity: new Animated.Value(i === 0 ? 1 : 0.45),
    }))
  ).current;

  // Step 2 – detail card slide-up on service change
  const detailCardAnim = useRef({
    opacity: new Animated.Value(1),
    translateY: new Animated.Value(0),
  }).current;

  // ─── Restore pending booking ────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const pending = await AsyncStorage.getItem(PENDING_BOOKING_KEY);
        if (pending) {
          const parsed = JSON.parse(pending);
          setBooking({
            vehicleType: parsed.vehicleType || null,
            service: parsed.service || null,
            date: parsed.date ? new Date(parsed.date) : null,
            time: parsed.time || null,
            paymentMethod: parsed.paymentMethod || null,
          });
          if (parsed.step) setCurrentStep(parsed.step);
          await AsyncStorage.removeItem(PENDING_BOOKING_KEY);
        }
      } catch {}
    })();
  }, []);

  // ─── Fetch booked slots ────────────────────────────────────────────────
  useEffect(() => {
    fetchBookedSlots();
  }, []);

  const fetchBookedSlots = async () => {
    try {
      const { data } = await supabase
        .from('appointments')
        .select('appointment_date, appointment_time')
        .eq('status', 'pending');
      if (data) {
        setBookedSlots(data.map((d: any) => ({
          date: d.appointment_date,
          time: d.appointment_time,
        })));
      }
    } catch {}
  };

  // ─── PIX timer ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (currentStep === 6 && booking.paymentMethod === 'pix') {
      const interval = setInterval(() => {
        setPixTimer(prev => {
          if (prev <= 0) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [currentStep, booking.paymentMethod]);

  // ─── Step 1 vehicle card stagger ─────────────────────────────────────────
  useEffect(() => {
    if (currentStep === 1) {
      vehicleCardAnims.forEach((anim) => {
        anim.opacity.setValue(0);
        anim.translateY.setValue(20);
      });
      vehicleCardAnims.forEach((anim, i) => {
        Animated.parallel([
          Animated.timing(anim.opacity, {
            toValue: 1, duration: 350, delay: i * 60,
            useNativeDriver: true, easing: Easing.out(Easing.cubic),
          }),
          Animated.timing(anim.translateY, {
            toValue: 0, duration: 350, delay: i * 60,
            useNativeDriver: true, easing: Easing.out(Easing.cubic),
          }),
        ]).start();
      });
    }
  }, [currentStep]);

  // ─── Step 4 payment card stagger ─────────────────────────────────────────
  useEffect(() => {
    if (currentStep === 4) {
      paymentCardAnims.forEach((anim) => {
        anim.opacity.setValue(0);
        anim.translateY.setValue(20);
      });
      paymentCardAnims.forEach((anim, i) => {
        Animated.parallel([
          Animated.timing(anim.opacity, {
            toValue: 1, duration: 350, delay: i * 100,
            useNativeDriver: true, easing: Easing.out(Easing.cubic),
          }),
          Animated.timing(anim.translateY, {
            toValue: 0, duration: 350, delay: i * 100,
            useNativeDriver: true, easing: Easing.out(Easing.cubic),
          }),
        ]).start();
      });
    }
  }, [currentStep]);

  // ─── Step 2: service item scale/opacity + detail card slide-up ──────────
  useEffect(() => {
    if (currentStep !== 2 || !booking.vehicleType) return;
    const services = serviceCatalog[booking.vehicleType];
    // Animate each carousel item
    services.forEach((_, i) => {
      const anim = serviceItemAnims[i];
      if (!anim) return;
      const isActive = i === serviceIndex;
      Animated.parallel([
        Animated.timing(anim.scale, {
          toValue: isActive ? 1 : 0.9,
          duration: 220,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
        Animated.timing(anim.opacity, {
          toValue: isActive ? 1 : 0.45,
          duration: 220,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
      ]).start();
    });
    // Slide up the detail card
    detailCardAnim.opacity.setValue(0);
    detailCardAnim.translateY.setValue(28);
    Animated.parallel([
      Animated.timing(detailCardAnim.opacity, {
        toValue: 1, duration: 320,
        useNativeDriver: true, easing: Easing.out(Easing.cubic),
      }),
      Animated.timing(detailCardAnim.translateY, {
        toValue: 0, duration: 320,
        useNativeDriver: true, easing: Easing.out(Easing.cubic),
      }),
    ]).start();
  }, [currentStep, serviceIndex, booking.vehicleType]);

  // ─── Navigation ────────────────────────────────────────────────────────
  const animateTransition = useCallback((direction: 'forward' | 'back', callback: () => void) => {
    const slideOut = direction === 'forward' ? -40 : 40;
    const slideIn = direction === 'forward' ? 40 : -40;
    // Phase 1: fade + slide + subtle scale down (exit)
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
        easing: Easing.in(Easing.cubic),
      }),
      Animated.timing(slideAnim, {
        toValue: slideOut,
        duration: 160,
        useNativeDriver: true,
        easing: Easing.in(Easing.cubic),
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.96,
        duration: 160,
        useNativeDriver: true,
        easing: Easing.in(Easing.cubic),
      }),
    ]).start(() => {
      callback();
      scaleAnim.setValue(0.96);
      slideAnim.setValue(slideIn);
      fadeAnim.setValue(0);
      // Phase 2: spring entrance
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          stiffness: 280,
          damping: 28,
          mass: 0.8,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          stiffness: 280,
          damping: 28,
          mass: 0.8,
        }),
      ]).start();
    });
  }, [fadeAnim, slideAnim, scaleAnim]);

  const goNext = useCallback(() => {
    if (currentStep < TOTAL_STEPS) {
      animateTransition('forward', () => setCurrentStep(s => s + 1));
    }
  }, [currentStep, animateTransition]);

  const goBack = useCallback(() => {
    if (currentStep > 1) {
      animateTransition('back', () => setCurrentStep(s => s - 1));
    } else {
      router.replace('/');
    }
  }, [currentStep, animateTransition, router]);

  // ─── Handlers ──────────────────────────────────────────────────────────
  const selectVehicle = (type: VehicleType) => {
    setBooking(prev => ({ ...prev, vehicleType: type, service: null }));
    setServiceIndex(0);
    goNext();
  };

  const selectService = (service: ServiceItem) => {
    setBooking(prev => ({ ...prev, service }));
    goNext();
  };

  const selectDate = (date: Date) => {
    setBooking(prev => ({ ...prev, date, time: null }));
  };

  const selectTime = (time: string) => {
    setBooking(prev => ({ ...prev, time }));
    goNext();
  };

  const selectPayment = (method: PaymentMethod) => {
    setBooking(prev => ({ ...prev, paymentMethod: method }));
    goNext();
  };

  const isSlotBooked = (date: Date, time: string): boolean => {
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return bookedSlots.some(s => s.date === dateStr && s.time === time);
  };

  // ─── Submit Booking ────────────────────────────────────────────────────
  const confirmBooking = async () => {
    console.log('[BOOKING] confirmBooking called', { service: !!booking.service, date: !!booking.date, time: booking.time, payment: booking.paymentMethod });
    if (!booking.service || !booking.date || !booking.time || !booking.paymentMethod) {
      console.log('[BOOKING] Guard failed - missing data');
      Alert.alert('Erro', 'Dados incompletos. Volte e preencha todos os campos.');
      return;
    }

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      console.log('[BOOKING] User:', user?.id, user?.email);

      if (!user) {
        // Save pending booking and redirect to login
        await AsyncStorage.setItem(PENDING_BOOKING_KEY, JSON.stringify({
          vehicleType: booking.vehicleType,
          service: booking.service,
          date: booking.date.toISOString(),
          time: booking.time,
          paymentMethod: booking.paymentMethod,
          step: 5,
        }));
        setSubmitting(false);
        router.push('/login');
        return;
      }

      // Get client_id
      const { data: clientData } = await supabase
        .from('clients')
        .select('id, owner_id')
        .eq('user_id', user.id)
        .single();

      console.log('[BOOKING] Client data:', clientData);
      if (!clientData) {
        Alert.alert('Erro', 'Perfil de cliente não encontrado. Verifique seu cadastro.');
        return;
      }

      const dateStr = `${booking.date.getFullYear()}-${String(booking.date.getMonth() + 1).padStart(2, '0')}-${String(booking.date.getDate()).padStart(2, '0')}`;

      const { error } = await supabase.from('appointments').insert({
        client_id: clientData.id,
        owner_id: clientData.owner_id,
        service_type: booking.service.name,
        vehicle_type: booking.vehicleType,
        estimated_value: booking.service.price,
        appointment_date: dateStr,
        appointment_time: booking.time,
        payment_method: booking.paymentMethod,
        status: 'pending',
      });

      console.log('[BOOKING] Insert result, error:', error);
      if (error) throw error;

      if (booking.paymentMethod === 'local') {
        Alert.alert(
          'Agendamento Confirmado!',
          'Seu agendamento foi realizado com sucesso. Pagamento será feito no local.',
          [{ text: 'OK', onPress: () => router.push('/') }]
        );
      } else {
        goNext(); // Go to Step 6 (Payment Checkout)
      }
    } catch (err: any) {
      Alert.alert('Erro', err.message || 'Erro ao confirmar agendamento.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Icon Maps ──────────────────────────────────────────────────────────
  const VEHICLE_ICONS: Record<VehicleType, any> = {
    tradicional: require('../assets/icons/car-wash.png'),
    suv: require('../assets/icons/suv.png'),
    moto_comum: require('../assets/icons/moped.png'),
    moto_esportiva: require('../assets/icons/motorcycle.png'),
  };

  const SERVICE_ICONS: Record<string, any> = {
    // Tradicional
    trad_premium:      require('../assets/icons/car-wash.png'),
    trad_plus:         require('../assets/icons/car-wash.png'),
    trad_detalhada:    require('../assets/icons/car-wash.png'),
    trad_polimento:    require('../assets/icons/car-polish.png'),
    trad_vitrificacao: require('../assets/icons/glass-coating.png'),
    trad_higienizacao: require('../assets/icons/car-seat-clean.png'),
    // SUV
    suv_premium:       require('../assets/icons/suv-wash.png'),
    suv_plus:          require('../assets/icons/suv-wash.png'),
    suv_detalhada:     require('../assets/icons/suv-wash.png'),
    suv_polimento:     require('../assets/icons/suv-polish.png'),
    suv_vitrificacao:  require('../assets/icons/glass-coating.png'),
    suv_higienizacao:  require('../assets/icons/car-seat-clean.png'),
    // Moto Comum
    moto_premium:      require('../assets/icons/moped-wash.png'),
    moto_completa:     require('../assets/icons/moped.png'),
    // Moto Esportiva
    esport_premium:    require('../assets/icons/motorcycle-wash.png'),
    esport_completa:   require('../assets/icons/motorcycle.png'),
  };

  const renderVehicleIcon = (type: VehicleType, size: number = 36) => {
    // "tradicional" uses Phosphor Car icon (matching figma design)
    if (type === 'tradicional') {
      return <Car size={size} weight="fill" color="#fff000" />;
    }
    return (
      <Image
        source={VEHICLE_ICONS[type]}
        style={{ width: size, height: size, tintColor: '#fff000' }}
        resizeMode="contain"
      />
    );
  };

  // ─── STEP 1: Vehicle Selection ─────────────────────────────────────────
  const renderStep1 = () => {
    const vehicles: VehicleOption[] = [
      { type: 'tradicional', name: 'Veículos Tradicionais', description: '(Hatch, sedã e utilitários)', icon: renderVehicleIcon('tradicional', 32) },
      { type: 'suv', name: "SUV's & Caminhonetes", description: '(SW4, Tiggo8Pró, Amarok, Hilux, RAM...)', icon: renderVehicleIcon('suv', 32) },
      { type: 'moto_comum', name: 'Motos Comuns', description: '(Biz, Titan, Twister..)', icon: renderVehicleIcon('moto_comum', 32) },
      { type: 'moto_esportiva', name: 'Motos Esportivas', description: '(S1000, CBR, Ninja..)', icon: renderVehicleIcon('moto_esportiva', 32) },
    ];

    return (
      <View style={styles.stepContainer}>
        <Text style={styles.stepLabel}>SELECIONE SEU VEÍCULO</Text>
        <View style={styles.vehicleGrid}>
          {vehicles.map((v, i) => {
            const anim = vehicleCardAnims[i];
            return (
              <Animated.View
                key={v.type}
                style={{
                  opacity: anim.opacity,
                  transform: [
                    { translateY: anim.translateY },
                    { scale: anim.scale },
                  ],
                  width: (SCREEN_WIDTH - 48 - 16) / 2,
                }}
              >
                <TouchableOpacity
                  style={[
                    styles.vehicleCard,
                    booking.vehicleType === v.type && styles.vehicleCardActive,
                  ]}
                  onPress={() => selectVehicle(v.type)}
                  onPressIn={() => Animated.spring(anim.scale, { toValue: 0.95, useNativeDriver: true, speed: 50 }).start()}
                  onPressOut={() => Animated.spring(anim.scale, { toValue: 1, useNativeDriver: true, speed: 30 }).start()}
                  activeOpacity={0.9}
                >
                  <View style={styles.vehicleIconCircle}>
                    {v.icon}
                  </View>
                  <Text style={styles.vehicleName}>{v.name}</Text>
                  <Text style={styles.vehicleDesc}>{v.description}</Text>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>
      </View>
    );
  };

  // ─── STEP 2: Service Selection ─────────────────────────────────────────
  const renderStep2 = () => {
    if (!booking.vehicleType) return null;
    const services = serviceCatalog[booking.vehicleType];
    const currentService = services[serviceIndex];

    return (
      <View style={styles.stepContainer}>
        {/* Vehicle badge */}
        <View style={styles.vehicleBadge}>
          <View style={styles.vehicleBadgeIcon}>
            {renderVehicleIcon(booking.vehicleType, 22)}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.vehicleBadgeLabel}>VEÍCULO SELECIONADO</Text>
            <Text style={styles.vehicleBadgeName}>{VEHICLE_LABELS[booking.vehicleType]}</Text>
          </View>
          <TouchableOpacity onPress={() => animateTransition('back', () => setCurrentStep(1))}>
            <Text style={styles.vehicleBadgeChange}>ALTERAR</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.stepLabel, { marginTop: 24, marginBottom: 16 }]}>ESCOLHA A RESETAGEM</Text>

        {/* Service cards — horizontal scroll */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}
          style={{ marginBottom: 8 }}
        >
          {services.map((svc, idx) => {
            const isActive = serviceIndex === idx;
            const anim = serviceItemAnims[idx];
            return (
              <Animated.View
                key={svc.id}
                style={{ transform: [{ scale: anim.scale }], opacity: anim.opacity }}
              >
                <TouchableOpacity
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync();
                    setServiceIndex(idx);
                    setExpandedDesc(false);
                  }}
                  activeOpacity={0.85}
                  style={[styles.serviceCard, isActive && styles.serviceCardActive]}
                >
                  {isActive && (
                    <LinearGradient
                      colors={['rgba(255,240,0,0.12)', 'rgba(255,240,0,0.03)']}
                      style={StyleSheet.absoluteFillObject}
                    />
                  )}
                  <View style={styles.serviceCardIconBox}>
                    <Image
                      source={SERVICE_ICONS[svc.id] ?? VEHICLE_ICONS[booking.vehicleType]}
                      style={{
                        width: 36,
                        height: 36,
                        tintColor: '#fff000',
                        opacity: isActive ? 1 : 0.45,
                      }}
                      resizeMode="contain"
                    />
                  </View>
                  <Text style={[styles.serviceCardName, { opacity: isActive ? 1 : 0.4, color: isActive ? '#ffffff' : '#a1a1aa' }]} numberOfLines={2}>
                    {svc.name.replace('Resetagem ', '').replace('Vitrificação de ', '').replace('Higienização de ', '')}
                  </Text>
                  <Text style={[styles.serviceCardPrice, { opacity: isActive ? 1 : 0.35, color: isActive ? '#fff000' : '#ffffff' }]}>
                    R$ {svc.price.toLocaleString('pt-BR')}
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </ScrollView>

        {/* Dots */}
        <View style={styles.dotsContainer}>
          {services.map((_, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => { setServiceIndex(i); setExpandedDesc(false); }}
              style={[styles.dot, i === serviceIndex && styles.dotActive]}
            />
          ))}
        </View>

        {/* Detail Card */}
        {currentService && (
          <Animated.View style={[styles.detailCard, {
            opacity: detailCardAnim.opacity,
            transform: [{ translateY: detailCardAnim.translateY }],
          }]}>
            {/* Solid dark bg */}
            <LinearGradient
              colors={['#111111', '#0a0a0a']}
              style={StyleSheet.absoluteFillObject}
            />
            {/* Corner glow — service accent color */}
            <LinearGradient
              colors={['rgba(255,240,0,0.07)', 'rgba(255,240,0,0)']}
              start={{ x: 1, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ position: 'absolute', top: -40, right: -40, width: 200, height: 200, borderRadius: 100 }}
              pointerEvents="none"
            />
            {/* Yellow left accent bar */}
            <View style={styles.detailCardAccentBar} />

            <View style={styles.detailCardContent}>
              {/* Header: name + price badge */}
              <View style={styles.detailCardHeader}>
                <Text style={styles.detailCardTitle} numberOfLines={2}>
                  {currentService.name}
                </Text>
                <View style={styles.detailCardPriceBadge}>
                  <Text style={styles.detailCardPriceLabel}>R$</Text>
                  <Text style={styles.detailCardPrice}>
                    {currentService.price.toLocaleString('pt-BR')}
                  </Text>
                </View>
              </View>

              {/* Divider */}
              <View style={styles.detailCardDivider} />

              {/* Description */}
              <Text style={styles.detailCardDesc} numberOfLines={expandedDesc ? undefined : 3}>
                {currentService.description}
              </Text>
              {currentService.description.length > 80 && (
                <TouchableOpacity onPress={() => setExpandedDesc(!expandedDesc)}>
                  <Text style={styles.detailCardSeeMore}>
                    {expandedDesc ? 'Ver menos' : 'Ver tudo'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Footer: duration + CTA */}
              <View style={styles.detailCardFooter}>
                <View style={styles.durationTag}>
                  <Clock size={14} weight="fill" color="#fff000" />
                  <Text style={styles.durationTagText}>{currentService.duration}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.selectServiceButton, { overflow: 'hidden' }]}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    selectService(currentService);
                  }}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#ffff44', '#fff000', '#e6d800']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                  />
                  <Text style={styles.selectServiceButtonText}>SELECIONAR</Text>
                  <CaretRight size={18} color="#040404" weight="bold" />
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        )}
      </View>
    );
  };

  // ─── STEP 3: Date & Time ───────────────────────────────────────────────
  const renderStep3 = () => {
    const days = getNext14Days();

    return (
      <View style={styles.stepContainer}>
        {/* Service summary badge */}
        {booking.service && (
          <View style={styles.serviceSummaryBadge}>
            <View style={[styles.serviceSummaryIcon, { backgroundColor: booking.service.color + '15' }]}>
              <Car size={20} color={booking.service.color} weight="fill" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.serviceSummaryName}>{booking.service.name}</Text>
              <Text style={styles.serviceSummaryDuration}>Duração aproximada: {booking.service.duration}</Text>
            </View>
            <Text style={styles.serviceSummaryPrice}>
              R$ {booking.service.price.toLocaleString('pt-BR')}
            </Text>
          </View>
        )}

        <Text style={styles.stepLabel}>ESCOLHA DATA E HORÁRIO</Text>

        {/* Date label */}
        <View style={styles.dateLabelRow}>
          <CalendarBlank size={16} weight="fill" color="#fff000" />
          <Text style={styles.dateLabelText}>Data</Text>
        </View>

        {/* Date picker - 7-column grid */}
        <View style={styles.dateGrid}>
          {days.slice(0, 14).map((day, i) => {
            const isSelected = booking.date && isSameDay(booking.date, day);
            const dayNames = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
            const isSunday = day.getDay() === 0;
            const now = new Date();
            const isToday = day.toDateString() === now.toDateString();
            const nowMinutes = now.getHours() * 60 + now.getMinutes() + 60;
            const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
            const allBooked = TIME_SLOTS.every(t => {
              if (isSlotBooked(day, t)) return true;
              if (isToday) {
                const [h, m] = t.split(':').map(Number);
                return (h * 60 + m) <= nowMinutes;
              }
              return false;
            });
            const isDisabled = isSunday || allBooked;

            return (
              <TouchableOpacity
                key={i}
                style={[
                  styles.dateCell,
                  isSelected && !isDisabled && styles.dateCellActive,
                  isDisabled && styles.dateCellDisabled,
                ]}
                onPress={() => !isDisabled && selectDate(day)}
                activeOpacity={isDisabled ? 1 : 0.7}
                disabled={isDisabled}
              >
                <Text style={[
                  styles.dateCellDay,
                  isSelected && !isDisabled && { color: '#040404' },
                  isDisabled && { color: '#3f3f46' },
                ]}>
                  {dayNames[day.getDay()]}
                </Text>
                <Text style={[
                  styles.dateCellNumber,
                  isSelected && !isDisabled && { color: '#040404' },
                  isDisabled && { color: '#3f3f46' },
                ]}>
                  {day.getDate()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Time slots */}
        {booking.date && (
          <View style={styles.timeSection}>
            <View style={styles.dateLabelRow}>
              <Clock size={16} weight="fill" color="#fff000" />
              <Text style={styles.dateLabelText}>Horário</Text>
            </View>
            <View style={styles.timeGrid}>
              {TIME_SLOTS.map((time) => {
                const booked = isSlotBooked(booking.date!, time);
                const isSelected = booking.time === time;

                // Block past times today
                const now = new Date();
                const isToday = booking.date!.toDateString() === now.toDateString();
                const [slotH, slotM] = time.split(':').map(Number);
                const slotMinutes = slotH * 60 + slotM;
                const nowMinutes = now.getHours() * 60 + now.getMinutes() + 60;
                const isPast = isToday && slotMinutes <= nowMinutes;
                const isDisabled = booked || isPast;

                return (
                  <TouchableOpacity
                    key={time}
                    style={[
                      styles.timeSlot,
                      isSelected && !isDisabled && styles.timeSlotActive,
                      isDisabled && styles.timeSlotBooked,
                    ]}
                    onPress={() => !isDisabled && selectTime(time)}
                    activeOpacity={isDisabled ? 1 : 0.7}
                    disabled={isDisabled}
                  >
                    <Text
                      style={[
                        styles.timeSlotText,
                        isSelected && !isDisabled && styles.timeSlotTextActive,
                        isDisabled && styles.timeSlotTextBooked,
                      ]}
                    >
                      {time}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </View>
    );
  };

  // ─── STEP 4: Payment Method ────────────────────────────────────────────
  const renderStep4 = () => {
    // Summary badge for date/service
    const dateSummary = booking.date
      ? booking.date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
      : '';

    const options: { method: PaymentMethod; name: string; description: string; color: string; icon: React.ReactNode; badge?: string }[] = [
      {
        method: 'local',
        name: 'Pagar Presencial',
        description: 'Pague no local ao retirar',
        color: '#fff000',
        icon: <MapPin size={24} color="#fff000" weight="fill" />,
      },
      {
        method: 'pix',
        name: 'PIX pelo App',
        description: 'Pague agora via PIX',
        color: '#32bcad',
        icon: <QrCode size={24} color="#32bcad" weight="fill" />,
        badge: 'Pagar agora',
      },
      {
        method: 'card',
        name: 'Cartao pelo App',
        description: 'Pague agora com cartao',
        color: '#3b82f6',
        icon: <CreditCard size={24} color="#3b82f6" weight="fill" />,
        badge: 'Pagar agora',
      },
    ];

    return (
      <View style={styles.stepContainer}>
        {/* Date/Service summary */}
        <View style={styles.paymentSummaryBadge}>
          <View style={styles.paymentSummaryLeft}>
            <View style={styles.paymentSummaryIconCircle}>
              <CalendarBlank size={20} weight="fill" color="#fff000" />
            </View>
            <View>
              <Text style={styles.paymentSummaryTitle}>
                {dateSummary} às {booking.time}
              </Text>
              <Text style={styles.paymentSummarySubtitle}>{booking.service?.name}</Text>
            </View>
          </View>
          <Text style={styles.paymentSummaryPrice}>
            R$ {booking.service?.price.toLocaleString('pt-BR')}
          </Text>
        </View>

        <Text style={styles.paymentQuestionHeader}>Como deseja pagar?</Text>
        <Text style={styles.stepLabel}>FORMA DE PAGAMENTO</Text>

        <View style={styles.paymentOptions}>
          {options.map((opt, i) => {
            const anim = paymentCardAnims[i];
            return (
              <Animated.View
                key={opt.method}
                style={{
                  opacity: anim.opacity,
                  transform: [{ translateY: anim.translateY }],
                }}
              >
                <TouchableOpacity
                  style={[
                    styles.paymentCard,
                    booking.paymentMethod === opt.method && { borderColor: opt.color, borderWidth: 2 },
                  ]}
                  onPress={() => selectPayment(opt.method)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.paymentIconCircle, { backgroundColor: opt.color + '15' }]}>
                    {opt.icon}
                  </View>
                  <View style={styles.paymentInfo}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={styles.paymentName}>{opt.name}</Text>
                      {opt.badge && (
                        <View style={[styles.paymentBadge, { backgroundColor: opt.color + '20', borderColor: opt.color + '40' }]}>
                          <Text style={[styles.paymentBadgeText, { color: opt.color }]}>{opt.badge}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.paymentDesc}>{opt.description}</Text>
                  </View>
                  <CaretRight size={20} color="#52525b" />
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>
      </View>
    );
  };

  // ─── STEP 5: Confirmation ──────────────────────────────────────────────
  const renderStep5 = () => {
    const paymentLabels: Record<PaymentMethod, string> = {
      local: 'Pagar Presencial',
      pix: 'PIX pelo App',
      card: 'Cartao pelo App',
    };

    const paymentColors: Record<PaymentMethod, string> = {
      local: '#fff000',
      pix: '#32bcad',
      card: '#3b82f6',
    };

    const dateSummaryShort = booking.date
      ? booking.date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
      : '-';
    const dateSummaryYear = booking.date
      ? booking.date.toLocaleDateString('pt-BR', { year: 'numeric' })
      : '';

    return (
      <View style={styles.stepContainer}>
        <Text style={styles.stepLabel}>CONFIRMAR AGENDAMENTO</Text>

        {/* Success circle with pulsing rings + sparkles */}
        <SuccessCircle />

        {/* Success message */}
        <View style={styles.successMessage}>
          <Text style={styles.successTitle}>Quase lá!</Text>
          <Text style={styles.successSubtitle}>Confirme os detalhes do seu agendamento</Text>
        </View>

        {/* Summary card - enhanced */}
        <LinearGradient
          colors={['#111111', '#060606']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.summaryCard}
        >
          {/* Animated yellow sweep strip */}
          <AnimatedStrip />

          <View style={styles.summaryContent}>
            {/* Service */}
            <View style={styles.summarySection}>
              <View style={styles.summarySectionHeader}>
                <Text style={styles.summarySectionDiamond}>◆</Text>
                <Text style={styles.summarySectionLabel}>Resetagem Selecionada</Text>
              </View>
              <View style={styles.summarySectionRow}>
                <View style={[styles.summarySectionIcon, { backgroundColor: (booking.service?.color || '#fff000') + '15' }]}>
                  <Car size={28} color={booking.service?.color || '#fff000'} weight="fill" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summarySectionTitle}>{booking.service?.name || '-'}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Clock size={12} color="#a1a1aa" />
                    <Text style={styles.summarySectionMeta}>Duração: {booking.service?.duration || '-'}</Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.summaryDivider} />

            {/* Vehicle */}
            <View style={styles.summarySection}>
              <View style={styles.summarySectionHeader}>
                <Text style={styles.summarySectionDiamond}>◆</Text>
                <Text style={styles.summarySectionLabel}>Veículo Selecionado</Text>
              </View>
              <View style={styles.summarySectionRow}>
                <View style={styles.summaryVehicleIcon}>
                  {booking.vehicleType && renderVehicleIcon(booking.vehicleType, 24)}
                </View>
                <View>
                  <Text style={styles.summarySectionTitle}>
                    {booking.vehicleType ? VEHICLE_LABELS[booking.vehicleType] : '-'}
                  </Text>
                  <Text style={styles.summarySectionMeta}>
                    {booking.vehicleType ? VEHICLE_DESCRIPTIONS[booking.vehicleType] : ''}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.summaryDivider} />

            {/* Date & Time - two columns */}
            <View style={styles.summaryDateTimeRow}>
              <View style={styles.summaryDateBox}>
                <View style={styles.summaryDateBoxHeader}>
                  <CalendarBlank size={12} color="#fff000" />
                  <Text style={styles.summaryDateBoxLabel}>Data</Text>
                </View>
                <Text style={styles.summaryDateBoxValue}>{dateSummaryShort}</Text>
                <Text style={styles.summaryDateBoxYear}>{dateSummaryYear}</Text>
              </View>
              <View style={styles.summaryTimeBox}>
                <View style={styles.summaryDateBoxHeader}>
                  <Clock size={12} color="#fff000" />
                  <Text style={styles.summaryDateBoxLabel}>Horário</Text>
                </View>
                <Text style={styles.summaryTimeBoxValue}>{booking.time || '-'}</Text>
              </View>
            </View>

            <View style={styles.summaryDivider} />

            {/* Price & Payment */}
            <View style={styles.summaryPriceRow}>
              <View>
                <Text style={styles.summaryPriceLabel}>Valor total do serviço</Text>
                <Text style={styles.summaryPriceValue}>
                  R$ {booking.service?.price.toLocaleString('pt-BR') || '-'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.summaryPaymentLabel}>Forma de pagamento</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {booking.paymentMethod === 'local' && <MapPin size={12} color="#fff000" />}
                  {booking.paymentMethod === 'pix' && <QrCode size={12} color="#32bcad" />}
                  {booking.paymentMethod === 'card' && <CreditCard size={12} color="#3b82f6" />}
                  <Text style={styles.summaryPaymentValue}>
                    {booking.paymentMethod ? paymentLabels[booking.paymentMethod] : '-'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </LinearGradient>

        <TouchableOpacity
          style={{
            backgroundColor: '#fff000',
            borderRadius: 18,
            height: 64,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#fff000',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.7,
            shadowRadius: 20,
            elevation: 15,
            opacity: submitting ? 0.6 : 1,
          }}
          onPress={confirmBooking}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color="#040404" />
          ) : (
            <Text style={styles.confirmButtonText}>CONFIRMAR AGENDAMENTO</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.confirmNote}>
          ◉  Você receberá confirmação por SMS e e-mail
        </Text>
      </View>
    );
  };

  // ─── STEP 6: Payment Checkout ──────────────────────────────────────────
  const renderStep6 = () => {
    if (booking.paymentMethod === 'pix') {
      const minutes = Math.floor(pixTimer / 60);
      const seconds = pixTimer % 60;

      return (
        <View style={styles.stepContainer}>
          {/* Header icon */}
          <View style={styles.checkoutHeader}>
            <View style={[styles.checkoutHeaderIcon, { backgroundColor: 'rgba(50,188,173,0.1)' }]}>
              <QrCode size={32} color="#32bcad" />
            </View>
            <Text style={styles.checkoutTitle}>Checkout PIX</Text>
            <Text style={styles.checkoutSubtitle}>Escaneie o QR Code ou copie a chave abaixo</Text>
          </View>

          {/* QR Code Placeholder */}
          <View style={styles.qrContainer}>
            <View style={styles.qrPlaceholder}>
              <QrCode size={120} color="#32bcad" weight="regular" />
              <Text style={styles.qrText}>QR Code PIX</Text>
            </View>
          </View>

          {/* Copy PIX code button */}
          <TouchableOpacity
            style={styles.copyPixButton}
            onPress={() => {
              Alert.alert('Copiado!', 'Código PIX copiado para a área de transferência.');
            }}
            activeOpacity={0.7}
          >
            <Copy size={16} color="#32bcad" />
            <Text style={styles.copyPixButtonText}>COPIAR CÓDIGO PIX</Text>
          </TouchableOpacity>

          {/* Timer + Amount card */}
          <View style={styles.pixInfoCard}>
            <View style={styles.pixInfoLeft}>
              <View style={styles.pixInfoIconCircle}>
                <Clock size={20} weight="fill" color="#fff000" />
              </View>
              <View>
                <Text style={styles.pixInfoLabel}>Expira em</Text>
                <Text style={[styles.pixInfoTimer, pixTimer < 120 && { color: '#ef4444' }]}>
                  {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
                </Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.pixInfoLabel}>Total</Text>
              <Text style={styles.pixInfoAmount}>
                R$ {booking.service?.price.toLocaleString('pt-BR') || '-'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.confirmButton}
            onPress={() => {
              Alert.alert('Sucesso!', 'Pagamento PIX confirmado. Seu agendamento está ativo!', [
                { text: 'OK', onPress: () => router.push('/') },
              ]);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.confirmButtonText}>JÁ REALIZEI O PAGAMENTO</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // Card payment
    return (
      <View style={styles.stepContainer}>
        {/* Header icon */}
        <View style={styles.checkoutHeader}>
          <View style={[styles.checkoutHeaderIcon, { backgroundColor: 'rgba(59,130,246,0.1)' }]}>
            <CreditCard size={32} color="#3b82f6" />
          </View>
          <Text style={styles.checkoutTitle}>Checkout Cartão</Text>
          <Text style={styles.checkoutSubtitle}>Insira os detalhes do seu cartão</Text>
        </View>

        {/* Visual Card */}
        <View style={styles.visualCard}>
          <View style={styles.visualCardChip} />
          <Text style={styles.visualCardNumber}>•••• •••• •••• 4521</Text>
          <View style={styles.visualCardBottom}>
            <View>
              <Text style={styles.visualCardLabel}>Titular</Text>
              <Text style={styles.visualCardValue}>NOME NO CARTÃO</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.visualCardLabel}>Validade</Text>
              <Text style={styles.visualCardValue}>MM/AA</Text>
            </View>
          </View>
        </View>

        {/* Card form inputs */}
        <View style={styles.cardFormInputs}>
          <View style={styles.inputGroup}>
            <TextInput
              style={styles.textInput}
              placeholder="Número do Cartão"
              placeholderTextColor="#52525b"
              keyboardType="numeric"
              maxLength={19}
              value={cardNumber}
              onChangeText={(text) => {
                const cleaned = text.replace(/\D/g, '');
                const formatted = cleaned.replace(/(\d{4})(?=\d)/g, '$1 ');
                setCardNumber(formatted);
              }}
            />
          </View>

          <View style={styles.inputGroup}>
            <TextInput
              style={styles.textInput}
              placeholder="Nome impresso no Cartão"
              placeholderTextColor="#52525b"
            />
          </View>

          <View style={styles.inputRow}>
            <View style={[styles.inputGroup, { flex: 1, marginRight: 12 }]}>
              <TextInput
                style={styles.textInput}
                placeholder="Validade (MM/AA)"
                placeholderTextColor="#52525b"
                keyboardType="numeric"
                maxLength={5}
                value={cardExpiry}
                onChangeText={(text) => {
                  const cleaned = text.replace(/\D/g, '');
                  if (cleaned.length >= 2) {
                    setCardExpiry(cleaned.slice(0, 2) + '/' + cleaned.slice(2, 4));
                  } else {
                    setCardExpiry(cleaned);
                  }
                }}
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <TextInput
                style={styles.textInput}
                placeholder="CVV"
                placeholderTextColor="#52525b"
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
                value={cardCvv}
                onChangeText={setCardCvv}
              />
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.confirmButton,
            (!cardNumber || !cardExpiry || !cardCvv) && { opacity: 0.5 },
          ]}
          onPress={() => {
            if (!cardNumber || !cardExpiry || !cardCvv) return;
            Alert.alert('Sucesso!', 'Pagamento aprovado. Seu agendamento está confirmado!', [
              { text: 'OK', onPress: () => router.push('/') },
            ]);
          }}
          disabled={!cardNumber || !cardExpiry || !cardCvv}
          activeOpacity={0.8}
        >
          <Text style={styles.confirmButtonText}>
            PAGAR R$ {booking.service?.price.toLocaleString('pt-BR') || '-'}
          </Text>
        </TouchableOpacity>

        <View style={styles.securePaymentNote}>
          <Lock size={12} color="#52525b" />
          <Text style={styles.securePaymentText}>Pagamento processado em ambiente seguro SSL</Text>
        </View>
      </View>
    );
  };

  // ─── Render Current Step ───────────────────────────────────────────────
  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1: return renderStep1();
      case 2: return renderStep2();
      case 3: return renderStep3();
      case 4: return renderStep4();
      case 5: return renderStep5();
      case 6: return renderStep6();
      default: return null;
    }
  };

  // ─── Main Render ───────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} />

      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={goBack}>
            <CaretLeft size={24} color="#f4f4f5" weight="bold" />
          </TouchableOpacity>

          <View style={styles.logoCircle}>
            <Image source={resetLogo} style={styles.logoImage} resizeMode="cover" />
          </View>

          <View style={{ width: 44 }} />
        </View>

        <Text style={styles.headerTitle}>Agendar Resetagem</Text>

        <ProgressBar step={currentStep} />

        {/* Content */}
        <Reanimated.ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onScroll={scrollHandler}
          scrollEventThrottle={16}
        >
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [
                { translateX: slideAnim },
                { scale: scaleAnim },
              ],
            }}
          >
            {renderCurrentStep()}
          </Animated.View>
        </Reanimated.ScrollView>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0c0c0c',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  logoCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0c0c0c',
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%' as any,
    height: '100%' as any,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#f4f4f5',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },

  // Progress Bar
  progressContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 8,
    marginBottom: 16,
  },
  progressSegmentWrapper: {
    flex: 1,
    height: 4,
    position: 'relative',
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  progressSegmentActive: {
    backgroundColor: '#fff000',
  },
  progressGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -2,
    bottom: -2,
    borderRadius: 4,
    backgroundColor: '#fff000',
    opacity: 0.15,
  },

  // Step Common
  stepContainer: {
    paddingTop: 8,
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#a1a1aa',
    letterSpacing: 1.5,
    marginBottom: 16,
    textTransform: 'uppercase',
  },

  // Step 1: Vehicle
  vehicleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  vehicleCard: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#0c0c0c',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
  },
  vehicleCardActive: {
    borderColor: 'rgba(255,240,0,0.4)',
  },
  vehicleIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  vehicleName: {
    fontSize: 14,
    fontWeight: '900',
    color: '#f4f4f5',
    textAlign: 'center',
    marginBottom: 4,
    lineHeight: 18,
  },
  vehicleDesc: {
    fontSize: 10,
    color: '#52525b',
    textAlign: 'center',
  },

  // Step 2: Service - Vehicle Badge
  vehicleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0c0c0c',
    borderRadius: 24,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  vehicleBadgeIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,240,0,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleBadgeLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  vehicleBadgeName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#f4f4f5',
  },
  vehicleBadgeChange: {
    fontSize: 10,
    fontWeight: '900',
    color: '#fff000',
    letterSpacing: 1.5,
  },

  // Step 2: Service cards
  serviceCard: {
    width: 120,
    aspectRatio: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 22,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  serviceCardActive: {
    borderColor: 'rgba(255,240,0,0.35)',
    backgroundColor: '#111111',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  serviceCardIconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceCardIconBoxActive: {},
  serviceCardName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
    lineHeight: 16,
    textAlign: 'center',
  },
  serviceCardPrice: {
    fontSize: 12,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.3)',
    textAlign: 'center',
  },

  // Step 2: Dots
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    marginBottom: 28,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#222',
  },
  dotActive: {
    backgroundColor: '#fff000',
    width: 20,
  },

  // Step 2: Detail Card
  detailCard: {
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 24,
      },
      android: { elevation: 12 },
    }),
  },
  detailCardAccentBar: {
    position: 'absolute',
    left: 0,
    top: 24,
    bottom: 24,
    width: 3,
    backgroundColor: '#fff000',
    borderRadius: 2,
  },
  detailCardContent: {
    padding: 24,
    paddingLeft: 26,
  },
  detailCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  detailCardTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#f4f4f5',
    flex: 1,
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  detailCardPriceBadge: {
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.18)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 80,
  },
  detailCardPriceLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,240,0,0.55)',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  detailCardPrice: {
    fontSize: 22,
    fontWeight: '900',
    color: '#fff000',
    lineHeight: 24,
  },
  detailCardDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginBottom: 14,
  },
  detailCardDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.42)',
    lineHeight: 20,
    fontWeight: '500',
    marginBottom: 4,
  },
  detailCardSeeMore: {
    fontSize: 12,
    color: '#fff000',
    fontWeight: '700',
    marginBottom: 4,
    marginTop: 4,
  },
  detailCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  durationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  durationTagText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#d4d4d8',
  },
  selectServiceButton: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...Platform.select({
      ios: {
        shadowColor: '#fff000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.45,
        shadowRadius: 18,
      },
      android: { elevation: 10 },
    }),
  },
  selectServiceButtonText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#040404',
    letterSpacing: 1.5,
  },

  // Step 3: Service summary badge
  serviceSummaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0c0c0c',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
    marginBottom: 24,
    gap: 12,
  },
  serviceSummaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceSummaryName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  serviceSummaryDuration: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  serviceSummaryPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff000',
  },

  // Step 3: Date label row
  dateLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  dateLabelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f4f4f5',
  },

  // Step 3: Date grid (7 cols)
  dateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  dateCell: {
    width: (SCREEN_WIDTH - 48 - 48) / 7,
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dateCellActive: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  dateCellDisabled: {
    opacity: 0.35,
  },
  dateCellDay: {
    fontSize: 9,
    fontWeight: '700',
    color: '#52525b',
  },
  dateCellNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
  },

  // Step 3: Time
  timeSection: {
    marginTop: 8,
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeSlot: {
    width: (SCREEN_WIDTH - 48 - 16) / 3,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0c0c0c',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  timeSlotActive: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  timeSlotBooked: {
    opacity: 0.3,
  },
  timeSlotText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  timeSlotTextActive: {
    color: '#040404',
  },
  timeSlotTextBooked: {
    color: '#3f3f46',
    textDecorationLine: 'line-through',
  },

  // Step 4: Payment summary badge
  paymentSummaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0c0c0c',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
    marginBottom: 24,
  },
  paymentSummaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentSummaryIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,240,0,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentSummaryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  paymentSummarySubtitle: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  paymentSummaryPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff000',
  },

  // Step 4: Payment question header
  paymentQuestionHeader: {
    fontSize: 22,
    fontWeight: '800',
    color: '#f4f4f5',
    marginBottom: 8,
  },
  paymentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  paymentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  // Step 4: Payment options
  paymentOptions: {
    gap: 12,
  },
  paymentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0c0c0c',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 16,
  },
  paymentIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentInfo: {
    flex: 1,
  },
  paymentName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 2,
  },
  paymentDesc: {
    fontSize: 12,
    color: '#a1a1aa',
  },

  // Step 5: Confirmation
  successMessage: {
    alignItems: 'center',
    marginBottom: 24,
  },
  successTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#fff000',
    marginBottom: 8,
    textShadowColor: 'rgba(255, 240, 0, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  successSubtitle: {
    fontSize: 14,
    color: '#a1a1aa',
  },

  summaryCard: {
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
      },
      android: { elevation: 8 },
    }),
  },
  summaryContent: {
    padding: 24,
  },
  summarySection: {
    paddingVertical: 4,
  },
  summarySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  summarySectionDiamond: {
    fontSize: 8,
    color: '#fff000',
  },
  summarySectionLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  summarySectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  summarySectionIcon: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summarySectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#f4f4f5',
    marginBottom: 4,
  },
  summarySectionMeta: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  summaryVehicleIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255,240,0,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryDivider: {
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 20,
  },
  summaryDateTimeRow: {
    flexDirection: 'row',
    gap: 16,
  },
  summaryDateBox: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
  },
  summaryTimeBox: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(255,240,0,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    padding: 16,
  },
  summaryDateBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  summaryDateBoxLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  summaryDateBoxValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#f4f4f5',
  },
  summaryDateBoxYear: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  summaryTimeBoxValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff000',
  },
  summaryPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  summaryPriceLabel: {
    fontSize: 11,
    color: '#52525b',
    marginBottom: 4,
  },
  summaryPriceValue: {
    fontSize: 36,
    fontWeight: '900',
    color: '#fff000',
    lineHeight: 40,
  },
  summaryPaymentLabel: {
    fontSize: 10,
    color: '#52525b',
    marginBottom: 4,
  },
  summaryPaymentValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f4f4f5',
  },

  confirmButton: {
    backgroundColor: '#fff000',
    borderRadius: 18,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 20,
    elevation: 15,
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#040404',
    letterSpacing: 1,
  },
  confirmNote: {
    textAlign: 'center',
    fontSize: 11,
    color: '#52525b',
    marginTop: 16,
  },

  // Step 6: Checkout header
  checkoutHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  checkoutHeaderIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  checkoutTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#f4f4f5',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  checkoutSubtitle: {
    fontSize: 14,
    color: '#a1a1aa',
  },

  // Step 6: PIX
  qrContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  qrPlaceholder: {
    width: 240,
    height: 240,
    borderRadius: 24,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(50,188,173,0.2)',
  },
  qrText: {
    fontSize: 12,
    color: '#555',
    marginTop: 8,
  },
  copyPixButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 12,
  },
  copyPixButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  pixInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0c0c0c',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
    marginBottom: 24,
  },
  pixInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pixInfoIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,240,0,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pixInfoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  pixInfoTimer: {
    fontSize: 15,
    fontWeight: '900',
    color: '#fff000',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  pixInfoAmount: {
    fontSize: 18,
    fontWeight: '900',
    color: '#f4f4f5',
  },

  // Step 6: Card
  visualCard: {
    aspectRatio: 1.58,
    borderRadius: 24,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: 24,
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  visualCardChip: {
    width: 40,
    height: 32,
    borderRadius: 6,
    backgroundColor: 'rgba(212,175,55,0.4)',
  },
  visualCardNumber: {
    fontSize: 18,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 4,
    color: '#f4f4f5',
  },
  visualCardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  visualCardLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#52525b',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  visualCardValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  cardFormInputs: {
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 12,
  },
  textInput: {
    backgroundColor: '#0c0c0c',
    borderRadius: 16,
    paddingHorizontal: 20,
    height: 56,
    fontSize: 14,
    color: '#f4f4f5',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  inputRow: {
    flexDirection: 'row',
  },
  securePaymentNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  securePaymentText: {
    fontSize: 10,
    color: '#52525b',
  },
});
