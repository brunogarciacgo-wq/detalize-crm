import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Image,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollBackground } from '../components/ScrollBackground';
import { GridBackground } from '../components/GridBackground';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  FadeInDown,
} from 'react-native-reanimated';
import { usePressAnim } from '../hooks/usePressAnim';
import {
  Car,
  Plus,
  CaretRight,
  PencilSimple,
  Trash,
  Star,
  ArrowLeft,
  X,
} from 'phosphor-react-native';
import { supabase } from '../lib/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Vehicle = {
  id: string;
  brand: string;
  model: string;
  year: string;
  color: string;
  plate: string;
  is_favorite: boolean;
  services: number;
  client_id: string;
};

const COLOR_DOT_MAP: Record<string, string> = {
  Prata: '#c0c0c0',
  Preto: '#1a1a1a',
  Branco: '#f5f5f5',
  Vermelho: '#dc2626',
  Azul: '#2563eb',
  Cinza: '#71717a',
  Amarelo: '#fff000',
  Verde: '#16a34a',
  Marrom: '#92400e',
  Bege: '#d4a574',
  Laranja: '#ea580c',
  Vinho: '#881337',
  Dourado: '#ca8a04',
};

function AddVehicleCard({ onPress }: { onPress: () => void }) {
  const press = usePressAnim(0.96);

  return (
    <Animated.View
      entering={FadeInDown.delay(100).duration(400)}
      style={[styles.addVehicleCardWrapper, press.animStyle]}
    >
      <TouchableOpacity
        style={styles.addVehicleCard}
        activeOpacity={1}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
      >
        <View style={styles.addIconCircle}>
          <Plus size={32} weight="bold" color="#040404" />
        </View>
        <Text style={styles.addVehicleTitle}>Adicionar Veiculo</Text>
        <Text style={styles.addVehicleSubtitle}>Cadastre um novo carro</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function EmptyState() {
  return (
    <View style={styles.emptyState}>
      <Car size={64} weight="thin" color="#52525b" />
      <Text style={styles.emptyTitle}>Nenhum veiculo cadastrado</Text>
      <Text style={styles.emptySubtitle}>
        Adicione seu primeiro veiculo para agendar servicos
      </Text>
    </View>
  );
}

type AddVehicleModalProps = {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: { brand: string; model: string; year: string; color: string; plate: string }) => void;
  submitting: boolean;
};

function AddVehicleModal({ visible, onClose, onSubmit, submitting }: AddVehicleModalProps) {
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [color, setColor] = useState('');
  const [plate, setPlate] = useState('');

  const handleSubmit = () => {
    if (!brand.trim() || !model.trim() || !plate.trim()) {
      Alert.alert('Campos obrigatorios', 'Preencha marca, modelo e placa.');
      return;
    }
    onSubmit({ brand: brand.trim(), model: model.trim(), year: year.trim(), color: color.trim(), plate: plate.trim().toUpperCase() });
  };

  const handleClose = () => {
    setBrand('');
    setModel('');
    setYear('');
    setColor('');
    setPlate('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Novo Veiculo</Text>
            <TouchableOpacity onPress={handleClose} style={styles.modalCloseBtn}>
              <X size={20} color="#a1a1aa" />
            </TouchableOpacity>
          </View>

          {/* Fields */}
          <View style={styles.modalFields}>
            <View style={styles.fieldRow}>
              <View style={styles.fieldHalf}>
                <Text style={styles.fieldLabel}>Marca *</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={brand}
                  onChangeText={setBrand}
                  placeholder="Ex: Toyota"
                  placeholderTextColor="#52525b"
                />
              </View>
              <View style={styles.fieldHalf}>
                <Text style={styles.fieldLabel}>Modelo *</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={model}
                  onChangeText={setModel}
                  placeholder="Ex: Corolla"
                  placeholderTextColor="#52525b"
                />
              </View>
            </View>

            <View style={styles.fieldRow}>
              <View style={styles.fieldHalf}>
                <Text style={styles.fieldLabel}>Ano</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={year}
                  onChangeText={setYear}
                  placeholder="Ex: 2024"
                  placeholderTextColor="#52525b"
                  keyboardType="numeric"
                  maxLength={4}
                />
              </View>
              <View style={styles.fieldHalf}>
                <Text style={styles.fieldLabel}>Cor</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={color}
                  onChangeText={setColor}
                  placeholder="Ex: Preto"
                  placeholderTextColor="#52525b"
                />
              </View>
            </View>

            <View>
              <Text style={styles.fieldLabel}>Placa *</Text>
              <TextInput
                style={styles.fieldInput}
                value={plate}
                onChangeText={setPlate}
                placeholder="Ex: ABC-1234"
                placeholderTextColor="#52525b"
                autoCapitalize="characters"
                maxLength={8}
              />
            </View>
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.modalSubmitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.8}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#040404" />
            ) : (
              <Text style={styles.modalSubmitText}>Cadastrar Veiculo</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function VehiclesScreen() {
  const router = useRouter();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [clientId, setClientId] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });

  const getColorDot = (color: string): string => {
    return COLOR_DOT_MAP[color] || '#fff000';
  };

  const fetchVehicles = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Find client record linked to this auth user
      const { data: client } = await supabase
        .from('clients')
        .select('id, owner_id')
        .eq('user_id', user.id)
        .single();

      if (!client) {
        setLoading(false);
        return;
      }

      setClientId(client.id);
      setOwnerId(client.owner_id);

      // Fetch vehicles for this client
      const { data: vehicleRows } = await supabase
        .from('vehicles')
        .select('id, brand, model, year, color, plate, is_favorite, client_id')
        .eq('client_id', client.id)
        .order('is_favorite', { ascending: false })
        .order('created_at', { ascending: false });

      if (!vehicleRows) {
        setVehicles([]);
        setLoading(false);
        return;
      }

      // Count services per vehicle
      const vehicleIds = vehicleRows.map(v => v.id);
      const { data: serviceCounts } = await supabase
        .from('services')
        .select('vehicle_id')
        .in('vehicle_id', vehicleIds.length > 0 ? vehicleIds : ['00000000-0000-0000-0000-000000000000']);

      const countMap: Record<string, number> = {};
      (serviceCounts || []).forEach(s => {
        if (s.vehicle_id) {
          countMap[s.vehicle_id] = (countMap[s.vehicle_id] || 0) + 1;
        }
      });

      const mapped: Vehicle[] = vehicleRows.map(v => ({
        id: v.id,
        brand: v.brand,
        model: v.model,
        year: v.year ? String(v.year) : '',
        color: v.color,
        plate: v.plate,
        is_favorite: v.is_favorite ?? false,
        services: countMap[v.id] || 0,
        client_id: v.client_id,
      }));

      setVehicles(mapped);
    } catch (err) {
      console.error('Error fetching vehicles:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const handleAddVehicle = async (data: { brand: string; model: string; year: string; color: string; plate: string }) => {
    if (!clientId || !ownerId) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from('vehicles').insert({
        client_id: clientId,
        owner_id: ownerId,
        brand: data.brand,
        model: data.model,
        year: data.year ? parseInt(data.year, 10) : null,
        color: data.color || 'Nao informada',
        plate: data.plate,
        is_favorite: false,
      });

      if (error) {
        Alert.alert('Erro', 'Nao foi possivel cadastrar o veiculo. Tente novamente.');
        console.error('Insert vehicle error:', error);
      } else {
        setShowAddModal(false);
        await fetchVehicles();
      }
    } catch (err) {
      Alert.alert('Erro', 'Erro inesperado ao cadastrar veiculo.');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteVehicle = (vehicleId: string, vehicleName: string) => {
    Alert.alert(
      'Remover Veiculo',
      `Tem certeza que deseja remover ${vehicleName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('vehicles')
                .delete()
                .eq('id', vehicleId);

              if (error) {
                Alert.alert('Erro', 'Nao foi possivel remover o veiculo.');
                console.error('Delete vehicle error:', error);
              } else {
                await fetchVehicles();
              }
            } catch (err) {
              Alert.alert('Erro', 'Erro inesperado ao remover veiculo.');
              console.error(err);
            }
          },
        },
      ],
    );
  };

  const handleToggleFavorite = async (vehicleId: string, currentValue: boolean) => {
    try {
      const { error } = await supabase
        .from('vehicles')
        .update({ is_favorite: !currentValue })
        .eq('id', vehicleId);

      if (error) {
        console.error('Toggle favorite error:', error);
      } else {
        await fetchVehicles();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} />
      <GridBackground />

      <SafeAreaView style={styles.safeArea}>
        <Animated.ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
        >
          {/* Header */}
          <Animated.View entering={FadeInDown.delay(0).duration(400)}>
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => router.back()}
                activeOpacity={0.7}
              >
                <ArrowLeft size={20} color="#f4f4f5" />
              </TouchableOpacity>

              <View style={styles.logoContainer}>
                <Image
                  source={require('../assets/reset-logo.png')}
                  style={styles.logoImage}
                  resizeMode="cover"
                />
              </View>

              {/* Spacer to balance the header */}
              <View style={styles.headerSpacer} />
            </View>

            <View style={styles.titleSection}>
              <Text style={styles.title}>Meus Veiculos</Text>
              <Text style={styles.subtitle}>
                {loading ? '...' : `${vehicles.length} veiculo${vehicles.length !== 1 ? 's' : ''} cadastrado${vehicles.length !== 1 ? 's' : ''}`}
              </Text>
            </View>
          </View>
          </Animated.View>

          {/* Add Vehicle Card */}
          <AddVehicleCard onPress={() => setShowAddModal(true)} />

          {/* Loading State */}
          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#fff000" />
              <Text style={styles.loadingText}>Carregando veiculos...</Text>
            </View>
          )}

          {/* Empty State */}
          {!loading && vehicles.length === 0 && <EmptyState />}

          {/* Vehicle Cards */}
          {!loading && vehicles.map((vehicle, i) => (
            <Animated.View
              key={vehicle.id}
              entering={FadeInDown.delay(200 + i * 100).duration(400)}
              style={styles.vehicleCardWrapper}
            >
              <LinearGradient
                colors={['#0c0c0c', '#080808']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.vehicleCard}
              >
                {/* Favorite badge */}
                <TouchableOpacity
                  style={[
                    styles.favoriteBadge,
                    !vehicle.is_favorite && styles.favoriteBadgeInactive,
                  ]}
                  onPress={() => handleToggleFavorite(vehicle.id, vehicle.is_favorite)}
                  activeOpacity={0.7}
                >
                  <Star
                    size={16}
                    weight={vehicle.is_favorite ? 'fill' : 'regular'}
                    color={vehicle.is_favorite ? '#040404' : '#52525b'}
                  />
                </TouchableOpacity>

                {/* Yellow accent line at top */}
                <LinearGradient
                  colors={['transparent', 'rgba(255,240,0,0.5)', 'transparent']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.accentLine}
                />

                <View style={styles.vehicleContent}>
                  {/* Vehicle icon and info */}
                  <View style={styles.vehicleInfoRow}>
                    <LinearGradient
                      colors={['rgba(255,240,0,0.1)', 'rgba(255,240,0,0.02)']}
                      style={styles.carIconContainer}
                    >
                      <Car size={32} weight="fill" color="#fff000" />
                    </LinearGradient>

                    <View style={styles.vehicleDetails}>
                      <Text style={styles.vehicleBrand}>{vehicle.brand}</Text>
                      <Text style={styles.vehicleModelYear}>
                        {vehicle.model}{vehicle.year ? ` \u00b7 ${vehicle.year}` : ''}
                      </Text>

                      <View style={styles.colorPlateRow}>
                        <View style={styles.colorInfo}>
                          <View
                            style={[
                              styles.colorDot,
                              { backgroundColor: getColorDot(vehicle.color) },
                            ]}
                          />
                          <Text style={styles.colorText}>{vehicle.color}</Text>
                        </View>
                        <View style={styles.divider} />
                        <Text style={styles.plateText}>{vehicle.plate}</Text>
                      </View>
                    </View>
                  </View>

                  {/* Stats and actions */}
                  <View style={styles.statsActions}>
                    <View style={styles.serviceCount}>
                      <Text style={styles.serviceNumber}>{vehicle.services}</Text>
                      <Text style={styles.serviceLabel}>SERVICOS</Text>
                    </View>

                    <View style={styles.actionButtons}>
                      <TouchableOpacity
                        style={styles.deleteButton}
                        activeOpacity={0.7}
                        onPress={() => handleDeleteVehicle(vehicle.id, `${vehicle.brand} ${vehicle.model}`)}
                      >
                        <Trash size={16} color="#ff4444" />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.bookButton}
                        activeOpacity={0.8}
                        onPress={() => router.push('/booking' as any)}
                      >
                        <Text style={styles.bookButtonText}>Agendar</Text>
                        <CaretRight size={16} color="#040404" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </LinearGradient>
            </Animated.View>
          ))}

          {/* Tip Card */}
          {!loading && (
          <Animated.View entering={FadeInDown.delay(500).duration(400)}>
          <View style={styles.tipCard}>
            <View style={styles.tipRow}>
              <Text style={styles.tipDiamond}>{'\u25C8'}</Text>
              <View style={styles.tipContent}>
                <Text style={styles.tipTitle}>Dica Reset</Text>
                <Text style={styles.tipText}>
                  Marque seu veiculo favorito com a estrela para agendar
                  servicos mais rapidamente. Voce tambem
                  pode cadastrar multiplos veiculos.
                </Text>
              </View>
            </View>
          </View>
          </Animated.View>
          )}
        </Animated.ScrollView>
      </SafeAreaView>

      {/* Add Vehicle Modal */}
      <AddVehicleModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleAddVehicle}
        submitting={submitting}
      />
    </View>
  );
}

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
    paddingBottom: 40,
  },

  // Header
  header: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.4)',
    overflow: 'hidden',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  logoImage: {
    width: 48,
    height: 48,
  },
  headerSpacer: {
    width: 40,
  },
  titleSection: {
    marginBottom: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#f4f4f5',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#a1a1aa',
  },

  // Loading
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: '#52525b',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#a1a1aa',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#52525b',
    textAlign: 'center',
    lineHeight: 18,
  },

  // Add Vehicle Card
  addVehicleCardWrapper: {
    marginHorizontal: 24,
    marginBottom: 16,
  },
  addVehicleCard: {
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,240,0,0.3)',
    backgroundColor: 'rgba(255,240,0,0.02)',
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 8,
  },
  addVehicleTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    marginBottom: 4,
  },
  addVehicleSubtitle: {
    fontSize: 12,
    color: '#a1a1aa',
  },

  // Vehicle Card
  vehicleCardWrapper: {
    marginHorizontal: 24,
    marginBottom: 16,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    position: 'relative',
  },
  vehicleCard: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  favoriteBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  favoriteBadgeInactive: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    shadowOpacity: 0,
    elevation: 0,
  },
  accentLine: {
    height: 3,
  },
  vehicleContent: {
    padding: 24,
  },
  vehicleInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  carIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  vehicleDetails: {
    flex: 1,
  },
  vehicleBrand: {
    fontSize: 20,
    fontWeight: '900',
    color: '#f4f4f5',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  vehicleModelYear: {
    fontSize: 16,
    color: '#a1a1aa',
    fontWeight: '500',
    marginBottom: 8,
  },
  colorPlateRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  colorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    marginRight: 6,
  },
  colorText: {
    fontSize: 12,
    color: '#52525b',
  },
  divider: {
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 12,
  },
  plateText: {
    fontSize: 12,
    color: '#52525b',
    fontFamily: 'monospace',
  },

  // Stats & Actions
  statsActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  serviceCount: {
    alignItems: 'flex-start',
  },
  serviceNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: '#fff000',
  },
  serviceLabel: {
    fontSize: 9,
    color: '#52525b',
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,0,0,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,0,0,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookButton: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#fff000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  bookButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#040404',
  },

  // Tip Card
  tipCard: {
    marginHorizontal: 24,
    marginTop: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(255,240,0,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.1)',
    padding: 20,
  },
  tipRow: {
    flexDirection: 'row',
    gap: 12,
  },
  tipDiamond: {
    fontSize: 20,
    color: '#fff000',
    marginTop: 2,
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff000',
    marginBottom: 4,
  },
  tipText: {
    fontSize: 12,
    color: '#a1a1aa',
    lineHeight: 18,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: '#0c0c0c',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f4f4f5',
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFields: {
    gap: 16,
    marginBottom: 24,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 12,
  },
  fieldHalf: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#a1a1aa',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  fieldInput: {
    height: 48,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#f4f4f5',
  },
  modalSubmitBtn: {
    height: 52,
    backgroundColor: '#fff000',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  modalSubmitText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#040404',
  },
});
