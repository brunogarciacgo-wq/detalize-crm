import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Dimensions,
  Linking,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import ReAnimated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing as REasing,
  useAnimatedScrollHandler,
} from 'react-native-reanimated';
import {
  Package,
  Drop,
  Star,
  Wrench,
  CheckCircle,
  CheckSquare,
  Square,
  Camera,
  X,
  Clock,
  Phone,
  WhatsappLogo,
  CurrencyDollar,
  Car,
  Timer,
  Check,
  Warning,
} from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Haptics } from '../../lib/haptics';
import { supabase } from '../../lib/supabase';
import { ScrollBackground } from '../../components/ScrollBackground';
import { GridBackground } from '../../components/GridBackground';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ──────────────────────────────────────────────────────────────────

type AppointmentFull = {
  id: string;
  appointment_time: string;
  service_type: string;
  vehicle_type: string;
  license_plate?: string;
  price?: number;
  duration?: number;
  current_status?: string;
  status?: string;
  client_id?: string;
  owner_id?: string;
  clients?: {
    name: string;
    phone?: string;
  };
};

type ChecklistItem = {
  id: string;
  label: string;
  required: boolean;
  completed: boolean;
};

type ServicePhoto = {
  id: string;
  file_path: string;
  photo_type: 'before' | 'after';
  created_at: string;
  url?: string;
};

type StatusUpdate = {
  id: string;
  status: string;
  created_at: string;
};

// ─── Constants ──────────────────────────────────────────────────────────────

const STATUS_STEPS = [
  { key: 'received', label: 'Recebido', IconComp: Package },
  { key: 'washing', label: 'Lavagem', IconComp: Drop },
  { key: 'polishing', label: 'Polimento', IconComp: Star },
  { key: 'finishing', label: 'Finalizacao', IconComp: Wrench },
  { key: 'ready', label: 'Pronto', IconComp: CheckCircle },
];

const STATUS_ORDER = STATUS_STEPS.map((s) => s.key);

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatPrice(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ─── SkeletonPulse ──────────────────────────────────────────────────────────

function SkeletonPulse({ width, height, borderRadius = 8, style }: any) {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 800, easing: REasing.inOut(REasing.ease) }),
        withTiming(0.3, { duration: 800, easing: REasing.inOut(REasing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <ReAnimated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: 'rgba(255,255,255,0.08)',
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

// ─── PulseGlow for Active Status ────────────────────────────────────────────

function PulseGlow({ active }: { active: boolean }) {
  const glowScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.4);

  useEffect(() => {
    if (active) {
      glowScale.value = withRepeat(
        withSequence(
          withTiming(1.3, { duration: 1000, easing: REasing.inOut(REasing.ease) }),
          withTiming(1, { duration: 1000, easing: REasing.inOut(REasing.ease) })
        ),
        -1,
        false
      );
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.8, { duration: 1000, easing: REasing.inOut(REasing.ease) }),
          withTiming(0.3, { duration: 1000, easing: REasing.inOut(REasing.ease) })
        ),
        -1,
        false
      );
    }
  }, [active]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
    opacity: glowOpacity.value,
  }));

  if (!active) return null;

  return (
    <ReAnimated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: '#fff000',
        },
        animatedStyle,
      ]}
    />
  );
}

// ─── SuccessCircle Animation ────────────────────────────────────────────────

function SuccessCircle({ onComplete }: { onComplete: () => void }) {
  const rings = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;
  const centerScale = useRef(new Animated.Value(0)).current;
  const centerOpacity = useRef(new Animated.Value(0)).current;
  const sparkles = useRef(
    Array.from({ length: 8 }, () => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      scale: new Animated.Value(0),
      opacity: new Animated.Value(1),
    }))
  ).current;

  useEffect(() => {
    // Center circle pop in
    Animated.parallel([
      Animated.spring(centerScale, {
        toValue: 1,
        tension: 80,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(centerOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    // Pulsing rings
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

    // Sparkle explosion
    Animated.parallel(
      sparkles.map((s, i) => {
        const angle = (i / 8) * Math.PI * 2;
        return Animated.sequence([
          Animated.delay(400 + i * 50),
          Animated.parallel([
            Animated.timing(s.scale, { toValue: 1, duration: 200, useNativeDriver: true }),
            Animated.timing(s.x, {
              toValue: Math.cos(angle) * 70,
              duration: 900,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(s.y, {
              toValue: Math.sin(angle) * 70,
              duration: 900,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(s.opacity, {
              toValue: 0,
              duration: 500,
              delay: 400,
              useNativeDriver: true,
            }),
          ]),
        ]);
      })
    ).start();

    // Auto-navigate after 2.5s
    const timer = setTimeout(onComplete, 2500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.successOverlay}>
      <View style={styles.successContainer}>
        {/* Pulsing rings */}
        {rings.map((ring, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: 110 + i * 36,
              height: 110 + i * 36,
              borderRadius: (110 + i * 36) / 2,
              borderWidth: 2,
              borderColor: '#fff000',
              opacity: ring.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.7, 0.1, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }],
            }}
          />
        ))}

        {/* Main circle */}
        <Animated.View
          style={{
            width: 90,
            height: 90,
            borderRadius: 45,
            backgroundColor: '#fff000',
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: centerScale }],
            opacity: centerOpacity,
            shadowColor: '#fff000',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.6,
            shadowRadius: 30,
            elevation: 12,
          }}
        >
          <Check size={40} weight="bold" color="#040404" />
        </Animated.View>

        {/* Sparkles */}
        {sparkles.map((s, i) => (
          <Animated.View
            key={`sparkle-${i}`}
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: '#fff000',
              transform: [
                { translateX: s.x },
                { translateY: s.y },
                { scale: s.scale },
              ],
              opacity: s.opacity,
            }}
          />
        ))}

        <Animated.Text
          style={{
            color: '#f4f4f5',
            fontSize: 18,
            fontWeight: '700',
            marginTop: 24,
            opacity: centerOpacity,
          }}
        >
          Servico Finalizado!
        </Animated.Text>
        <Animated.Text
          style={{
            color: '#71717a',
            fontSize: 13,
            marginTop: 6,
            opacity: centerOpacity,
          }}
        >
          O cliente sera notificado
        </Animated.Text>
      </View>
    </View>
  );
}

// ─── Toast Component ────────────────────────────────────────────────────────

function Toast({ message, visible }: { message: string; visible: boolean }) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-20);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 200 });
      translateY.value = withTiming(0, { duration: 200 });
      const timer = setTimeout(() => {
        opacity.value = withTiming(0, { duration: 300 });
        translateY.value = withTiming(-20, { duration: 300 });
      }, 1800);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!visible) return null;

  return (
    <ReAnimated.View style={[styles.toast, animatedStyle]}>
      <CheckCircle size={16} weight="fill" color="#22c55e" />
      <Text style={styles.toastText}>{message}</Text>
    </ReAnimated.View>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function ServicoScreen() {
  const router = useRouter();
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<AppointmentFull[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Status
  const [statusUpdates, setStatusUpdates] = useState<StatusUpdate[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  // Checklist
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);

  // Photos
  const [photos, setPhotos] = useState<ServicePhoto[]>([]);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  // UI state
  const [showSuccess, setShowSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Stagger animations for checklist
  const checklistAnims = useRef<Animated.Value[]>([]).current;

  const selected = appointments.find((a) => a.id === selectedId);
  const currentStatus = selected?.current_status || null;
  const currentStatusIndex = currentStatus ? STATUS_ORDER.indexOf(currentStatus) : -1;

  // ─── Data Fetching ──────────────────────────────────────────────────────

  useEffect(() => {
    loadActiveServices();
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadServiceData(selectedId);
    }
  }, [selectedId]);

  const loadActiveServices = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      setUserId(user.id);

      const today = getTodayISO();

      const { data, error } = await supabase
        .from('appointments')
        .select(`
          id,
          appointment_time,
          service_type,
          vehicle_type,
          license_plate,
          price,
          duration,
          current_status,
          status,
          client_id,
          owner_id,
          clients ( name, phone )
        `)
        .eq('appointment_date', today)
        .eq('owner_id', user.id)
        .in('status', ['in_progress', 'pending'])
        .order('appointment_time');

      if (error) {
        console.log('Load active services error:', error.message);
        setLoading(false);
        return;
      }

      const mapped = (data || []) as AppointmentFull[];
      setAppointments(mapped);

      if (mapped.length > 0 && !selectedId) {
        setSelectedId(mapped[0].id);
      }
    } catch (e) {
      console.log('Load services error:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadServiceData = async (serviceId: string) => {
    const appt = appointments.find((a) => a.id === serviceId);
    if (!appt) return;

    // Parallel fetch: status updates, checklist, photos
    const [statusRes, checklistRes, progressRes, photosRes] = await Promise.all([
      supabase
        .from('service_status_updates')
        .select('id, status, created_at')
        .eq('service_id', serviceId)
        .order('created_at'),
      supabase
        .from('service_checklists')
        .select('id, items')
        .eq('owner_id', appt.owner_id || userId || '')
        .eq('service_type', appt.service_type)
        .limit(1)
        .maybeSingle(),
      supabase
        .from('service_checklist_progress')
        .select('id, completed_items')
        .eq('service_id', serviceId)
        .limit(1)
        .maybeSingle(),
      supabase
        .from('service_photos')
        .select('id, file_path, photo_type, created_at')
        .eq('service_id', serviceId)
        .order('created_at'),
    ]);

    // Status updates
    setStatusUpdates(statusRes.data || []);

    // Checklist
    const completedSet = new Set<string>(progressRes.data?.completed_items || []);

    if (checklistRes.data?.items && Array.isArray(checklistRes.data.items)) {
      const items: ChecklistItem[] = checklistRes.data.items.map((item: any, idx: number) => ({
        id: item.id || `item_${idx}`,
        label: item.label || item.name || `Item ${idx + 1}`,
        required: item.required !== false,
        completed: completedSet.has(item.id || `item_${idx}`),
      }));
      setChecklistItems(items);
      // Init stagger anims
      while (checklistAnims.length < items.length) {
        checklistAnims.push(new Animated.Value(0));
      }
      runChecklistStagger(items.length);
    } else {
      const defaults: ChecklistItem[] = [
        { id: 'recepcao', label: 'Recepcao do veiculo', required: true, completed: completedSet.has('recepcao') },
        { id: 'inspecao', label: 'Inspecao visual externa', required: true, completed: completedSet.has('inspecao') },
        { id: 'lavagem', label: 'Lavagem completa', required: true, completed: completedSet.has('lavagem') },
        { id: 'descontaminacao', label: 'Descontaminacao da pintura', required: false, completed: completedSet.has('descontaminacao') },
        { id: 'polimento', label: 'Polimento', required: true, completed: completedSet.has('polimento') },
        { id: 'cera', label: 'Aplicacao de cera/selante', required: false, completed: completedSet.has('cera') },
        { id: 'interior', label: 'Limpeza interior', required: true, completed: completedSet.has('interior') },
        { id: 'vidros', label: 'Limpeza de vidros', required: true, completed: completedSet.has('vidros') },
        { id: 'pneus', label: 'Pretinho nos pneus', required: false, completed: completedSet.has('pneus') },
        { id: 'final_check', label: 'Inspecao final', required: true, completed: completedSet.has('final_check') },
      ];
      setChecklistItems(defaults);
      while (checklistAnims.length < defaults.length) {
        checklistAnims.push(new Animated.Value(0));
      }
      runChecklistStagger(defaults.length);
    }

    // Photos with URLs
    const photoData = (photosRes.data || []).map((p: any) => {
      const { data: urlData } = supabase.storage.from('service-photos').getPublicUrl(p.file_path);
      return { ...p, url: urlData?.publicUrl || '' };
    });
    setPhotos(photoData);
  };

  const runChecklistStagger = (count: number) => {
    const anims = checklistAnims.slice(0, count);
    anims.forEach((a) => a.setValue(0));
    Animated.stagger(
      60,
      anims.map((a) =>
        Animated.timing(a, {
          toValue: 1,
          duration: 350,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        })
      )
    ).start();
  };

  // ─── Actions ────────────────────────────────────────────────────────────

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 2200);
  };

  const handleStatusTap = async (statusKey: string) => {
    if (!selectedId || !userId) return;

    const stepIndex = STATUS_ORDER.indexOf(statusKey);
    // Only allow tapping the NEXT step after current
    if (stepIndex !== currentStatusIndex + 1) return;

    setUpdatingStatus(statusKey);

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      await supabase.from('service_status_updates').insert({
        service_id: selectedId,
        status: statusKey,
        updated_by: userId,
      });

      const updateData: any = { current_status: statusKey };
      if (!selected?.current_status || selected?.status === 'pending') {
        updateData.status = 'in_progress';
      }

      await supabase
        .from('appointments')
        .update(updateData)
        .eq('id', selectedId);

      // Update local state
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === selectedId
            ? { ...a, current_status: statusKey, status: updateData.status || a.status }
            : a
        )
      );

      setStatusUpdates((prev) => [
        ...prev,
        { id: Date.now().toString(), status: statusKey, created_at: new Date().toISOString() },
      ]);

      showToast('Status atualizado');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.log('Status update error:', e);
      Alert.alert('Erro', 'Nao foi possivel atualizar o status.');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const toggleChecklistItem = async (itemId: string) => {
    const updated = checklistItems.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    setChecklistItems(updated);

    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const completedIds = updated.filter((i) => i.completed).map((i) => i.id);

    try {
      const { data: existing } = await supabase
        .from('service_checklist_progress')
        .select('id')
        .eq('service_id', selectedId!)
        .limit(1)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('service_checklist_progress')
          .update({ completed_items: completedIds, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('service_checklist_progress')
          .insert({ service_id: selectedId, completed_items: completedIds });
      }
    } catch (e) {
      console.log('Toggle persist error:', e);
    }
  };

  const uploadPhoto = async (photoType: 'before' | 'after', slotIndex: number) => {
    const slotKey = `${photoType}_${slotIndex}`;
    setUploadingSlot(slotKey);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsMultipleSelection: false,
      });

      if (result.canceled || !result.assets?.length) {
        setUploadingSlot(null);
        return;
      }

      const asset = result.assets[0];
      const ext = asset.uri.split('.').pop() || 'jpg';
      const fileName = `${selectedId}/${photoType}_${Date.now()}.${ext}`;

      const response = await fetch(asset.uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from('service-photos')
        .upload(fileName, blob, { contentType: `image/${ext}`, upsert: false });

      if (uploadError) {
        Alert.alert('Erro', 'Nao foi possivel enviar a foto.');
        return;
      }

      const { data: photoRecord } = await supabase
        .from('service_photos')
        .insert({ service_id: selectedId, file_path: fileName, photo_type: photoType })
        .select('id, file_path, photo_type, created_at')
        .single();

      if (photoRecord) {
        const { data: urlData } = supabase.storage.from('service-photos').getPublicUrl(fileName);
        setPhotos((prev) => [...prev, { ...photoRecord, url: urlData?.publicUrl || '' }]);
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.log('Photo upload error:', e);
      Alert.alert('Erro', 'Falha ao enviar foto.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const removePhoto = async (photo: ServicePhoto) => {
    try {
      await supabase.from('service_photos').delete().eq('id', photo.id);
      await supabase.storage.from('service-photos').remove([photo.file_path]);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    } catch (e) {
      console.log('Remove photo error:', e);
    }
  };

  const handleFinalize = async () => {
    const allRequired = checklistItems.filter((i) => i.required).every((i) => i.completed);
    if (!allRequired) return;

    Alert.alert(
      'Finalizar servico?',
      'O status sera atualizado para concluido e o cliente sera notificado.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Finalizar',
          onPress: async () => {
            setSubmitting(true);
            try {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

              // Update appointment
              await supabase
                .from('appointments')
                .update({ status: 'completed', current_status: 'ready' })
                .eq('id', selectedId);

              // Insert status update
              await supabase.from('service_status_updates').insert({
                service_id: selectedId,
                status: 'ready',
                updated_by: userId,
              });

              // Insert into services table
              await supabase.from('services').insert({
                service_date: getTodayISO(),
                client_id: selected?.client_id || null,
                owner_id: selected?.owner_id || userId,
                vehicle_type: selected?.vehicle_type || null,
                service_type: selected?.service_type || null,
                value: selected?.price || 0,
              });

              setShowSuccess(true);
            } catch (e) {
              console.log('Finalize error:', e);
              Alert.alert('Erro', 'Nao foi possivel finalizar o servico.');
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const openWhatsApp = (phone?: string) => {
    if (!phone) return;
    const cleaned = phone.replace(/\D/g, '');
    const number = cleaned.startsWith('55') ? cleaned : `55${cleaned}`;
    Linking.openURL(`https://wa.me/${number}`);
  };

  // ─── Computed Values ────────────────────────────────────────────────────

  const totalItems = checklistItems.length;
  const completedCount = checklistItems.filter((i) => i.completed).length;
  const progressPercent = totalItems > 0 ? completedCount / totalItems : 0;
  const allRequiredDone = checklistItems.filter((i) => i.required).every((i) => i.completed);

  const beforePhotos = photos.filter((p) => p.photo_type === 'before');
  const afterPhotos = photos.filter((p) => p.photo_type === 'after');

  // ─── Success Overlay ────────────────────────────────────────────────────

  if (showSuccess) {
    return (
      <View style={styles.root}>
        <SuccessCircle
          onComplete={() => {
            setShowSuccess(false);
            setSubmitting(false);
            // Remove finalized from list
            setAppointments((prev) => prev.filter((a) => a.id !== selectedId));
            setSelectedId(null);
            setChecklistItems([]);
            setPhotos([]);
            setStatusUpdates([]);
          }}
        />
      </View>
    );
  }

  // ─── Loading ────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.root}>
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          <View style={styles.loadingCenter}>
            <View style={{ gap: 16, alignItems: 'center' }}>
              <SkeletonPulse width={200} height={20} borderRadius={10} />
              <SkeletonPulse width={SCREEN_WIDTH - 40} height={120} borderRadius={18} />
              <SkeletonPulse width={SCREEN_WIDTH - 40} height={200} borderRadius={18} />
              <SkeletonPulse width={SCREEN_WIDTH - 40} height={100} borderRadius={18} />
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // ─── Empty State ────────────────────────────────────────────────────────

  if (appointments.length === 0) {
    return (
      <View style={styles.root}>
        <ScrollBackground scrollY={scrollY} particleCount={20} totalHeight={1000} />
        <SafeAreaView style={styles.safeArea} edges={['top']}>
          {/* Header */}
          <ReAnimated.View entering={FadeInDown.duration(400)} style={styles.header}>
            <Wrench size={20} weight="bold" color="#fff000" />
            <Text style={styles.headerTitle}>Servico Ativo</Text>
          </ReAnimated.View>

          <View style={styles.emptyCenter}>
            <ReAnimated.View entering={FadeInUp.delay(200).duration(600)} style={styles.emptyCard}>
              <LinearGradient
                colors={['#0c0c0c', '#080808']}
                style={styles.emptyCardGradient}
              >
                <View style={styles.emptyIconCircle}>
                  <Wrench size={36} weight="light" color="#fff000" />
                </View>
                <Text style={styles.emptyTitle}>Nenhum servico em andamento</Text>
                <Text style={styles.emptySubtitle}>
                  Inicie um servico na aba Agenda para gerenciar aqui.
                </Text>
                <TouchableOpacity
                  style={styles.emptyButton}
                  activeOpacity={0.8}
                  onPress={() => router.push('/detailer/agenda' as any)}
                >
                  <Text style={styles.emptyButtonText}>Ir para Agenda</Text>
                </TouchableOpacity>
              </LinearGradient>
            </ReAnimated.View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // ─── Main Render ────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>
      <ScrollBackground scrollY={scrollY} particleCount={25} totalHeight={2800} />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <ReAnimated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <Wrench size={20} weight="bold" color="#fff000" />
          <Text style={styles.headerTitle}>Servico Ativo</Text>
          {appointments.length > 1 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{appointments.length}</Text>
            </View>
          )}
        </ReAnimated.View>

        {/* Toast */}
        <Toast message={toastMessage} visible={toastVisible} />

        <ReAnimated.ScrollView
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Service Selector (multiple services) ────────────────────── */}
          {appointments.length > 1 && (
            <ReAnimated.View entering={FadeInDown.delay(100).duration(400)}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.selectorRow}
              >
                {appointments.map((appt, index) => {
                  const isSelected = appt.id === selectedId;
                  return (
                    <TouchableOpacity
                      key={appt.id}
                      style={[
                        styles.selectorCard,
                        isSelected && styles.selectorCardActive,
                      ]}
                      activeOpacity={0.7}
                      onPress={() => setSelectedId(appt.id)}
                    >
                      <Text style={[styles.selectorTime, isSelected && styles.selectorTimeActive]}>
                        {appt.appointment_time}
                      </Text>
                      <Text
                        style={[styles.selectorName, isSelected && styles.selectorNameActive]}
                        numberOfLines={1}
                      >
                        {(appt.clients as any)?.name || 'Cliente'}
                      </Text>
                      <Text style={[styles.selectorType, isSelected && styles.selectorTypeActive]} numberOfLines={1}>
                        {appt.service_type}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </ReAnimated.View>
          )}

          {selected && (
            <>
              {/* ── 1. Service Info Card ────────────────────────────────── */}
              <ReAnimated.View entering={FadeInDown.delay(150).duration(400)}>
                <LinearGradient
                  colors={['#0c0c0c', '#060606']}
                  style={styles.infoCard}
                >
                  {/* Client Row */}
                  <View style={styles.infoRow}>
                    <View style={styles.infoRowLeft}>
                      <View style={styles.clientAvatar}>
                        <Text style={styles.clientAvatarText}>
                          {((selected.clients as any)?.name || 'C')[0].toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ gap: 2 }}>
                        <Text style={styles.infoClientName}>
                          {(selected.clients as any)?.name || 'Cliente'}
                        </Text>
                        {(selected.clients as any)?.phone && (
                          <Text style={styles.infoClientPhone}>
                            {(selected.clients as any).phone}
                          </Text>
                        )}
                      </View>
                    </View>
                    {(selected.clients as any)?.phone && (
                      <TouchableOpacity
                        style={styles.whatsappButton}
                        activeOpacity={0.7}
                        onPress={() => openWhatsApp((selected.clients as any)?.phone)}
                      >
                        <WhatsappLogo size={20} weight="fill" color="#25D366" />
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.infoDivider} />

                  {/* Details Grid */}
                  <View style={styles.infoGrid}>
                    <View style={styles.infoGridItem}>
                      <Car size={16} weight="bold" color="#71717a" />
                      <Text style={styles.infoGridLabel}>{selected.vehicle_type || 'Veiculo'}</Text>
                    </View>
                    {selected.license_plate && (
                      <View style={styles.infoGridItem}>
                        <Text style={styles.infoGridLabel}>Placa: {selected.license_plate}</Text>
                      </View>
                    )}
                    <View style={styles.infoGridItem}>
                      <Wrench size={16} weight="bold" color="#71717a" />
                      <Text style={styles.infoGridLabel}>{selected.service_type}</Text>
                    </View>
                    {selected.duration && (
                      <View style={styles.infoGridItem}>
                        <Timer size={16} weight="bold" color="#71717a" />
                        <Text style={styles.infoGridLabel}>{selected.duration} min</Text>
                      </View>
                    )}
                  </View>

                  {/* Price + Time Row */}
                  <View style={styles.infoPriceRow}>
                    {selected.price != null && selected.price > 0 && (
                      <Text style={styles.infoPriceText}>
                        {formatPrice(selected.price)}
                      </Text>
                    )}
                    <View style={styles.infoTimeChip}>
                      <Clock size={14} weight="bold" color="#fff000" />
                      <Text style={styles.infoTimeText}>{selected.appointment_time}</Text>
                    </View>
                  </View>
                </LinearGradient>
              </ReAnimated.View>

              {/* ── 2. Status Timeline ──────────────────────────────────── */}
              <ReAnimated.View entering={FadeInDown.delay(200).duration(400)}>
                <Text style={styles.sectionTitle}>Status do Servico</Text>
                <View style={styles.timeline}>
                  {STATUS_STEPS.map((step, index) => {
                    const isCompleted = currentStatusIndex >= 0 && index <= currentStatusIndex;
                    const isCurrent = step.key === currentStatus;
                    const isFuture = currentStatusIndex < 0 || index > currentStatusIndex;
                    const isNext = index === currentStatusIndex + 1;
                    const statusUpdate = statusUpdates.find((u) => u.status === step.key);
                    const isUpdatingThis = updatingStatus === step.key;
                    const isLast = index === STATUS_STEPS.length - 1;

                    const IconComp = step.IconComp;

                    return (
                      <TouchableOpacity
                        key={step.key}
                        style={styles.timelineStep}
                        activeOpacity={isNext ? 0.6 : 1}
                        onPress={() => isNext ? handleStatusTap(step.key) : null}
                        disabled={!isNext || !!isUpdatingThis}
                      >
                        {/* Connecting Line */}
                        {!isLast && (
                          <View style={styles.timelineLineContainer}>
                            <View
                              style={[
                                styles.timelineLine,
                                isCompleted && !isCurrent
                                  ? styles.timelineLineCompleted
                                  : styles.timelineLineFuture,
                              ]}
                            />
                          </View>
                        )}

                        {/* Circle */}
                        <View style={styles.timelineCircleContainer}>
                          {isCurrent && <PulseGlow active />}
                          <View
                            style={[
                              styles.timelineCircle,
                              isCompleted && styles.timelineCircleCompleted,
                              isCurrent && styles.timelineCircleCurrent,
                              isFuture && styles.timelineCircleFuture,
                            ]}
                          >
                            {isUpdatingThis ? (
                              <ActivityIndicator size={16} color={isCurrent ? '#040404' : '#fff000'} />
                            ) : isCompleted && !isCurrent ? (
                              <Check size={16} weight="bold" color="#fff" />
                            ) : (
                              <IconComp
                                size={18}
                                weight="bold"
                                color={isCurrent ? '#040404' : isFuture ? '#52525b' : '#fff000'}
                              />
                            )}
                          </View>
                        </View>

                        {/* Label */}
                        <View style={styles.timelineLabelContainer}>
                          <Text
                            style={[
                              styles.timelineLabel,
                              isCurrent && styles.timelineLabelCurrent,
                              isCompleted && !isCurrent && styles.timelineLabelCompleted,
                            ]}
                          >
                            {step.label}
                          </Text>
                          {isCurrent && (
                            <Text style={styles.timelineSubLabel}>Em andamento...</Text>
                          )}
                          {isCompleted && !isCurrent && statusUpdate && (
                            <Text style={styles.timelineTimestamp}>
                              {new Date(statusUpdate.created_at).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </Text>
                          )}
                          {isNext && (
                            <Text style={styles.timelineNextHint}>Toque para avancar</Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ReAnimated.View>

              {/* ── 3. Checklist Section ────────────────────────────────── */}
              <ReAnimated.View entering={FadeInDown.delay(250).duration(400)}>
                <Text style={styles.sectionTitle}>Checklist</Text>

                {/* Progress Bar */}
                <View style={styles.progressContainer}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressCount}>
                      {completedCount}/{totalItems} itens ({Math.round(progressPercent * 100)}%)
                    </Text>
                  </View>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${progressPercent * 100}%` }]} />
                    {progressPercent > 0 && (
                      <View
                        style={[
                          styles.progressGlow,
                          { left: `${progressPercent * 100}%` },
                        ]}
                      />
                    )}
                  </View>
                </View>

                {/* Checklist Items */}
                <View style={styles.checklistContainer}>
                  {checklistItems.map((item, index) => {
                    const animValue = checklistAnims[index];
                    const animStyle = animValue
                      ? {
                          opacity: animValue,
                          transform: [
                            {
                              translateY: animValue.interpolate({
                                inputRange: [0, 1],
                                outputRange: [16, 0],
                              }),
                            },
                          ],
                        }
                      : {};

                    return (
                      <Animated.View key={item.id} style={animStyle}>
                        <TouchableOpacity
                          style={styles.checklistItem}
                          activeOpacity={0.7}
                          onPress={() => toggleChecklistItem(item.id)}
                        >
                          {item.completed ? (
                            <CheckSquare size={22} weight="fill" color="#fff000" />
                          ) : (
                            <Square size={22} weight="regular" color="#52525b" />
                          )}
                          <Text
                            style={[
                              styles.checklistLabel,
                              item.completed && styles.checklistLabelDone,
                            ]}
                          >
                            {item.label}
                          </Text>
                          {item.required && !item.completed && (
                            <View style={styles.requiredBadge}>
                              <Text style={styles.requiredText}>Obrigatorio</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      </Animated.View>
                    );
                  })}
                </View>
              </ReAnimated.View>

              {/* ── 4. Photos Section ───────────────────────────────────── */}
              <ReAnimated.View entering={FadeInDown.delay(300).duration(400)}>
                <Text style={styles.sectionTitle}>Fotos do Servico</Text>

                {/* Before */}
                <Text style={styles.photoGroupLabel}>Antes</Text>
                <View style={styles.photoGrid}>
                  {[0, 1].map((slotIndex) => {
                    const photo = beforePhotos[slotIndex];
                    const isUploading = uploadingSlot === `before_${slotIndex}`;
                    return (
                      <View key={`before_${slotIndex}`} style={styles.photoSlot}>
                        {photo?.url ? (
                          <View style={styles.photoFilled}>
                            <Image source={{ uri: photo.url }} style={styles.photoImage} />
                            <TouchableOpacity
                              style={styles.photoRemove}
                              onPress={() => removePhoto(photo)}
                            >
                              <X size={14} weight="bold" color="#fff" />
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={styles.photoEmpty}
                            activeOpacity={0.7}
                            onPress={() => uploadPhoto('before', slotIndex)}
                            disabled={!!isUploading}
                          >
                            {isUploading ? (
                              <ActivityIndicator size={20} color="#fff000" />
                            ) : (
                              <>
                                <Camera size={24} weight="light" color="#52525b" />
                                <Text style={styles.photoAddText}>Adicionar</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>

                {/* After */}
                <Text style={[styles.photoGroupLabel, { marginTop: 16 }]}>Depois</Text>
                <View style={styles.photoGrid}>
                  {[0, 1].map((slotIndex) => {
                    const photo = afterPhotos[slotIndex];
                    const isUploading = uploadingSlot === `after_${slotIndex}`;
                    return (
                      <View key={`after_${slotIndex}`} style={styles.photoSlot}>
                        {photo?.url ? (
                          <View style={styles.photoFilled}>
                            <Image source={{ uri: photo.url }} style={styles.photoImage} />
                            <TouchableOpacity
                              style={styles.photoRemove}
                              onPress={() => removePhoto(photo)}
                            >
                              <X size={14} weight="bold" color="#fff" />
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={styles.photoEmpty}
                            activeOpacity={0.7}
                            onPress={() => uploadPhoto('after', slotIndex)}
                            disabled={!!isUploading}
                          >
                            {isUploading ? (
                              <ActivityIndicator size={20} color="#22c55e" />
                            ) : (
                              <>
                                <Camera size={24} weight="light" color="#52525b" />
                                <Text style={styles.photoAddText}>Adicionar</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </View>
              </ReAnimated.View>

              {/* ── 5. Finalize Button ──────────────────────────────────── */}
              <ReAnimated.View entering={FadeInDown.delay(350).duration(400)}>
                <TouchableOpacity
                  style={[
                    styles.finalizeButton,
                    !allRequiredDone && styles.finalizeButtonDisabled,
                  ]}
                  activeOpacity={allRequiredDone ? 0.7 : 1}
                  onPress={allRequiredDone ? handleFinalize : undefined}
                  disabled={submitting || !allRequiredDone}
                >
                  {submitting ? (
                    <ActivityIndicator size={18} color="#040404" />
                  ) : (
                    <>
                      <CheckCircle
                        size={22}
                        weight="bold"
                        color={allRequiredDone ? '#040404' : '#52525b'}
                      />
                      <Text
                        style={[
                          styles.finalizeText,
                          !allRequiredDone && styles.finalizeTextDisabled,
                        ]}
                      >
                        FINALIZAR SERVICO
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </ReAnimated.View>
            </>
          )}
        </ReAnimated.ScrollView>
      </SafeAreaView>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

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
    paddingBottom: 60,
  },
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Header ────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f4f4f5',
    flex: 1,
  },
  headerBadge: {
    backgroundColor: 'rgba(255,240,0,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  headerBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff000',
  },

  // ── Empty State ───────────────────────────────────────────────────────
  emptyCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  emptyCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  emptyCardGradient: {
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,240,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,240,0,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#a1a1aa',
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyButton: {
    backgroundColor: '#fff000',
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 14,
    marginTop: 8,
  },
  emptyButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#040404',
  },

  // ── Service Selector ──────────────────────────────────────────────────
  selectorRow: {
    paddingVertical: 16,
    gap: 10,
  },
  selectorCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 18,
    paddingVertical: 14,
    minWidth: 140,
    gap: 4,
  },
  selectorCardActive: {
    borderColor: '#fff000',
    backgroundColor: 'rgba(255,240,0,0.06)',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  selectorTime: {
    fontSize: 16,
    fontWeight: '800',
    color: '#71717a',
  },
  selectorTimeActive: {
    color: '#fff000',
  },
  selectorName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  selectorNameActive: {
    color: '#f4f4f5',
  },
  selectorType: {
    fontSize: 11,
    color: '#52525b',
  },
  selectorTypeActive: {
    color: '#a1a1aa',
  },

  // ── Service Info Card ─────────────────────────────────────────────────
  infoCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 20,
    marginTop: 8,
    gap: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  clientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#040404',
  },
  infoClientName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  infoClientPhone: {
    fontSize: 12,
    color: '#71717a',
  },
  whatsappButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(37,211,102,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(37,211,102,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoGridItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  infoGridLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  infoPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoPriceText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff000',
  },
  infoTimeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,240,0,0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  infoTimeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff000',
  },

  // ── Section Titles ────────────────────────────────────────────────────
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
    marginTop: 28,
    marginBottom: 14,
  },

  // ── Timeline ──────────────────────────────────────────────────────────
  timeline: {
    gap: 0,
    paddingLeft: 4,
  },
  timelineStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 72,
    position: 'relative',
  },
  timelineLineContainer: {
    position: 'absolute',
    left: 19,
    top: 44,
    bottom: -4,
    width: 2,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    borderRadius: 1,
  },
  timelineLineCompleted: {
    backgroundColor: '#fff000',
  },
  timelineLineFuture: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderStyle: 'dashed',
  },
  timelineCircleContainer: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  timelineCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  timelineCircleCompleted: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
  },
  timelineCircleCurrent: {
    backgroundColor: '#fff000',
    borderColor: '#fff000',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  timelineCircleFuture: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderColor: 'rgba(255,255,255,0.12)',
  },
  timelineLabelContainer: {
    flex: 1,
    paddingTop: 8,
    gap: 2,
  },
  timelineLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#52525b',
  },
  timelineLabelCurrent: {
    color: '#fff000',
    fontWeight: '700',
  },
  timelineLabelCompleted: {
    color: '#d4d4d8',
  },
  timelineSubLabel: {
    fontSize: 12,
    color: '#fff000',
    fontWeight: '500',
  },
  timelineTimestamp: {
    fontSize: 11,
    color: '#71717a',
  },
  timelineNextHint: {
    fontSize: 11,
    color: '#71717a',
    fontStyle: 'italic',
  },

  // ── Checklist ─────────────────────────────────────────────────────────
  progressContainer: {
    gap: 8,
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressCount: {
    fontSize: 13,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  progressBar: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#fff000',
    borderRadius: 3,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
  },
  progressGlow: {
    position: 'absolute',
    top: -4,
    width: 8,
    height: 14,
    borderRadius: 4,
    backgroundColor: '#fff000',
    opacity: 0.5,
    marginLeft: -4,
  },
  checklistContainer: {
    gap: 0,
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  checklistLabel: {
    flex: 1,
    fontSize: 14,
    color: '#d4d4d8',
  },
  checklistLabelDone: {
    color: '#52525b',
    textDecorationLine: 'line-through',
  },
  requiredBadge: {
    backgroundColor: 'rgba(239,68,68,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  requiredText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#ef4444',
    textTransform: 'uppercase',
  },

  // ── Photos ────────────────────────────────────────────────────────────
  photoGroupLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#a1a1aa',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  photoGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  photoSlot: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  photoEmpty: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.1)',
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  photoAddText: {
    fontSize: 11,
    color: '#52525b',
    fontWeight: '500',
  },
  photoFilled: {
    flex: 1,
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  photoRemove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },

  // ── Finalize Button ───────────────────────────────────────────────────
  finalizeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#fff000',
    borderRadius: 16,
    paddingVertical: 18,
    marginTop: 32,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  finalizeButtonDisabled: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    shadowOpacity: 0,
    elevation: 0,
  },
  finalizeText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#040404',
    letterSpacing: 1,
  },
  finalizeTextDisabled: {
    color: '#52525b',
  },

  // ── Success Overlay ───────────────────────────────────────────────────
  successOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#040404',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  successContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 260,
  },

  // ── Toast ─────────────────────────────────────────────────────────────
  toast: {
    position: 'absolute',
    top: 8,
    left: 20,
    right: 20,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toastText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#22c55e',
  },
});
