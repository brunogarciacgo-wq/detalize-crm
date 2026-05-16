import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Image,
  ActivityIndicator,
  Alert,
  TextInput,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  FadeInDown,
} from 'react-native-reanimated';
import {
  UserCircle,
  Bell,
  Question,
  SignOut,
  CaretRight,
  Crown,
  CreditCard,
  MapPin,
  Gear,
  FileText,
  Check,
  X,
  PencilSimple,
  Camera,
} from 'phosphor-react-native';
import * as ImagePicker from 'expo-image-picker';
import { ScrollBackground } from '../components/ScrollBackground';
import { GridBackground } from '../components/GridBackground';
import { usePressAnim } from '../hooks/usePressAnim';
import { supabase } from '../lib/supabase';
import { Haptics } from '../lib/haptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const resetLogo = require('../assets/reset-logo.png');

// ---------- Types ----------
type ClientData = {
  id: string;
  name: string;
  phone: string;
  created_at: string;
};

type UserStats = {
  totalServices: number;
  totalSpent: number;
  memberSince: string;
};

// ---------- Menu Data ----------
type MenuItem = {
  icon: React.ReactNode;
  label: string;
  onPress?: () => void;
};

type MenuSection = {
  title: string;
  items: MenuItem[];
};

// ---------- Sub-components ----------

function Header() {
  const router = useRouter();

  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <View style={styles.logo}>
          <Image source={resetLogo} style={styles.logoImage} resizeMode="cover" />
        </View>
        <Text style={styles.headerTitle}>Perfil</Text>
      </View>
      <TouchableOpacity onPress={() => router.push('/home')}>
        <Text style={styles.backLink}>Voltar</Text>
      </TouchableOpacity>
    </View>
  );
}

function UserInfoCard({
  client,
  email,
  stats,
  loading,
  onEditPress,
  avatarUrl,
  uploadingAvatar,
  onAvatarPress,
}: {
  client: ClientData | null;
  email: string;
  stats: UserStats;
  loading: boolean;
  onEditPress: () => void;
  avatarUrl: string | null;
  uploadingAvatar: boolean;
  onAvatarPress: () => void;
}) {
  if (loading) {
    return (
      <View style={styles.userCard}>
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#fff000" />
          <Text style={styles.loadingText}>Carregando perfil...</Text>
        </View>
      </View>
    );
  }

  const displayName = client?.name || 'Usuario';
  const displayPhone = client?.phone || '';
  const displayEmail = email || '';
  const avatarLetter = displayName.charAt(0).toUpperCase();

  const formatCurrency = (val: number) => {
    if (val >= 1000) {
      return `R$ ${(val / 1000).toFixed(1)}K`;
    }
    return `R$ ${val.toFixed(0)}`;
  };

  return (
    <View style={styles.userCard}>
      {/* Avatar + Info */}
      <View style={styles.userTop}>
        <TouchableOpacity
          style={styles.avatarWrapper}
          onPress={onAvatarPress}
          activeOpacity={0.8}
          disabled={uploadingAvatar}
        >
          <View style={styles.avatar}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarLetter}>{avatarLetter}</Text>
            )}
            {uploadingAvatar && (
              <View style={styles.avatarLoadingOverlay}>
                <ActivityIndicator size="small" color="#fff000" />
              </View>
            )}
          </View>
          <View style={styles.avatarCameraOverlay}>
            <Camera size={14} color="#040404" weight="bold" />
          </View>
        </TouchableOpacity>
        <View style={styles.userInfo}>
          <View style={styles.userNameRow}>
            <Text style={styles.userName}>{displayName}</Text>
            <TouchableOpacity onPress={onEditPress} activeOpacity={0.7}>
              <PencilSimple size={16} color="#fff000" />
            </TouchableOpacity>
          </View>
          {displayPhone ? <Text style={styles.userDetail}>{displayPhone}</Text> : null}
          {displayEmail ? <Text style={styles.userDetail}>{displayEmail}</Text> : null}
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.totalServices}</Text>
          <Text style={styles.statLabel}>Servicos</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{formatCurrency(stats.totalSpent)}</Text>
          <Text style={styles.statLabel}>Investido</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.memberSince}</Text>
          <Text style={styles.statLabel}>Membro desde</Text>
        </View>
      </View>
    </View>
  );
}

function EditProfileSection({
  client,
  email,
  onSave,
  onCancel,
  saving,
}: {
  client: ClientData | null;
  email: string;
  onSave: (data: { name: string; phone: string }) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [name, setName] = useState(client?.name || '');
  const [phone, setPhone] = useState(client?.phone || '');

  return (
    <View style={styles.editSection}>
      <View style={styles.editHeader}>
        <Text style={styles.editTitle}>Dados Pessoais</Text>
        <TouchableOpacity onPress={onCancel} activeOpacity={0.7}>
          <X size={20} color="#a1a1aa" />
        </TouchableOpacity>
      </View>

      <View style={styles.editFields}>
        <View>
          <Text style={styles.editFieldLabel}>Nome</Text>
          <TextInput
            style={styles.editFieldInput}
            value={name}
            onChangeText={setName}
            placeholder="Seu nome"
            placeholderTextColor="#52525b"
          />
        </View>

        <View>
          <Text style={styles.editFieldLabel}>Telefone</Text>
          <TextInput
            style={styles.editFieldInput}
            value={phone}
            onChangeText={setPhone}
            placeholder="(00) 00000-0000"
            placeholderTextColor="#52525b"
            keyboardType="phone-pad"
          />
        </View>

        <View>
          <Text style={styles.editFieldLabel}>Email</Text>
          <TextInput
            style={[styles.editFieldInput, { opacity: 0.5 }]}
            value={email}
            editable={false}
            placeholderTextColor="#52525b"
          />
          <Text style={styles.editFieldHint}>Email vinculado a conta, nao pode ser alterado aqui</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.editSaveBtn, saving && { opacity: 0.6 }]}
        onPress={() => onSave({ name: name.trim(), phone: phone.trim() })}
        disabled={saving}
        activeOpacity={0.8}
      >
        {saving ? (
          <ActivityIndicator size="small" color="#040404" />
        ) : (
          <>
            <Check size={18} color="#040404" weight="bold" />
            <Text style={styles.editSaveText}>Salvar</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

function NotificationsSection({ onClose }: { onClose: () => void }) {
  const [pushEnabled, setPushEnabled] = useState(true);
  const [promoEnabled, setPromoEnabled] = useState(true);

  const toggle = (setter: React.Dispatch<React.SetStateAction<boolean>>, current: boolean, label: string) => {
    setter(!current);
    Alert.alert(
      'Preferencia atualizada',
      `${label} ${!current ? 'ativado' : 'desativado'} com sucesso.`,
    );
  };

  return (
    <View style={styles.notifSection}>
      <View style={styles.editHeader}>
        <Text style={styles.editTitle}>Notificacoes</Text>
        <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
          <X size={20} color="#a1a1aa" />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.notifItem}
        onPress={() => toggle(setPushEnabled, pushEnabled, 'Push notifications')}
        activeOpacity={0.7}
      >
        <View>
          <Text style={styles.notifItemLabel}>Push Notifications</Text>
          <Text style={styles.notifItemDesc}>Lembretes de agendamento e atualizacoes</Text>
        </View>
        <View style={[styles.notifToggle, pushEnabled && styles.notifToggleActive]}>
          <View style={[styles.notifToggleDot, pushEnabled && styles.notifToggleDotActive]} />
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.notifItem}
        onPress={() => toggle(setPromoEnabled, promoEnabled, 'Ofertas e promocoes')}
        activeOpacity={0.7}
      >
        <View>
          <Text style={styles.notifItemLabel}>Ofertas e Promocoes</Text>
          <Text style={styles.notifItemDesc}>Receba descontos e novidades exclusivas</Text>
        </View>
        <View style={[styles.notifToggle, promoEnabled && styles.notifToggleActive]}>
          <View style={[styles.notifToggleDot, promoEnabled && styles.notifToggleDotActive]} />
        </View>
      </TouchableOpacity>
    </View>
  );
}

function LoyaltyCard() {
  return (
    <View style={styles.loyaltyCard}>
      {/* Top row: points + badge */}
      <View style={styles.loyaltyTop}>
        <View>
          <Text style={styles.loyaltyPoints}>2.450</Text>
          <Text style={styles.loyaltyPointsLabel}>pontos acumulados</Text>
        </View>
        <View style={styles.vipBadge}>
          <Crown size={16} color="#040404" weight="fill" />
          <Text style={styles.vipBadgeText}>VIP</Text>
        </View>
      </View>

      {/* Progress bar */}
      <View style={styles.progressBarContainer}>
        <View style={styles.progressBarTrack}>
          <View style={styles.progressBarFill} />
        </View>
      </View>

      {/* Label below bar */}
      <View style={styles.loyaltyBottom}>
        <Text style={styles.loyaltyBottomLeft}>550 pontos para o proximo nivel</Text>
        <Text style={styles.loyaltyBottomRight}>ELITE</Text>
      </View>
    </View>
  );
}

function MenuSectionGroup({ section }: { section: MenuSection }) {
  return (
    <View style={styles.menuSection}>
      <Text style={styles.menuSectionTitle}>{section.title}</Text>
      <View style={styles.menuCard}>
        {section.items.map((item, index) => (
          <React.Fragment key={item.label}>
            <TouchableOpacity
              style={styles.menuItem}
              activeOpacity={0.6}
              onPress={item.onPress}
            >
              <View style={styles.menuItemLeft}>
                {item.icon}
                <Text style={styles.menuItemLabel}>{item.label}</Text>
              </View>
              <CaretRight size={16} color="#52525b" />
            </TouchableOpacity>
            {index < section.items.length - 1 && <View style={styles.menuDivider} />}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

function LogoutButton() {
  const router = useRouter();
  const press = usePressAnim(0.97);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/');
  };

  return (
    <Animated.View style={press.animStyle}>
      <TouchableOpacity
        style={styles.logoutButton}
        activeOpacity={1}
        onPress={handleLogout}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
      >
        <SignOut size={20} color="#ff4444" weight="bold" />
        <Text style={styles.logoutText}>Sair da Conta</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ---------- Main Screen ----------

export default function ProfileScreen() {
  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });

  const [loading, setLoading] = useState(true);
  const [client, setClient] = useState<ClientData | null>(null);
  const [email, setEmail] = useState('');
  const [stats, setStats] = useState<UserStats>({ totalServices: 0, totalSpent: 0, memberSince: '' });
  const [showEdit, setShowEdit] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const fetchAvatar = useCallback(async (uid: string) => {
    try {
      const avatarPath = `${uid}/avatar.jpg`;
      const { data } = await supabase.storage
        .from('avatars')
        .createSignedUrl(avatarPath, 3600);
      if (data?.signedUrl) {
        setAvatarUrl(data.signedUrl);
      }
    } catch (err) {
      // No avatar found — use fallback initial letter
    }
  }, []);

  const handlePickAvatar = useCallback(async () => {
    if (!userId) return;

    const options: { title: string; action: () => Promise<ImagePicker.ImagePickerResult | null> }[] = [];

    if (Platform.OS !== 'web') {
      options.push({
        title: 'Tirar Foto',
        action: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            Alert.alert('Permissao necessaria', 'Permita o acesso a camera para tirar foto.');
            return null;
          }
          return ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
          });
        },
      });
    }

    options.push({
      title: 'Escolher da Galeria',
      action: async () => {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permissao necessaria', 'Permita o acesso a galeria para escolher foto.');
          return null;
        }
        return ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        });
      },
    });

    const buttonLabels = options.map((o) => o.title);
    buttonLabels.push('Cancelar');

    Alert.alert('Foto de Perfil', 'Escolha uma opcao', [
      ...options.map((opt, idx) => ({
        text: opt.title,
        onPress: async () => {
          const result = await opt.action();
          if (!result || result.canceled || !result.assets?.[0]?.uri) return;

          setUploadingAvatar(true);
          try {
            const uri = result.assets[0].uri;
            const avatarPath = `${userId}/avatar.jpg`;

            // Fetch image as blob
            const response = await fetch(uri);
            const blob = await response.blob();

            // Convert blob to arraybuffer for Supabase upload
            const arrayBuffer = await new Response(blob).arrayBuffer();

            const { error: uploadError } = await supabase.storage
              .from('avatars')
              .upload(avatarPath, arrayBuffer, {
                contentType: 'image/jpeg',
                upsert: true,
              });

            if (uploadError) {
              Alert.alert('Erro', 'Nao foi possivel enviar a foto. Tente novamente.');
              console.error('Avatar upload error:', uploadError);
            } else {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              // Get fresh signed URL
              await fetchAvatar(userId);
              Alert.alert('Sucesso', 'Foto de perfil atualizada!');
            }
          } catch (err) {
            Alert.alert('Erro', 'Erro inesperado ao enviar foto.');
            console.error('Avatar upload catch:', err);
          } finally {
            setUploadingAvatar(false);
          }
        },
      })),
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }, [userId, fetchAvatar]);

  const fetchProfile = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setEmail(user.email || '');
      setUserId(user.id);

      // Fetch avatar from Supabase Storage
      fetchAvatar(user.id);

      // Find client record linked to this auth user
      const { data: clientData } = await supabase
        .from('clients')
        .select('id, name, phone, created_at')
        .eq('user_id', user.id)
        .single();

      if (clientData) {
        setClient(clientData);

        // Get member since year
        const memberYear = new Date(clientData.created_at).getFullYear().toString();

        // Get service stats
        const { data: services } = await supabase
          .from('services')
          .select('id, value')
          .eq('client_id', clientData.id);

        const totalServices = services?.length || 0;
        const totalSpent = (services || []).reduce((sum, s) => sum + (parseFloat(s.value) || 0), 0);

        setStats({
          totalServices,
          totalSpent,
          memberSince: memberYear,
        });
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSaveProfile = async (data: { name: string; phone: string }) => {
    if (!client) return;
    if (!data.name) {
      Alert.alert('Campo obrigatorio', 'O nome nao pode ficar vazio.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('clients')
        .update({ name: data.name, phone: data.phone })
        .eq('id', client.id);

      if (error) {
        Alert.alert('Erro', 'Nao foi possivel salvar as alteracoes.');
        console.error('Update profile error:', error);
      } else {
        setClient({ ...client, name: data.name, phone: data.phone });
        setShowEdit(false);
        Alert.alert('Sucesso', 'Dados atualizados com sucesso.');
      }
    } catch (err) {
      Alert.alert('Erro', 'Erro inesperado ao salvar.');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenHelp = () => {
    Alert.alert(
      'Central de Ajuda',
      'Entre em contato conosco pelo Instagram @reset.esteticaautomotiva ou pelo WhatsApp.',
      [
        { text: 'Fechar', style: 'cancel' },
        {
          text: 'Abrir Instagram',
          onPress: () => Linking.openURL('https://instagram.com/reset.esteticaautomotiva'),
        },
      ],
    );
  };

  const menuSections: MenuSection[] = [
    {
      title: 'CONTA',
      items: [
        {
          icon: <UserCircle size={20} color="#a1a1aa" weight="regular" />,
          label: 'Dados Pessoais',
          onPress: () => { setShowNotifications(false); setShowEdit(true); },
        },
        { icon: <CreditCard size={20} color="#a1a1aa" weight="regular" />, label: 'Formas de Pagamento' },
        { icon: <MapPin size={20} color="#a1a1aa" weight="regular" />, label: 'Enderecos' },
      ],
    },
    {
      title: 'PREFERENCIAS',
      items: [
        {
          icon: <Bell size={20} color="#a1a1aa" weight="regular" />,
          label: 'Notificacoes',
          onPress: () => { setShowEdit(false); setShowNotifications(true); },
        },
        { icon: <Gear size={20} color="#a1a1aa" weight="regular" />, label: 'Configuracoes' },
      ],
    },
    {
      title: 'SUPORTE',
      items: [
        {
          icon: <Question size={20} color="#a1a1aa" weight="regular" />,
          label: 'Central de Ajuda',
          onPress: handleOpenHelp,
        },
        { icon: <FileText size={20} color="#a1a1aa" weight="regular" />, label: 'Termos e Politicas' },
      ],
    },
  ];

  return (
    <View style={styles.container}>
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
          <Animated.View entering={FadeInDown.duration(400)}>
            <Header />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(400)}>
            <UserInfoCard
              client={client}
              email={email}
              stats={stats}
              loading={loading}
              onEditPress={() => { setShowNotifications(false); setShowEdit(true); }}
              avatarUrl={avatarUrl}
              uploadingAvatar={uploadingAvatar}
              onAvatarPress={handlePickAvatar}
            />
          </Animated.View>

          {/* Inline Edit Section */}
          {showEdit && (
            <Animated.View entering={FadeInDown.duration(300)}>
              <EditProfileSection
                client={client}
                email={email}
                onSave={handleSaveProfile}
                onCancel={() => setShowEdit(false)}
                saving={saving}
              />
            </Animated.View>
          )}

          {/* Inline Notifications Section */}
          {showNotifications && (
            <Animated.View entering={FadeInDown.duration(300)}>
              <NotificationsSection onClose={() => setShowNotifications(false)} />
            </Animated.View>
          )}

          <Animated.View entering={FadeInDown.delay(200).duration(400)}>
            <LoyaltyCard />
          </Animated.View>

          {menuSections.map((section, i) => (
            <Animated.View
              key={section.title}
              entering={FadeInDown.delay(300 + i * 100).duration(400)}
            >
              <MenuSectionGroup section={section} />
            </Animated.View>
          ))}

          <Animated.View entering={FadeInDown.delay(600).duration(400)}>
            <LogoutButton />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(700).duration(400)}>
            <Text style={styles.versionText}>Reset Estetica v2.1.0</Text>
          </Animated.View>
        </Animated.ScrollView>
      </SafeAreaView>
    </View>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  container: {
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
    paddingHorizontal: 24,
    paddingBottom: 32,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    marginBottom: 24,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 240, 0, 0.4)',
    backgroundColor: '#0c0c0c',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  logoImage: {
    width: '100%' as any,
    height: '100%' as any,
  },
  headerTitle: {
    color: '#f4f4f5',
    fontSize: 26,
    fontWeight: '800',
  },
  backLink: {
    color: '#fff000',
    fontSize: 13,
    fontWeight: '500',
  },

  // Loading
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 32,
  },
  loadingText: {
    fontSize: 13,
    color: '#52525b',
  },

  // User Info Card
  userCard: {
    backgroundColor: '#0c0c0c',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 24,
    marginBottom: 24,
  },
  userTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 24,
    gap: 16,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#fff000',
    borderWidth: 2,
    borderColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
  },
  avatarImage: {
    width: '100%' as any,
    height: '100%' as any,
    borderRadius: 40,
  },
  avatarLetter: {
    color: '#040404',
    fontSize: 32,
    fontWeight: '900',
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(4, 4, 4, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 40,
  },
  avatarCameraOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0c0c0c',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  userInfo: {
    flex: 1,
    paddingTop: 4,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  userName: {
    color: '#f4f4f5',
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
  },
  userDetail: {
    color: '#a1a1aa',
    fontSize: 13,
    lineHeight: 18,
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    paddingTop: 16,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    color: '#fff000',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  statLabel: {
    color: '#52525b',
    fontSize: 9,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },

  // Edit Profile Section
  editSection: {
    backgroundColor: '#0c0c0c',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 240, 0, 0.15)',
    padding: 24,
    marginBottom: 24,
  },
  editHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  editTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f4f4f5',
  },
  editFields: {
    gap: 16,
    marginBottom: 20,
  },
  editFieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#a1a1aa',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  editFieldInput: {
    height: 48,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#f4f4f5',
  },
  editFieldHint: {
    fontSize: 10,
    color: '#52525b',
    marginTop: 4,
  },
  editSaveBtn: {
    height: 48,
    backgroundColor: '#fff000',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  editSaveText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#040404',
  },

  // Notifications Section
  notifSection: {
    backgroundColor: '#0c0c0c',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 240, 0, 0.15)',
    padding: 24,
    marginBottom: 24,
  },
  notifItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  notifItemLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f4f4f5',
    marginBottom: 2,
  },
  notifItemDesc: {
    fontSize: 11,
    color: '#52525b',
  },
  notifToggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 2,
    justifyContent: 'center',
  },
  notifToggleActive: {
    backgroundColor: '#fff000',
  },
  notifToggleDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#52525b',
  },
  notifToggleDotActive: {
    backgroundColor: '#040404',
    alignSelf: 'flex-end',
  },

  // Loyalty Card
  loyaltyCard: {
    backgroundColor: '#0c0c0c',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 24,
    marginBottom: 24,
  },
  loyaltyTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  loyaltyPoints: {
    color: '#fff000',
    fontSize: 52,
    fontWeight: '800',
    lineHeight: 56,
    marginBottom: 8,
    textShadowColor: 'rgba(255, 240, 0, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  loyaltyPointsLabel: {
    color: '#a1a1aa',
    fontSize: 13,
  },
  vipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff000',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 6,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  vipBadgeText: {
    color: '#040404',
    fontSize: 12,
    fontWeight: '700',
  },

  // Progress bar
  progressBarContainer: {
    marginBottom: 12,
  },
  progressBarTrack: {
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressBarFill: {
    width: '65%',
    height: '100%',
    backgroundColor: '#fff000',
    borderRadius: 6,
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },

  // Loyalty bottom
  loyaltyBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loyaltyBottomLeft: {
    color: '#52525b',
    fontSize: 11,
  },
  loyaltyBottomRight: {
    color: '#fff000',
    fontSize: 11,
    fontWeight: '700',
  },

  // Menu Sections
  menuSection: {
    marginBottom: 24,
  },
  menuSectionTitle: {
    color: '#a1a1aa',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 12,
    marginLeft: 4,
  },
  menuCard: {
    backgroundColor: '#0c0c0c',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  menuItemLabel: {
    color: '#f4f4f5',
    fontSize: 14,
    fontWeight: '500',
  },
  menuDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },

  // Logout
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    backgroundColor: '#1a0808',
    borderWidth: 1,
    borderColor: 'rgba(255, 0, 0, 0.19)',
    borderRadius: 16,
    marginBottom: 20,
    gap: 8,
  },
  logoutText: {
    color: '#ff4444',
    fontSize: 15,
    fontWeight: '700',
  },

  // Version
  versionText: {
    color: '#52525b',
    fontSize: 11,
    textAlign: 'center',
    paddingTop: 16,
    marginBottom: 8,
  },
});
