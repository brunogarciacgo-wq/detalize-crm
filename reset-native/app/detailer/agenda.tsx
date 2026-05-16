import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Modal,
  TextInput,
  FlatList,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeIn,
  SlideInUp,
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withSpring,
  withTiming,
  Easing as REasing,
} from 'react-native-reanimated';
import {
  CalendarBlank,
  Clock,
  Car,
  Plus,
  WhatsappLogo,
  ChatCircle,
  Play,
  CheckCircle,
  XCircle,
  X,
  MagnifyingGlass,
  CaretRight,
  UserPlus,
  Motorcycle,
  Jeep,
  Phone,
  ClockCountdown,
  CurrencyDollar,
  Wrench,
  Lightning,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { ScrollBackground } from '../../components/ScrollBackground';
import { GridBackground } from '../../components/GridBackground';
import { Haptics } from '../../lib/haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ─── Types ───────────────────────────────────────────────────────────────────

type VehicleType = 'tradicional' | 'suv' | 'moto_comum' | 'moto_esportiva';

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  duration: string;
  durationHours: number;
  description: string;
  color: string;
}

interface ClientResult {
  id: string;
  name: string;
  phone: string;
}

interface Appointment {
  id: string;
  appointment_date: string;
  appointment_time: string;
  service_type: string;
  vehicle_type: string;
  status: string;
  estimated_value?: number;
  client_name?: string;
  client_phone?: string;
  client_id?: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, { accent: string; label: string; bg: string; textColor: string }> = {
  pending: { accent: '#fff000', label: 'Pendente', bg: 'rgba(255,240,0,0.10)', textColor: '#fff000' },
  in_progress: { accent: '#3b82f6', label: 'Em Andamento', bg: 'rgba(59,130,246,0.10)', textColor: '#3b82f6' },
  completed: { accent: '#22c55e', label: 'Concluido', bg: 'rgba(34,197,94,0.10)', textColor: '#22c55e' },
  cancelled: { accent: '#ef4444', label: 'Cancelado', bg: 'rgba(239,68,68,0.10)', textColor: '#ef4444' },
};

const TIME_SLOTS = [
  '08:00', '09:00', '10:00', '11:00',
  '13:00', '14:00', '15:00', '16:00', '17:00',
];

const SERVICE_CATALOG_FALLBACK: Record<VehicleType, ServiceItem[]> = {
  tradicional: [
    { id: 'trad_premium', name: 'Resetagem Premium', price: 550, duration: '6 horas', durationHours: 6, description: 'Lavagem completa + cristalizacao + descontaminacao', color: '#fff000' },
    { id: 'trad_plus', name: 'Resetagem Detalhada Plus', price: 250, duration: '4 horas', durationHours: 4, description: 'Lavagem detalhada + rodas + enceramento', color: '#3b82f6' },
    { id: 'trad_detalhada', name: 'Resetagem Detalhada', price: 180, duration: '2 horas', durationHours: 2, description: 'Lavagem detalhada + cera liquida', color: '#fff000' },
    { id: 'trad_polimento', name: 'Polimento Tecnico', price: 1100, duration: '8 horas', durationHours: 8, description: 'Correcao de pintura completa', color: '#fff000' },
    { id: 'trad_vitrificacao', name: 'Vitrificacao de Pintura', price: 600, duration: '6 horas', durationHours: 6, description: 'Protecao ceramica de alta performance', color: '#8b5cf6' },
    { id: 'trad_higienizacao', name: 'Higienizacao de Estofados', price: 400, duration: '4 horas', durationHours: 4, description: 'Limpeza profunda de bancos e carpetes', color: '#fff000' },
  ],
  suv: [
    { id: 'suv_premium', name: 'Resetagem Premium', price: 650, duration: '7 horas', durationHours: 7, description: 'Lavagem completa + cristalizacao + descontaminacao', color: '#fff000' },
    { id: 'suv_plus', name: 'Resetagem Detalhada Plus', price: 280, duration: '5 horas', durationHours: 5, description: 'Lavagem detalhada + rodas + enceramento', color: '#3b82f6' },
    { id: 'suv_detalhada', name: 'Resetagem Detalhada', price: 210, duration: '3 horas', durationHours: 3, description: 'Lavagem detalhada + cera liquida', color: '#fff000' },
    { id: 'suv_vitrificacao', name: 'Vitrificacao de Pintura', price: 750, duration: '7 horas', durationHours: 7, description: 'Protecao ceramica para veiculos grandes', color: '#8b5cf6' },
    { id: 'suv_polimento', name: 'Polimento Tecnico', price: 1300, duration: '10 horas', durationHours: 10, description: 'Correcao de pintura completa', color: '#fff000' },
    { id: 'suv_higienizacao', name: 'Higienizacao de Estofados', price: 400, duration: '5 horas', durationHours: 5, description: 'Limpeza profunda de bancos e carpetes', color: '#fff000' },
  ],
  moto_comum: [
    { id: 'moto_premium', name: 'Resetagem Premium', price: 200, duration: '3 horas', durationHours: 3, description: 'Polimento + tratamento + selante', color: '#fff000' },
    { id: 'moto_completa', name: 'Resetagem Completa', price: 90, duration: '1 hora', durationHours: 1, description: 'Lavagem + cera + selante', color: '#fff000' },
  ],
  moto_esportiva: [
    { id: 'esport_premium', name: 'Resetagem Premium', price: 350, duration: '4 horas', durationHours: 4, description: 'Polimento + tratamento + selante', color: '#fff000' },
    { id: 'esport_completa', name: 'Resetagem Completa', price: 120, duration: '2 horas', durationHours: 2, description: 'Lavagem + cera + selante', color: '#fff000' },
  ],
};

const VEHICLE_LABELS: Record<VehicleType, string> = {
  tradicional: 'Tradicionais',
  suv: "SUV's & Caminhonetes",
  moto_comum: 'Motos Comuns',
  moto_esportiva: 'Motos Esportivas',
};

const VEHICLE_TYPES: VehicleType[] = ['tradicional', 'suv', 'moto_comum', 'moto_esportiva'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCurrency(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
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

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatHeaderDate(): string {
  const now = new Date();
  return `${WEEKDAYS_SHORT[now.getDay()]}, ${now.getDate()} ${MONTHS_SHORT[now.getMonth()]}`;
}

// ─── Vehicle Icon ────────────────────────────────────────────────────────────

function VehicleIcon({ type, size = 16, color = '#a1a1aa' }: { type: string; size?: number; color?: string }) {
  if (type === 'moto_comum' || type === 'moto_esportiva') {
    return <Motorcycle size={size} weight="bold" color={color} />;
  }
  if (type === 'suv') {
    return <Jeep size={size} weight="bold" color={color} />;
  }
  return <Car size={size} weight="bold" color={color} />;
}

// ─── Status Badge ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_COLORS[status] || STATUS_COLORS.pending;
  return (
    <View style={[statusBadgeStyles.badge, { backgroundColor: config.bg, borderColor: config.accent }]}>
      <Text style={[statusBadgeStyles.text, { color: config.textColor }]}>{config.label}</Text>
    </View>
  );
}

const statusBadgeStyles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

// ─── Appointment Card ────────────────────────────────────────────────────────

function AppointmentCard({
  item,
  index,
  onStart,
  onWhatsApp,
  onChat,
}: {
  item: Appointment;
  index: number;
  onStart: (id: string) => void;
  onWhatsApp: (phone: string) => void;
  onChat: () => void;
}) {
  const config = STATUS_COLORS[item.status] || STATUS_COLORS.pending;

  return (
    <Animated.View entering={FadeInDown.delay(index * 80).duration(400).springify()}>
      <LinearGradient
        colors={['#0c0c0c', '#040404']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={cardStyles.card}
      >
        {/* Left accent line */}
        <View style={[cardStyles.accentLine, { backgroundColor: config.accent }]} />

        <View style={cardStyles.cardContent}>
          {/* Top row: Time + Status */}
          <View style={cardStyles.topRow}>
            <View style={cardStyles.timeContainer}>
              <Clock size={16} weight="bold" color={item.status === 'pending' ? '#fff000' : '#a1a1aa'} />
              <Text style={[cardStyles.timeText, item.status === 'pending' && { color: '#fff000' }]}>
                {item.appointment_time}
              </Text>
            </View>
            <StatusBadge status={item.status} />
          </View>

          {/* Service info */}
          <View style={cardStyles.serviceRow}>
            <Wrench size={14} weight="bold" color="#fff000" />
            <Text style={cardStyles.serviceName} numberOfLines={1}>
              {item.service_type}
            </Text>
          </View>

          {/* Client info */}
          <View style={cardStyles.clientRow}>
            <View style={cardStyles.clientInfo}>
              <View style={cardStyles.clientAvatar}>
                <Text style={cardStyles.clientAvatarText}>
                  {(item.client_name || 'C')[0].toUpperCase()}
                </Text>
              </View>
              <View>
                <Text style={cardStyles.clientName}>{item.client_name || 'Cliente'}</Text>
                {item.client_phone ? (
                  <Text style={cardStyles.clientPhone}>{item.client_phone}</Text>
                ) : null}
              </View>
            </View>
            {item.estimated_value ? (
              <Text style={cardStyles.priceText}>{formatCurrency(item.estimated_value)}</Text>
            ) : null}
          </View>

          {/* Vehicle badge */}
          <View style={cardStyles.vehicleRow}>
            <View style={cardStyles.vehicleBadge}>
              <VehicleIcon type={item.vehicle_type} size={13} color="#a1a1aa" />
              <Text style={cardStyles.vehicleText}>
                {VEHICLE_LABELS[item.vehicle_type as VehicleType] || item.vehicle_type}
              </Text>
            </View>
          </View>

          {/* Action buttons */}
          <View style={cardStyles.actionsRow}>
            {item.status === 'pending' && (
              <TouchableOpacity
                style={cardStyles.actionBtnYellow}
                onPress={() => onStart(item.id)}
                activeOpacity={0.7}
              >
                <Play size={14} weight="fill" color="#040404" />
                <Text style={cardStyles.actionBtnYellowText}>Iniciar</Text>
              </TouchableOpacity>
            )}
            {item.client_phone ? (
              <TouchableOpacity
                style={cardStyles.actionBtnGreen}
                onPress={() => onWhatsApp(item.client_phone!)}
                activeOpacity={0.7}
              >
                <WhatsappLogo size={14} weight="fill" color="#fff" />
                <Text style={cardStyles.actionBtnGreenText}>WhatsApp</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={cardStyles.actionBtnDark}
              onPress={onChat}
              activeOpacity={0.7}
            >
              <ChatCircle size={14} weight="bold" color="#a1a1aa" />
              <Text style={cardStyles.actionBtnDarkText}>Chat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

const cardStyles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 14,
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  accentLine: {
    width: 4,
    borderTopLeftRadius: 18,
    borderBottomLeftRadius: 18,
  },
  cardContent: {
    flex: 1,
    padding: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: -0.3,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  serviceName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f4f4f5',
    flex: 1,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  clientInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clientAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#040404',
  },
  clientName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f4f4f5',
  },
  clientPhone: {
    fontSize: 12,
    color: '#a1a1aa',
    marginTop: 1,
  },
  priceText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff000',
    letterSpacing: -0.3,
  },
  vehicleRow: {
    marginBottom: 12,
  },
  vehicleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  vehicleText: {
    fontSize: 12,
    color: '#a1a1aa',
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 12,
  },
  actionBtnYellow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fff000',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  actionBtnYellowText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#040404',
  },
  actionBtnGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#22c55e',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  actionBtnGreenText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  actionBtnDark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  actionBtnDarkText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#a1a1aa',
  },
});

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function AgendaScreen() {
  const router = useRouter();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  // ── State ──
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [serviceCatalog, setServiceCatalog] = useState<Record<VehicleType, ServiceItem[]>>(SERVICE_CATALOG_FALLBACK);

  // ── Modal state ──
  const [modalStep, setModalStep] = useState(1);
  const [clientSearch, setClientSearch] = useState('');
  const [clientResults, setClientResults] = useState<ClientResult[]>([]);
  const [selectedClient, setSelectedClient] = useState<ClientResult | null>(null);
  const [newClientMode, setNewClientMode] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [selectedVehicleType, setSelectedVehicleType] = useState<VehicleType | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [modalDate, setModalDate] = useState<Date>(new Date());
  const [modalTime, setModalTime] = useState<string | null>(null);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);

  const days = useMemo(() => getNext14Days(), []);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Fetch appointments ──
  const fetchAppointments = useCallback(async () => {
    try {
      const dateStr = toISODate(selectedDate);
      const { data: userData } = await supabase.auth.getUser();
      const ownerId = userData?.user?.id;
      if (!ownerId) return;

      const { data, error } = await supabase
        .from('appointments')
        .select(`
          id,
          appointment_date,
          appointment_time,
          service_type,
          vehicle_type,
          status,
          estimated_value,
          client_id,
          clients ( name, phone )
        `)
        .eq('appointment_date', dateStr)
        .eq('owner_id', ownerId)
        .order('appointment_time', { ascending: true });

      if (error) {
        console.log('Agenda fetch error:', error.message);
        return;
      }

      const mapped: Appointment[] = (data || []).map((a: any) => ({
        ...a,
        client_name: a.clients?.name || 'Cliente',
        client_phone: a.clients?.phone || null,
      }));

      setAppointments(mapped);
    } catch (e) {
      console.log('Agenda error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate]);

  // Fetch service catalog from Supabase
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('service_pricing')
          .select('price, duration_minutes, vehicle_category, service_types!inner(name)')
          .eq('is_active', true)
          .order('price');
        if (!data || data.length === 0) return;
        const catMap: Record<string, VehicleType> = { 'tradicional': 'tradicional', 'suv_caminhonete': 'suv', 'moto_comum': 'moto_comum', 'moto_esportiva': 'moto_esportiva' };
        const colorMap: Record<string, string> = { 'Resetagem Premium': '#fff000', 'Resetagem Detalhada Plus': '#3b82f6', 'Resetagem Detalhada': '#fff000', 'Polimento Técnico': '#fff000', 'Vitrificação de Pintura': '#8b5cf6', 'Higienização de Estofados': '#fff000', 'Resetagem Premium Moto': '#fff000', 'Resetagem Completa Moto': '#fff000' };
        const catalog: Record<VehicleType, ServiceItem[]> = { tradicional: [], suv: [], moto_comum: [], moto_esportiva: [] };
        for (const row of data) {
          const vt = catMap[row.vehicle_category]; if (!vt) continue;
          const name = (row as any).service_types?.name || 'Serviço';
          const hrs = Math.round(row.duration_minutes / 60);
          const fb = SERVICE_CATALOG_FALLBACK[vt]?.find(s => s.name === name);
          catalog[vt].push({ id: `${vt}_${name.toLowerCase().replace(/\s+/g, '_')}`, name, price: Number(row.price), duration: hrs === 1 ? '1 hora' : `${hrs} horas`, durationHours: hrs, description: fb?.description || name, color: colorMap[name] || '#fff000' });
        }
        const merged = { ...SERVICE_CATALOG_FALLBACK };
        for (const k of Object.keys(catalog) as VehicleType[]) { if (catalog[k].length > 0) merged[k] = catalog[k]; }
        setServiceCatalog(merged);
      } catch {}
    })();
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchAppointments();
  }, [fetchAppointments]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchAppointments();
  }, [fetchAppointments]);

  // ── Client search (debounced) ──
  const handleClientSearch = useCallback((text: string) => {
    setClientSearch(text);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (text.length < 2) {
      setClientResults([]);
      return;
    }
    setSearchLoading(true);
    searchTimeout.current = setTimeout(async () => {
      try {
        const { data: userData } = await supabase.auth.getUser();
        const ownerId = userData?.user?.id;
        if (!ownerId) return;

        const { data, error } = await supabase
          .from('clients')
          .select('id, name, phone')
          .eq('owner_id', ownerId)
          .ilike('name', `%${text}%`)
          .limit(10);

        if (!error) setClientResults(data || []);
      } catch (e) {
        console.log('Search error:', e);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
  }, []);

  // ── Fetch booked slots for modal date ──
  const fetchBookedSlots = useCallback(async (date: Date) => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const ownerId = userData?.user?.id;
      if (!ownerId) return;

      const { data, error } = await supabase
        .from('appointments')
        .select('appointment_time')
        .eq('appointment_date', toISODate(date))
        .eq('owner_id', ownerId)
        .eq('status', 'pending');

      if (!error) {
        setBookedSlots((data || []).map((d: any) => d.appointment_time));
      }
    } catch (e) {
      console.log('Booked slots error:', e);
    }
  }, []);

  useEffect(() => {
    if (modalVisible && modalStep === 3) {
      fetchBookedSlots(modalDate);
    }
  }, [modalDate, modalStep, modalVisible, fetchBookedSlots]);

  // ── Actions ──
  const handleStart = useCallback(async (id: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const { error } = await supabase
        .from('appointments')
        .update({ status: 'in_progress' })
        .eq('id', id);

      if (error) {
        Alert.alert('Erro', 'Nao foi possivel iniciar o servico.');
        return;
      }
      fetchAppointments();
    } catch (e) {
      console.log('Start error:', e);
    }
  }, [fetchAppointments]);

  const handleWhatsApp = useCallback((phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    const url = `https://wa.me/55${cleaned}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Erro', 'Nao foi possivel abrir o WhatsApp.');
    });
  }, []);

  const handleChat = useCallback(() => {
    router.push('/detailer/chat');
  }, [router]);

  // ── Modal helpers ──
  const resetModal = useCallback(() => {
    setModalStep(1);
    setClientSearch('');
    setClientResults([]);
    setSelectedClient(null);
    setNewClientMode(false);
    setNewClientName('');
    setNewClientPhone('');
    setSelectedVehicleType(null);
    setSelectedService(null);
    setModalDate(new Date());
    setModalTime(null);
    setBookedSlots([]);
    setSubmitting(false);
  }, []);

  const openModal = useCallback(() => {
    resetModal();
    setModalVisible(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [resetModal]);

  const closeModal = useCallback(() => {
    setModalVisible(false);
    resetModal();
  }, [resetModal]);

  const handleCreateClient = useCallback(async (): Promise<ClientResult | null> => {
    if (!newClientName.trim() || !newClientPhone.trim()) {
      Alert.alert('Erro', 'Preencha nome e telefone do cliente.');
      return null;
    }
    try {
      const { data: userData } = await supabase.auth.getUser();
      const ownerId = userData?.user?.id;
      if (!ownerId) return null;

      const { data, error } = await supabase
        .from('clients')
        .insert({
          name: newClientName.trim(),
          phone: newClientPhone.trim(),
          owner_id: ownerId,
        })
        .select('id, name, phone')
        .single();

      if (error) {
        Alert.alert('Erro', 'Nao foi possivel cadastrar o cliente.');
        return null;
      }
      return data as ClientResult;
    } catch (e) {
      console.log('Create client error:', e);
      return null;
    }
  }, [newClientName, newClientPhone]);

  const handleSubmitAppointment = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);

    try {
      let client = selectedClient;

      // Create new client if in new client mode
      if (newClientMode && !client) {
        client = await handleCreateClient();
        if (!client) {
          setSubmitting(false);
          return;
        }
      }

      if (!client || !selectedService || !modalTime) {
        Alert.alert('Erro', 'Preencha todos os campos.');
        setSubmitting(false);
        return;
      }

      const { data: userData } = await supabase.auth.getUser();
      const ownerId = userData?.user?.id;
      if (!ownerId) {
        setSubmitting(false);
        return;
      }

      const { error } = await supabase.from('appointments').insert({
        owner_id: ownerId,
        client_id: client.id,
        appointment_date: toISODate(modalDate),
        appointment_time: modalTime,
        service_type: selectedService.name,
        vehicle_type: selectedVehicleType,
        estimated_value: selectedService.price,
        status: 'pending',
      });

      if (error) {
        Alert.alert('Erro', 'Nao foi possivel criar o agendamento.');
        setSubmitting(false);
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      closeModal();
      setSelectedDate(modalDate);

      // Show toast
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 3000);

      fetchAppointments();
    } catch (e) {
      console.log('Submit error:', e);
      Alert.alert('Erro', 'Erro inesperado ao criar agendamento.');
    } finally {
      setSubmitting(false);
    }
  }, [
    submitting, selectedClient, newClientMode, handleCreateClient,
    selectedService, modalTime, modalDate, selectedVehicleType,
    closeModal, fetchAppointments,
  ]);

  const canAdvanceStep = useCallback((): boolean => {
    switch (modalStep) {
      case 1: return !!(selectedClient || (newClientMode && newClientName.trim() && newClientPhone.trim()));
      case 2: return !!selectedService;
      case 3: return !!modalTime;
      default: return false;
    }
  }, [modalStep, selectedClient, newClientMode, newClientName, newClientPhone, selectedService, modalTime]);

  const advanceStep = useCallback(() => {
    if (canAdvanceStep()) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setModalStep((s) => s + 1);
    }
  }, [canAdvanceStep]);

  // ── Render ──
  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} totalHeight={3000} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Agenda</Text>
            <Text style={styles.headerDate}>{formatHeaderDate()}</Text>
          </View>
          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>{appointments.length}</Text>
          </View>
        </Animated.View>

        {/* Date filter */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateScroll}
            style={styles.dateScrollContainer}
          >
            {days.map((day, i) => {
              const isSelected = isSameDay(day, selectedDate);
              const isToday = isSameDay(day, new Date());
              return (
                <TouchableOpacity
                  key={i}
                  onPress={() => setSelectedDate(day)}
                  activeOpacity={0.7}
                  style={[
                    styles.dateCell,
                    isSelected && styles.dateCellSelected,
                  ]}
                >
                  <Text style={[styles.dateWeekday, isSelected && styles.dateWeekdaySelected]}>
                    {WEEKDAYS_SHORT[day.getDay()]}
                  </Text>
                  <Text style={[styles.dateDay, isSelected && styles.dateDaySelected]}>
                    {day.getDate()}
                  </Text>
                  <Text style={[styles.dateMonth, isSelected && styles.dateMonthSelected]}>
                    {MONTHS_SHORT[day.getMonth()]}
                  </Text>
                  {isToday && !isSelected && <View style={styles.todayDot} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Animated.View>

        {/* Content */}
        {loading ? (
          <View style={styles.loadingCenter}>
            <ActivityIndicator size="large" color="#fff000" />
          </View>
        ) : (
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
            {appointments.length === 0 ? (
              <Animated.View entering={FadeInUp.delay(200).duration(500)} style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Clock size={40} weight="light" color="#555" />
                </View>
                <Text style={styles.emptyTitle}>Nenhum agendamento</Text>
                <Text style={styles.emptyDesc}>
                  Nenhum servico agendado para este dia. Toque no botao abaixo para criar um novo agendamento.
                </Text>
              </Animated.View>
            ) : (
              appointments.map((item, index) => (
                <AppointmentCard
                  key={item.id}
                  item={item}
                  index={index}
                  onStart={handleStart}
                  onWhatsApp={handleWhatsApp}
                  onChat={handleChat}
                />
              ))
            )}
            <View style={{ height: 100 }} />
          </Animated.ScrollView>
        )}

        {/* FAB */}
        <Animated.View entering={FadeInUp.delay(400).duration(500).springify()} style={styles.fabContainer}>
          <TouchableOpacity style={styles.fab} onPress={openModal} activeOpacity={0.8}>
            <Plus size={20} weight="bold" color="#040404" />
            <Text style={styles.fabText}>Novo Agendamento</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Success Toast */}
        {toastVisible && (
          <Animated.View entering={SlideInUp.duration(300)} style={styles.toast}>
            <CheckCircle size={20} weight="fill" color="#22c55e" />
            <Text style={styles.toastText}>Agendamento criado com sucesso!</Text>
          </Animated.View>
        )}
      </SafeAreaView>

      {/* ─── Create Appointment Modal ─── */}
      <Modal visible={modalVisible} animationType="slide" transparent statusBarTranslucent>
        <View style={modalStyles.overlay}>
          <View style={modalStyles.container}>
            {/* Modal Header */}
            <View style={modalStyles.header}>
              <View>
                <Text style={modalStyles.headerTitle}>Novo Agendamento</Text>
                <Text style={modalStyles.headerSubtitle}>
                  Etapa {modalStep} de 4
                </Text>
              </View>
              <TouchableOpacity onPress={closeModal} style={modalStyles.closeBtn}>
                <X size={22} weight="bold" color="#a1a1aa" />
              </TouchableOpacity>
            </View>

            {/* Progress */}
            <View style={modalStyles.progressRow}>
              {[1, 2, 3, 4].map((step) => (
                <View
                  key={step}
                  style={[
                    modalStyles.progressDot,
                    step <= modalStep && modalStyles.progressDotActive,
                  ]}
                />
              ))}
            </View>

            <ScrollView
              style={modalStyles.scrollView}
              contentContainerStyle={modalStyles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Step 1: Cliente */}
              {modalStep === 1 && (
                <Animated.View entering={FadeIn.duration(300)}>
                  <Text style={modalStyles.stepTitle}>Selecionar Cliente</Text>

                  {!newClientMode ? (
                    <>
                      {/* Search input */}
                      <View style={modalStyles.searchContainer}>
                        <MagnifyingGlass size={18} color="#a1a1aa" />
                        <TextInput
                          style={modalStyles.searchInput}
                          placeholder="Buscar por nome..."
                          placeholderTextColor="#555"
                          value={clientSearch}
                          onChangeText={handleClientSearch}
                          autoCapitalize="words"
                        />
                        {searchLoading && <ActivityIndicator size="small" color="#fff000" />}
                      </View>

                      {/* Results */}
                      {clientResults.map((client, idx) => (
                        <TouchableOpacity
                          key={client.id}
                          onPress={() => {
                            setSelectedClient(client);
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          }}
                          activeOpacity={0.7}
                        >
                          <Animated.View
                            entering={FadeInDown.delay(idx * 60).duration(300)}
                            style={[
                              modalStyles.clientCard,
                              selectedClient?.id === client.id && modalStyles.clientCardSelected,
                            ]}
                          >
                            <View style={modalStyles.clientAvatar}>
                              <Text style={modalStyles.clientAvatarText}>
                                {client.name[0].toUpperCase()}
                              </Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={modalStyles.clientCardName}>{client.name}</Text>
                              <Text style={modalStyles.clientCardPhone}>{client.phone}</Text>
                            </View>
                            {selectedClient?.id === client.id && (
                              <CheckCircle size={20} weight="fill" color="#fff000" />
                            )}
                          </Animated.View>
                        </TouchableOpacity>
                      ))}

                      {clientSearch.length >= 2 && clientResults.length === 0 && !searchLoading && (
                        <Text style={modalStyles.noResults}>Nenhum cliente encontrado</Text>
                      )}

                      {/* New client button */}
                      <TouchableOpacity
                        style={modalStyles.newClientBtn}
                        onPress={() => {
                          setNewClientMode(true);
                          setSelectedClient(null);
                        }}
                        activeOpacity={0.7}
                      >
                        <UserPlus size={18} color="#fff000" />
                        <Text style={modalStyles.newClientBtnText}>Cadastrar novo cliente</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    /* New client form */
                    <Animated.View entering={FadeIn.duration(300)}>
                      <Text style={modalStyles.fieldLabel}>Nome</Text>
                      <TextInput
                        style={modalStyles.textInput}
                        placeholder="Nome completo"
                        placeholderTextColor="#555"
                        value={newClientName}
                        onChangeText={setNewClientName}
                        autoCapitalize="words"
                      />

                      <Text style={modalStyles.fieldLabel}>Telefone</Text>
                      <TextInput
                        style={modalStyles.textInput}
                        placeholder="(17) 99999-9999"
                        placeholderTextColor="#555"
                        value={newClientPhone}
                        onChangeText={setNewClientPhone}
                        keyboardType="phone-pad"
                      />

                      <TouchableOpacity
                        style={modalStyles.backLinkBtn}
                        onPress={() => {
                          setNewClientMode(false);
                          setNewClientName('');
                          setNewClientPhone('');
                        }}
                      >
                        <Text style={modalStyles.backLinkText}>Voltar para busca</Text>
                      </TouchableOpacity>
                    </Animated.View>
                  )}
                </Animated.View>
              )}

              {/* Step 2: Servico */}
              {modalStep === 2 && (
                <Animated.View entering={FadeIn.duration(300)}>
                  <Text style={modalStyles.stepTitle}>Selecionar Servico</Text>

                  {/* Vehicle type selector */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginBottom: 16 }}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {VEHICLE_TYPES.map((vt) => (
                      <TouchableOpacity
                        key={vt}
                        onPress={() => {
                          setSelectedVehicleType(vt);
                          setSelectedService(null);
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        }}
                        activeOpacity={0.7}
                        style={[
                          modalStyles.vehicleTypeBtn,
                          selectedVehicleType === vt && modalStyles.vehicleTypeBtnActive,
                        ]}
                      >
                        <VehicleIcon
                          type={vt}
                          size={16}
                          color={selectedVehicleType === vt ? '#040404' : '#a1a1aa'}
                        />
                        <Text
                          style={[
                            modalStyles.vehicleTypeBtnText,
                            selectedVehicleType === vt && modalStyles.vehicleTypeBtnTextActive,
                          ]}
                        >
                          {VEHICLE_LABELS[vt]}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {/* Service cards */}
                  {selectedVehicleType && serviceCatalog[selectedVehicleType].map((svc, idx) => (
                    <TouchableOpacity
                      key={svc.id}
                      onPress={() => {
                        setSelectedService(svc);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                      activeOpacity={0.7}
                    >
                      <Animated.View
                        entering={FadeInDown.delay(idx * 60).duration(300)}
                        style={[
                          modalStyles.serviceCard,
                          selectedService?.id === svc.id && modalStyles.serviceCardSelected,
                        ]}
                      >
                        <View style={[modalStyles.serviceAccent, { backgroundColor: svc.color }]} />
                        <View style={modalStyles.serviceCardContent}>
                          <View style={modalStyles.serviceTopRow}>
                            <Text style={modalStyles.serviceCardName}>{svc.name}</Text>
                            <Text style={modalStyles.serviceCardPrice}>{formatCurrency(svc.price)}</Text>
                          </View>
                          <View style={modalStyles.serviceMetaRow}>
                            <ClockCountdown size={13} color="#a1a1aa" />
                            <Text style={modalStyles.serviceCardDuration}>{svc.duration}</Text>
                          </View>
                          <Text style={modalStyles.serviceCardDesc} numberOfLines={2}>{svc.description}</Text>
                        </View>
                        {selectedService?.id === svc.id && (
                          <View style={modalStyles.serviceCheck}>
                            <CheckCircle size={20} weight="fill" color="#fff000" />
                          </View>
                        )}
                      </Animated.View>
                    </TouchableOpacity>
                  ))}

                  {!selectedVehicleType && (
                    <View style={modalStyles.placeholderContainer}>
                      <Car size={40} weight="light" color="#555" />
                      <Text style={modalStyles.placeholderText}>
                        Selecione o tipo de veiculo acima
                      </Text>
                    </View>
                  )}
                </Animated.View>
              )}

              {/* Step 3: Data/Hora */}
              {modalStep === 3 && (
                <Animated.View entering={FadeIn.duration(300)}>
                  <Text style={modalStyles.stepTitle}>Data e Horario</Text>

                  {/* Date scroll */}
                  <Text style={modalStyles.fieldLabel}>Dia</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginBottom: 20 }}
                    contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                  >
                    {days.map((day, i) => {
                      const isSelected = isSameDay(day, modalDate);
                      return (
                        <TouchableOpacity
                          key={i}
                          onPress={() => {
                            setModalDate(day);
                            setModalTime(null);
                          }}
                          activeOpacity={0.7}
                          style={[
                            modalStyles.modalDateCell,
                            isSelected && modalStyles.modalDateCellSelected,
                          ]}
                        >
                          <Text style={[modalStyles.modalDateWeekday, isSelected && { color: '#040404' }]}>
                            {WEEKDAYS_SHORT[day.getDay()]}
                          </Text>
                          <Text style={[modalStyles.modalDateDay, isSelected && { color: '#040404' }]}>
                            {day.getDate()}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  {/* Time grid */}
                  <Text style={modalStyles.fieldLabel}>Horario</Text>
                  <View style={modalStyles.timeGrid}>
                    {TIME_SLOTS.map((slot) => {
                      const isBooked = bookedSlots.includes(slot);
                      const isSelected = modalTime === slot;
                      return (
                        <TouchableOpacity
                          key={slot}
                          onPress={() => {
                            if (!isBooked) {
                              setModalTime(slot);
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            }
                          }}
                          disabled={isBooked}
                          activeOpacity={0.7}
                          style={[
                            modalStyles.timeSlot,
                            isBooked && modalStyles.timeSlotBooked,
                            isSelected && modalStyles.timeSlotSelected,
                          ]}
                        >
                          <Text
                            style={[
                              modalStyles.timeSlotText,
                              isBooked && { color: '#555' },
                              isSelected && { color: '#040404', fontWeight: '800' },
                            ]}
                          >
                            {slot}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </Animated.View>
              )}

              {/* Step 4: Confirmar */}
              {modalStep === 4 && (
                <Animated.View entering={FadeIn.duration(300)}>
                  <Text style={modalStyles.stepTitle}>Confirmar Agendamento</Text>

                  <LinearGradient
                    colors={['#0c0c0c', '#080808']}
                    style={modalStyles.summaryCard}
                  >
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Cliente</Text>
                      <Text style={modalStyles.summaryValue}>
                        {selectedClient?.name || newClientName || '—'}
                      </Text>
                    </View>
                    <View style={modalStyles.summaryDivider} />
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Telefone</Text>
                      <Text style={modalStyles.summaryValue}>
                        {selectedClient?.phone || newClientPhone || '—'}
                      </Text>
                    </View>
                    <View style={modalStyles.summaryDivider} />
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Servico</Text>
                      <Text style={modalStyles.summaryValue}>{selectedService?.name || '—'}</Text>
                    </View>
                    <View style={modalStyles.summaryDivider} />
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Veiculo</Text>
                      <Text style={modalStyles.summaryValue}>
                        {selectedVehicleType ? VEHICLE_LABELS[selectedVehicleType] : '—'}
                      </Text>
                    </View>
                    <View style={modalStyles.summaryDivider} />
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Data</Text>
                      <Text style={modalStyles.summaryValue}>
                        {`${modalDate.getDate()} ${MONTHS_SHORT[modalDate.getMonth()]} ${modalDate.getFullYear()}`}
                      </Text>
                    </View>
                    <View style={modalStyles.summaryDivider} />
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Horario</Text>
                      <Text style={modalStyles.summaryValue}>{modalTime || '—'}</Text>
                    </View>
                    <View style={modalStyles.summaryDivider} />
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Duracao</Text>
                      <Text style={modalStyles.summaryValue}>{selectedService?.duration || '—'}</Text>
                    </View>
                    <View style={modalStyles.summaryDivider} />
                    <View style={modalStyles.summaryRow}>
                      <Text style={modalStyles.summaryLabel}>Valor</Text>
                      <Text style={[modalStyles.summaryValue, { color: '#fff000', fontWeight: '800' }]}>
                        {selectedService ? formatCurrency(selectedService.price) : '—'}
                      </Text>
                    </View>
                  </LinearGradient>
                </Animated.View>
              )}
            </ScrollView>

            {/* Bottom buttons */}
            <View style={modalStyles.bottomBar}>
              {modalStep > 1 && (
                <TouchableOpacity
                  style={modalStyles.backBtn}
                  onPress={() => setModalStep((s) => s - 1)}
                  activeOpacity={0.7}
                >
                  <Text style={modalStyles.backBtnText}>Voltar</Text>
                </TouchableOpacity>
              )}
              {modalStep < 4 ? (
                <TouchableOpacity
                  style={[
                    modalStyles.nextBtn,
                    !canAdvanceStep() && modalStyles.nextBtnDisabled,
                  ]}
                  onPress={advanceStep}
                  disabled={!canAdvanceStep()}
                  activeOpacity={0.7}
                >
                  <Text style={[
                    modalStyles.nextBtnText,
                    !canAdvanceStep() && { opacity: 0.5 },
                  ]}>
                    Proximo
                  </Text>
                  <CaretRight size={16} weight="bold" color={canAdvanceStep() ? '#040404' : 'rgba(4,4,4,0.5)'} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={modalStyles.confirmBtn}
                  onPress={handleSubmitAppointment}
                  disabled={submitting}
                  activeOpacity={0.7}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#040404" />
                  ) : (
                    <>
                      <CheckCircle size={18} weight="fill" color="#040404" />
                      <Text style={modalStyles.confirmBtnText}>Confirmar</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Main Styles ─────────────────────────────────────────────────────────────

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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: -0.5,
  },
  headerDate: {
    fontSize: 14,
    color: '#a1a1aa',
    marginTop: 2,
  },
  headerBadge: {
    backgroundColor: '#fff000',
    borderRadius: 14,
    minWidth: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  headerBadgeText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#040404',
  },
  dateScrollContainer: {
    maxHeight: 90,
  },
  dateScroll: {
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 8,
  },
  dateCell: {
    width: 62,
    height: 76,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dateCellSelected: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  dateWeekday: {
    fontSize: 11,
    fontWeight: '600',
    color: '#a1a1aa',
    textTransform: 'uppercase',
  },
  dateWeekdaySelected: {
    color: '#040404',
  },
  dateDay: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f4f4f5',
  },
  dateDaySelected: {
    color: '#040404',
  },
  dateMonth: {
    fontSize: 10,
    fontWeight: '600',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  dateMonthSelected: {
    color: '#040404',
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#fff000',
    position: 'absolute',
    bottom: 6,
  },
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    color: '#71717a',
    textAlign: 'center',
    lineHeight: 20,
  },
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff000',
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  fabText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#040404',
    letterSpacing: -0.3,
  },
  toast: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  toastText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#22c55e',
  },
});

// ─── Modal Styles ────────────────────────────────────────────────────────────

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#0a0a0a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: SCREEN_HEIGHT * 0.88,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f4f4f5',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#a1a1aa',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 6,
    marginBottom: 16,
  },
  progressDot: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  progressDotActive: {
    backgroundColor: '#fff000',
  },
  scrollView: {
    maxHeight: SCREEN_HEIGHT * 0.55,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#f4f4f5',
  },
  clientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  clientCardSelected: {
    borderColor: '#fff000',
    backgroundColor: 'rgba(255,240,0,0.05)',
  },
  clientAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientAvatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#040404',
  },
  clientCardName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f4f4f5',
  },
  clientCardPhone: {
    fontSize: 13,
    color: '#a1a1aa',
    marginTop: 1,
  },
  noResults: {
    fontSize: 14,
    color: '#71717a',
    textAlign: 'center',
    paddingVertical: 20,
  },
  newClientBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.2)',
    borderStyle: 'dashed',
    marginTop: 8,
  },
  newClientBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff000',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#a1a1aa',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: '#f4f4f5',
    marginBottom: 14,
  },
  backLinkBtn: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
  backLinkText: {
    fontSize: 14,
    color: '#a1a1aa',
    textDecorationLine: 'underline',
  },
  vehicleTypeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  vehicleTypeBtnActive: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
  },
  vehicleTypeBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  vehicleTypeBtnTextActive: {
    color: '#040404',
  },
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 10,
  },
  serviceCardSelected: {
    borderColor: '#fff000',
    backgroundColor: 'rgba(255,240,0,0.05)',
  },
  serviceAccent: {
    width: 4,
    alignSelf: 'stretch',
  },
  serviceCardContent: {
    flex: 1,
    padding: 14,
  },
  serviceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  serviceCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f4f4f5',
    flex: 1,
  },
  serviceCardPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fff000',
    marginLeft: 8,
  },
  serviceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  serviceCardDuration: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  serviceCardDesc: {
    fontSize: 12,
    color: '#71717a',
    lineHeight: 16,
  },
  serviceCheck: {
    paddingRight: 14,
  },
  placeholderContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  placeholderText: {
    fontSize: 14,
    color: '#71717a',
    textAlign: 'center',
  },
  modalDateCell: {
    width: 54,
    height: 64,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  modalDateCellSelected: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  modalDateWeekday: {
    fontSize: 11,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  modalDateDay: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f4f4f5',
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  timeSlot: {
    width: (SCREEN_WIDTH - 80) / 3,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeSlotBooked: {
    opacity: 0.3,
  },
  timeSlotSelected: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  timeSlotText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  summaryLabel: {
    fontSize: 13,
    color: '#a1a1aa',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 14,
    color: '#f4f4f5',
    fontWeight: '600',
    textAlign: 'right',
    maxWidth: '55%',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff000',
    paddingVertical: 14,
    borderRadius: 14,
  },
  nextBtnDisabled: {
    opacity: 0.4,
  },
  nextBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#040404',
  },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff000',
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#040404',
  },
});
