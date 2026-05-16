import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Modal,
  TextInput,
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
  withTiming,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import {
  MagnifyingGlass,
  Users,
  Phone as PhoneIcon,
  WhatsappLogo,
  CalendarPlus,
  CaretDown,
  CaretUp,
  Plus,
  X,
  UserPlus,
  CheckCircle,
  Star,
  Car,
  Motorcycle,
  Jeep,
  Wrench,
  CurrencyDollar,
  CalendarBlank,
  Clock,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { ScrollBackground } from '../../components/ScrollBackground';
import { GridBackground } from '../../components/GridBackground';
import { Haptics } from '../../lib/haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ─── Types ───────────────────────────────────────────────────────────────────

interface Client {
  id: string;
  name: string;
  phone: string;
  created_at: string;
}

interface ClientVehicle {
  id: string;
  brand: string;
  model: string;
  plate?: string;
  color?: string;
  vehicle_type?: string;
}

interface ClientService {
  service_date: string;
  service_type: string;
  value: number;
}

interface ClientStats {
  totalServices: number;
  lastServiceDate: string | null;
  totalInvested: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCurrency(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatDateRelative(dateStr: string): string {
  if (!dateStr) return 'Nunca';
  const date = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';
  if (diffDays < 7) return `${diffDays} dias atras`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} sem. atras`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} meses atras`;
  return formatDate(dateStr);
}

// ─── Avatar Colors (consistent per name) ─────────────────────────────────────

const AVATAR_COLORS = [
  '#fff000', '#3b82f6', '#22c55e', '#8b5cf6',
  '#f97316', '#ec4899', '#14b8a6', '#f43f5e',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

// ─── Vehicle Icon ────────────────────────────────────────────────────────────

function VehicleIcon({ type, size = 14, color = '#a1a1aa' }: { type?: string; size?: number; color?: string }) {
  if (type === 'moto_comum' || type === 'moto_esportiva') {
    return <Motorcycle size={size} weight="bold" color={color} />;
  }
  if (type === 'suv') {
    return <Jeep size={size} weight="bold" color={color} />;
  }
  return <Car size={size} weight="bold" color={color} />;
}

// ─── Expandable Client Card ──────────────────────────────────────────────────

function ClientCard({
  client,
  index,
  onWhatsApp,
  onCall,
  onSchedule,
}: {
  client: Client;
  index: number;
  onWhatsApp: (phone: string) => void;
  onCall: (phone: string) => void;
  onSchedule: (client: Client) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [stats, setStats] = useState<ClientStats>({ totalServices: 0, lastServiceDate: null, totalInvested: 0 });
  const [vehicles, setVehicles] = useState<ClientVehicle[]>([]);
  const [recentServices, setRecentServices] = useState<ClientService[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsLoaded, setDetailsLoaded] = useState(false);

  const expandHeight = useSharedValue(0);
  const expandOpacity = useSharedValue(0);

  const avatarColor = getAvatarColor(client.name);

  // Fetch stats on mount (lightweight)
  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      // Get service count + total invested
      const { data: servicesData, error: servicesError } = await supabase
        .from('services')
        .select('value')
        .eq('client_id', client.id);

      if (!servicesError && servicesData) {
        const total = servicesData.reduce((sum: number, s: any) => sum + (parseFloat(s.value) || 0), 0);
        setStats((prev) => ({
          ...prev,
          totalServices: servicesData.length,
          totalInvested: total,
        }));
      }

      // Get last service date
      const { data: lastData, error: lastError } = await supabase
        .from('services')
        .select('service_date')
        .eq('client_id', client.id)
        .order('service_date', { ascending: false })
        .limit(1);

      if (!lastError && lastData && lastData.length > 0) {
        setStats((prev) => ({
          ...prev,
          lastServiceDate: lastData[0].service_date,
        }));
      }
    } catch (e) {
      console.log('Stats error:', e);
    }
  }, [client.id]);

  // Fetch full details on expand
  const fetchDetails = useCallback(async () => {
    if (detailsLoaded) return;
    setLoadingDetails(true);

    try {
      // Vehicles
      const { data: vehiclesData, error: vehiclesError } = await supabase
        .from('vehicles')
        .select('id, brand, model, plate, color, vehicle_type')
        .eq('client_id', client.id);

      if (!vehiclesError) setVehicles(vehiclesData || []);

      // Recent 5 services
      const { data: servicesData, error: servicesError } = await supabase
        .from('services')
        .select('service_date, service_type, value')
        .eq('client_id', client.id)
        .order('service_date', { ascending: false })
        .limit(5);

      if (!servicesError) setRecentServices(servicesData || []);

      setDetailsLoaded(true);
    } catch (e) {
      console.log('Details error:', e);
    } finally {
      setLoadingDetails(false);
    }
  }, [client.id, detailsLoaded]);

  const toggleExpand = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!expanded) {
      fetchDetails();
      expandHeight.value = withSpring(1, { stiffness: 200, damping: 20 });
      expandOpacity.value = withTiming(1, { duration: 300 });
    } else {
      expandHeight.value = withSpring(0, { stiffness: 200, damping: 20 });
      expandOpacity.value = withTiming(0, { duration: 200 });
    }
    setExpanded(!expanded);
  }, [expanded, fetchDetails, expandHeight, expandOpacity]);

  const expandAnimStyle = useAnimatedStyle(() => ({
    opacity: expandOpacity.value,
    maxHeight: expandHeight.value * 500,
    overflow: 'hidden',
  }));

  return (
    <Animated.View entering={FadeInDown.delay(index * 80).duration(400).springify()}>
      <LinearGradient
        colors={['#0c0c0c', '#080808'] as const}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={clientCardStyles.card}
      >
        {/* Main row */}
        <TouchableOpacity
          style={clientCardStyles.mainRow}
          onPress={toggleExpand}
          activeOpacity={0.7}
        >
          {/* Avatar */}
          <View style={[clientCardStyles.avatar, { backgroundColor: avatarColor }]}>
            <Text style={clientCardStyles.avatarText}>
              {client.name[0].toUpperCase()}
            </Text>
          </View>

          {/* Name + Phone */}
          <View style={clientCardStyles.info}>
            <Text style={clientCardStyles.name} numberOfLines={1}>{client.name}</Text>
            <Text style={clientCardStyles.phone}>{client.phone}</Text>
          </View>

          {/* Expand chevron */}
          <View style={clientCardStyles.chevron}>
            {expanded ? (
              <CaretUp size={18} weight="bold" color="#a1a1aa" />
            ) : (
              <CaretDown size={18} weight="bold" color="#a1a1aa" />
            )}
          </View>
        </TouchableOpacity>

        {/* Stats row */}
        <View style={clientCardStyles.statsRow}>
          <View style={clientCardStyles.statItem}>
            <Wrench size={12} color="#a1a1aa" />
            <Text style={clientCardStyles.statText}>{stats.totalServices} servicos</Text>
          </View>
          <View style={clientCardStyles.statDot} />
          <View style={clientCardStyles.statItem}>
            <CalendarBlank size={12} color="#a1a1aa" />
            <Text style={clientCardStyles.statText}>
              {stats.lastServiceDate ? formatDateRelative(stats.lastServiceDate) : 'Nunca'}
            </Text>
          </View>
          <View style={clientCardStyles.statDot} />
          <View style={clientCardStyles.statItem}>
            <CurrencyDollar size={12} color="#fff000" />
            <Text style={[clientCardStyles.statText, { color: '#fff000' }]}>
              {formatCurrency(stats.totalInvested)}
            </Text>
          </View>
        </View>

        {/* Expanded section */}
        <Animated.View style={expandAnimStyle}>
          {expanded && (
            <View style={clientCardStyles.expandedContent}>
              {loadingDetails ? (
                <ActivityIndicator size="small" color="#fff000" style={{ paddingVertical: 20 }} />
              ) : (
                <>
                  {/* Vehicles */}
                  {vehicles.length > 0 && (
                    <View style={clientCardStyles.section}>
                      <Text style={clientCardStyles.sectionTitle}>Veiculos</Text>
                      {vehicles.map((v) => (
                        <View key={v.id} style={clientCardStyles.vehicleRow}>
                          <VehicleIcon type={v.vehicle_type} size={14} color="#a1a1aa" />
                          <Text style={clientCardStyles.vehicleText}>
                            {v.brand} {v.model}
                          </Text>
                          {v.plate && (
                            <View style={clientCardStyles.plateBadge}>
                              <Text style={clientCardStyles.plateText}>{v.plate}</Text>
                            </View>
                          )}
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Recent services */}
                  {recentServices.length > 0 && (
                    <View style={clientCardStyles.section}>
                      <Text style={clientCardStyles.sectionTitle}>Ultimos Servicos</Text>
                      {recentServices.map((svc, idx) => (
                        <View key={idx} style={clientCardStyles.serviceRow}>
                          <View style={clientCardStyles.serviceLeft}>
                            <Text style={clientCardStyles.serviceDate}>{formatDate(svc.service_date)}</Text>
                            <Text style={clientCardStyles.serviceType} numberOfLines={1}>{svc.service_type}</Text>
                          </View>
                          <Text style={clientCardStyles.serviceValue}>{formatCurrency(svc.value)}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {vehicles.length === 0 && recentServices.length === 0 && (
                    <Text style={clientCardStyles.emptyDetails}>
                      Nenhum veiculo ou servico registrado
                    </Text>
                  )}

                  {/* Action buttons */}
                  <View style={clientCardStyles.actionsRow}>
                    <TouchableOpacity
                      style={clientCardStyles.actionBtnGreen}
                      onPress={() => onWhatsApp(client.phone)}
                      activeOpacity={0.7}
                    >
                      <WhatsappLogo size={16} weight="fill" color="#fff" />
                      <Text style={clientCardStyles.actionBtnGreenText}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={clientCardStyles.actionBtnYellow}
                      onPress={() => onSchedule(client)}
                      activeOpacity={0.7}
                    >
                      <CalendarPlus size={16} weight="bold" color="#040404" />
                      <Text style={clientCardStyles.actionBtnYellowText}>Agendar</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={clientCardStyles.actionBtnBlue}
                      onPress={() => onCall(client.phone)}
                      activeOpacity={0.7}
                    >
                      <PhoneIcon size={16} weight="bold" color="#fff" />
                      <Text style={clientCardStyles.actionBtnBlueText}>Ligar</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          )}
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}

const clientCardStyles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#040404',
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    letterSpacing: -0.2,
  },
  phone: {
    fontSize: 13,
    color: '#a1a1aa',
    marginTop: 2,
  },
  chevron: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 6,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '500',
  },
  statDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#333',
  },
  expandedContent: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a1a1aa',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  vehicleText: {
    fontSize: 14,
    color: '#f4f4f5',
    fontWeight: '500',
    flex: 1,
  },
  plateBadge: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  plateText: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)',
  },
  serviceLeft: {
    flex: 1,
    gap: 2,
  },
  serviceDate: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '500',
  },
  serviceType: {
    fontSize: 13,
    color: '#f4f4f5',
    fontWeight: '500',
  },
  serviceValue: {
    fontSize: 14,
    color: '#fff000',
    fontWeight: '700',
    marginLeft: 12,
  },
  emptyDetails: {
    fontSize: 13,
    color: '#71717a',
    textAlign: 'center',
    paddingVertical: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  actionBtnGreen: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#22c55e',
    paddingVertical: 10,
    borderRadius: 12,
  },
  actionBtnGreenText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  actionBtnYellow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#fff000',
    paddingVertical: 10,
    borderRadius: 12,
  },
  actionBtnYellowText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#040404',
  },
  actionBtnBlue: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#3b82f6',
    paddingVertical: 10,
    borderRadius: 12,
  },
  actionBtnBlueText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
});

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function ClientesScreen() {
  const router = useRouter();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  // ── State ──
  const [clients, setClients] = useState<Client[]>([]);
  const [filteredClients, setFilteredClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);

  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Fetch clients ──
  const fetchClients = useCallback(async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const ownerId = userData?.user?.id;
      if (!ownerId) return;

      const { data, error } = await supabase
        .from('clients')
        .select('id, name, phone, created_at')
        .eq('owner_id', ownerId)
        .order('name', { ascending: true });

      if (error) {
        console.log('Clients fetch error:', error.message);
        return;
      }

      setClients(data || []);
      setFilteredClients(data || []);
    } catch (e) {
      console.log('Clients error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchClients();
  }, [fetchClients]);

  // ── Search (debounced, local filter) ──
  const handleSearch = useCallback((text: string) => {
    setSearchText(text);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);

    searchTimeout.current = setTimeout(() => {
      if (!text.trim()) {
        setFilteredClients(clients);
        return;
      }
      const lower = text.toLowerCase();
      const filtered = clients.filter(
        (c) =>
          c.name.toLowerCase().includes(lower) ||
          c.phone.includes(text)
      );
      setFilteredClients(filtered);
    }, 300);
  }, [clients]);

  // ── Actions ──
  const handleWhatsApp = useCallback((phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    const url = `https://wa.me/55${cleaned}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Erro', 'Nao foi possivel abrir o WhatsApp.');
    });
  }, []);

  const handleCall = useCallback((phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    Linking.openURL(`tel:${cleaned}`).catch(() => {
      Alert.alert('Erro', 'Nao foi possivel realizar a ligacao.');
    });
  }, []);

  const handleSchedule = useCallback((client: Client) => {
    // Navigate to agenda tab (the tab bar handles this in Expo Router)
    router.push('/detailer/agenda');
  }, [router]);

  // ── Create client ──
  const handleCreateClient = useCallback(async () => {
    if (!newName.trim() || !newPhone.trim()) {
      Alert.alert('Erro', 'Preencha nome e telefone.');
      return;
    }
    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const ownerId = userData?.user?.id;
      if (!ownerId) {
        setSubmitting(false);
        return;
      }

      const { error } = await supabase
        .from('clients')
        .insert({
          name: newName.trim(),
          phone: newPhone.trim(),
          owner_id: ownerId,
        });

      if (error) {
        Alert.alert('Erro', 'Nao foi possivel cadastrar o cliente.');
        setSubmitting(false);
        return;
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModalVisible(false);
      setNewName('');
      setNewPhone('');
      setSearchText('');

      // Show toast
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 3000);

      fetchClients();
    } catch (e) {
      console.log('Create client error:', e);
      Alert.alert('Erro', 'Erro inesperado.');
    } finally {
      setSubmitting(false);
    }
  }, [newName, newPhone, fetchClients]);

  // ── Render item ──
  const renderClient = useCallback(({ item, index }: { item: Client; index: number }) => (
    <ClientCard
      client={item}
      index={index}
      onWhatsApp={handleWhatsApp}
      onCall={handleCall}
      onSchedule={handleSchedule}
    />
  ), [handleWhatsApp, handleCall, handleSchedule]);

  const keyExtractor = useCallback((item: Client) => item.id, []);

  // ── Render ──
  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} totalHeight={3000} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>Clientes</Text>
            {!loading && (
              <View style={styles.headerCountBadge}>
                <Text style={styles.headerCountText}>{filteredClients.length}</Text>
              </View>
            )}
          </View>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => {
              setModalVisible(true);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
            activeOpacity={0.7}
          >
            <Plus size={18} weight="bold" color="#040404" />
          </TouchableOpacity>
        </Animated.View>

        {/* Search bar */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.searchWrapper}>
          <View style={styles.searchContainer}>
            <MagnifyingGlass size={18} color="#a1a1aa" />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por nome ou telefone..."
              placeholderTextColor="#555"
              value={searchText}
              onChangeText={handleSearch}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => handleSearch('')}>
                <X size={16} color="#a1a1aa" />
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>

        {/* Content */}
        {loading ? (
          <View style={styles.loadingCenter}>
            <ActivityIndicator size="large" color="#fff000" />
          </View>
        ) : filteredClients.length === 0 ? (
          <Animated.View entering={FadeInUp.delay(200).duration(500)} style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Users size={40} weight="light" color="#555" />
            </View>
            <Text style={styles.emptyTitle}>
              {searchText ? 'Nenhum cliente encontrado' : 'Nenhum cliente'}
            </Text>
            <Text style={styles.emptyDesc}>
              {searchText
                ? 'Tente buscar com outro nome ou telefone.'
                : 'Cadastre seu primeiro cliente tocando no botao "+" acima.'}
            </Text>
          </Animated.View>
        ) : (
          <Animated.FlatList
            data={filteredClients}
            renderItem={renderClient}
            keyExtractor={keyExtractor}
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#fff000"
                colors={['#fff000']}
              />
            }
            initialNumToRender={10}
            maxToRenderPerBatch={8}
            windowSize={5}
          />
        )}

        {/* Success Toast */}
        {toastVisible && (
          <Animated.View entering={SlideInUp.duration(300)} style={styles.toast}>
            <CheckCircle size={20} weight="fill" color="#22c55e" />
            <Text style={styles.toastText}>Cliente cadastrado com sucesso!</Text>
          </Animated.View>
        )}
      </SafeAreaView>

      {/* ─── Create Client Modal ─── */}
      <Modal visible={modalVisible} animationType="slide" transparent statusBarTranslucent>
        <View style={modalStyles.overlay}>
          <Animated.View entering={SlideInUp.duration(400)} style={modalStyles.container}>
            {/* Modal Header */}
            <View style={modalStyles.header}>
              <View style={modalStyles.headerLeft}>
                <View style={modalStyles.headerIcon}>
                  <UserPlus size={20} weight="bold" color="#fff000" />
                </View>
                <Text style={modalStyles.headerTitle}>Novo Cliente</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setModalVisible(false);
                  setNewName('');
                  setNewPhone('');
                }}
                style={modalStyles.closeBtn}
              >
                <X size={22} weight="bold" color="#a1a1aa" />
              </TouchableOpacity>
            </View>

            {/* Form */}
            <View style={modalStyles.form}>
              <Text style={modalStyles.fieldLabel}>Nome completo</Text>
              <TextInput
                style={modalStyles.textInput}
                placeholder="Ex: Joao Silva"
                placeholderTextColor="#555"
                value={newName}
                onChangeText={setNewName}
                autoCapitalize="words"
                autoFocus
              />

              <Text style={modalStyles.fieldLabel}>Telefone</Text>
              <TextInput
                style={modalStyles.textInput}
                placeholder="(17) 99999-9999"
                placeholderTextColor="#555"
                value={newPhone}
                onChangeText={setNewPhone}
                keyboardType="phone-pad"
              />

              {/* Submit */}
              <TouchableOpacity
                style={[
                  modalStyles.submitBtn,
                  (!newName.trim() || !newPhone.trim()) && modalStyles.submitBtnDisabled,
                ]}
                onPress={handleCreateClient}
                disabled={submitting || !newName.trim() || !newPhone.trim()}
                activeOpacity={0.7}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#040404" />
                ) : (
                  <>
                    <CheckCircle size={18} weight="fill" color="#040404" />
                    <Text style={modalStyles.submitBtnText}>Cadastrar Cliente</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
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
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: -0.5,
  },
  headerCountBadge: {
    backgroundColor: 'rgba(255,240,0,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.2)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  headerCountText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff000',
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 12,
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
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#f4f4f5',
  },
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 20,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  container: {
    backgroundColor: '#0a0a0a',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,240,0,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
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
    marginBottom: 18,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff000',
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 4,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  submitBtnDisabled: {
    opacity: 0.4,
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#040404',
  },
});
