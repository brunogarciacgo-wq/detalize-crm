import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Dimensions,
  Alert,
  Image,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  withSpring,
  FadeIn,
  FadeInDown,
  FadeOut,
  Layout,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Fingerprint } from 'phosphor-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../lib/supabase';
import { ScrollBackground } from '../components/ScrollBackground';
import { GridBackground } from '../components/GridBackground';
import { Haptics } from '../lib/haptics';

// Dynamic import for expo-local-authentication (graceful skip if not installed)
let LocalAuthentication: typeof import('expo-local-authentication') | null = null;
try {
  LocalAuthentication = require('expo-local-authentication');
} catch {
  // expo-local-authentication not installed — biometric features disabled
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type LoginMode = 'phone' | 'email';

// Reset logo — same asset used on the landing screen
const resetLogo = require('../assets/reset-logo.png');

/**
 * Check user_roles table after login.
 * If role is 'profissional' or 'admin', navigate to detailer area.
 * Otherwise navigate to client home.
 */
async function getPostLoginRoute(): Promise<'/detailer' | '/home'> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return '/home';

    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    if (roles && roles.length > 0) {
      const roleValues = roles.map((r: any) => r.role);
      if (roleValues.includes('profissional') || roleValues.includes('admin')) {
        return '/detailer';
      }
    }
  } catch (e) {
    console.warn('Role check failed, defaulting to /home:', e);
  }
  return '/home';
}

export default function LoginScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>('phone');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [hasPendingBooking, setHasPendingBooking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forgotPassword, setForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [signUpName, setSignUpName] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpSuccess, setSignUpSuccess] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);

  const scrollY = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y; });

  // Animated pill position for mode toggle
  const pillTranslateX = useSharedValue(0);
  const toggleWidth = Math.min(SCREEN_WIDTH, 430) - 48 - 8; // max-w 430, px-6 (48), padding (8)
  const halfToggle = (toggleWidth - 8) / 2;

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillTranslateX.value }],
  }));

  // Focus state tracking for inputs
  const [focusedInput, setFocusedInput] = useState<string | null>(null);

  useEffect(() => {
    checkPendingBookingAndSession();
    checkBiometricAvailability();
  }, []);

  const checkBiometricAvailability = async () => {
    if (Platform.OS === 'web' || !LocalAuthentication) return;
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const hasSavedSession = await AsyncStorage.getItem('@reset_biometric_enabled');
      if (compatible && enrolled && hasSavedSession === 'true') {
        setBiometricAvailable(true);
      }
    } catch {
      // Biometric check failed — skip
    }
  };

  const handleBiometricLogin = async () => {
    if (Platform.OS === 'web' || !LocalAuthentication) return;
    setBiometricLoading(true);
    setError('');
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Autentique para entrar',
        cancelLabel: 'Cancelar',
        disableDeviceFallback: false,
      });

      if (result.success) {
        const savedEmail = await AsyncStorage.getItem('@reset_biometric_email');
        const savedPassword = await AsyncStorage.getItem('@reset_biometric_password');

        if (savedEmail && savedPassword) {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email: savedEmail,
            password: savedPassword,
          });

          if (signInError) {
            setError('Sessao expirada. Faca login com senha.');
            setBiometricAvailable(false);
            await AsyncStorage.removeItem('@reset_biometric_enabled');
            await AsyncStorage.removeItem('@reset_biometric_email');
            await AsyncStorage.removeItem('@reset_biometric_password');
          } else {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            const route = await getPostLoginRoute();
            router.replace(route);
            return;
          }
        } else {
          setError('Credenciais biometricas nao encontradas. Faca login com senha.');
          setBiometricAvailable(false);
        }
      } else {
        // User cancelled or auth failed
        if (result.error !== 'user_cancel') {
          setError('Autenticacao falhou. Tente novamente.');
        }
      }
    } catch (err) {
      setError('Erro na autenticacao biometrica.');
      console.warn('Biometric error:', err);
    } finally {
      setBiometricLoading(false);
    }
  };

  const promptBiometricSetup = async (userEmail: string, userPassword: string) => {
    if (Platform.OS === 'web' || !LocalAuthentication) return;
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!compatible || !enrolled) return;

      const alreadyEnabled = await AsyncStorage.getItem('@reset_biometric_enabled');
      if (alreadyEnabled === 'true') {
        // Update stored credentials silently
        await AsyncStorage.setItem('@reset_biometric_email', userEmail);
        await AsyncStorage.setItem('@reset_biometric_password', userPassword);
        return;
      }

      Alert.alert(
        'Login por biometria',
        'Deseja ativar login por biometria para entrar mais rapido?',
        [
          { text: 'Agora nao', style: 'cancel' },
          {
            text: 'Ativar',
            onPress: async () => {
              await AsyncStorage.setItem('@reset_biometric_enabled', 'true');
              await AsyncStorage.setItem('@reset_biometric_email', userEmail);
              await AsyncStorage.setItem('@reset_biometric_password', userPassword);
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            },
          },
        ]
      );
    } catch {
      // Silently fail
    }
  };

  const checkPendingBookingAndSession = async () => {
    const pending = await AsyncStorage.getItem('reset_pending_booking');
    if (pending) setHasPendingBooking(true);

    // Check if already logged in
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      const pendingRaw = await AsyncStorage.getItem('reset_pending_booking');
      if (pendingRaw) {
        const status = await autoConfirmPendingBooking(session, pendingRaw);
        navigateAfterPendingBooking(status);
      } else {
        const route = await getPostLoginRoute();
        router.replace(route);
      }
    }
  };

  // Format phone display: (17) 99683-9801
  const formatPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  const cleanPhone = (raw: string) => raw.replace(/\D/g, '');

  const handlePhoneLogin = async () => {
    setError('');
    setLoading(true);
    const digits = cleanPhone(phone);
    if (digits.length < 10) {
      setError('Número inválido. Use DDD + número.');
      setLoading(false);
      return;
    }
    if (!password) {
      setError('Preencha sua senha.');
      setLoading(false);
      return;
    }

    // Look up email associated with this phone number
    const { data: foundEmail, error: rpcError } = await supabase.rpc('get_login_email_by_phone', {
      p_phone: digits,
    });

    if (rpcError || !foundEmail) {
      setError('Nenhuma conta encontrada com este número. Verifique o telefone ou crie uma conta.');
      setLoading(false);
      return;
    }

    // Sign in with the found email + entered password
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: foundEmail,
      password,
    });

    if (signInError) {
      if (signInError.message.includes('Invalid login credentials')) {
        setError('Senha incorreta para este número. Tente novamente.');
      } else if (signInError.message.includes('Email not confirmed')) {
        setError('Conta não confirmada. Verifique sua caixa de entrada.');
      } else {
        setError(signInError.message);
      }
      setLoading(false);
      return;
    }

    // Prompt biometric setup after successful phone login
    promptBiometricSetup(foundEmail, password);

    await linkClientAndRedirect(digits);
  };

  const handleEmailLogin = async () => {
    setError('');
    setLoading(true);

    if (!email || !password) {
      setError('Preencha e-mail e senha.');
      setLoading(false);
      return;
    }

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      if (signInError.message.includes('Invalid login credentials')) {
        setError('E-mail ou senha incorretos. Verifique seus dados e tente novamente.');
      } else if (signInError.message.includes('Email not confirmed')) {
        setError('E-mail não confirmado. Verifique sua caixa de entrada.');
      } else {
        setError(signInError.message);
      }
      setLoading(false);
      return;
    }

    // Prompt biometric setup after successful email login
    promptBiometricSetup(email, password);

    // After successful auth, link client by phone (if provided) or email
    const phoneDigits = cleanPhone(phone);
    await linkClientAndRedirect(phoneDigits || null);
  };

  const handleForgotPassword = async () => {
    setError('');
    setLoading(true);

    if (!forgotEmail) {
      setError('Preencha seu e-mail para recuperar a senha.');
      setLoading(false);
      return;
    }

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: 'resetapp://login',
    });

    if (resetError) {
      setError(resetError.message);
      setLoading(false);
      return;
    }

    setResetSent(true);
    setLoading(false);
  };

  const handleSignUpSubmit = async () => {
    setError('');
    setLoading(true);

    if (!signUpEmail || !signUpPassword) {
      setError('Preencha e-mail e senha.');
      setLoading(false);
      return;
    }

    if (signUpPassword.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      setLoading(false);
      return;
    }

    if (!signUpName.trim()) {
      setError('Preencha seu nome.');
      setLoading(false);
      return;
    }

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: signUpEmail,
      password: signUpPassword,
      options: {
        data: {
          full_name: signUpName.trim(),
        },
      },
    });

    if (signUpError) {
      if (signUpError.message.includes('already registered')) {
        setError('Este e-mail já está cadastrado. Faça login.');
      } else {
        setError(signUpError.message);
      }
      setLoading(false);
      return;
    }

    // If email confirmation is required
    if (signUpData.user && !signUpData.session) {
      setSignUpSuccess(true);
      setLoading(false);
      return;
    }

    // If auto-confirmed and we have a session, link client
    if (signUpData.session) {
      const phoneDigits = cleanPhone(signUpPhone);
      await linkClientAndRedirect(
        phoneDigits.length >= 10 ? phoneDigits : null,
        signUpName.trim()
      );
    }

    setLoading(false);
  };

  const linkClientAndRedirect = async (phoneDigits: string | null, name?: string) => {
    try {
      if (phoneDigits && phoneDigits.length >= 10) {
        await supabase.rpc('handle_mobile_login', {
          p_phone: phoneDigits,
          p_name: name || null,
        });
      } else if (name) {
        await supabase.rpc('handle_mobile_login', {
          p_phone: '',
          p_name: name,
        });
      }
    } catch (e) {
      console.warn('Client linking failed:', e);
    }

    setLoading(false);

    // Se tem agendamento pendente, auto-confirmar e decidir rota
    const pendingRaw = await AsyncStorage.getItem('reset_pending_booking');
    if (pendingRaw) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const status = await autoConfirmPendingBooking(session, pendingRaw);
        navigateAfterPendingBooking(status);
        return;
      }
    }
    const route = await getPostLoginRoute();
    router.replace(route);
  };

  /**
   * Auto-confirma agendamento pendente no Supabase após login.
   */
  const autoConfirmPendingBooking = async (
    session: any,
    rawJson: string
  ): Promise<'confirmed' | 'checkout' | 'expired' | 'unavailable' | null> => {
    try {
      await AsyncStorage.removeItem('reset_pending_booking');
      const intent = JSON.parse(rawJson);
      if (!intent.serviceId || !intent.date || !intent.time || !intent.vehicleId) return null;

      // 1. Validar se a data/hora não passou
      const intentDate = new Date(intent.date);
      const toLocalDate = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const appointmentDate = toLocalDate(intentDate);
      const now = new Date();
      const today = toLocalDate(now);

      if (appointmentDate < today) return 'expired';

      // Se é hoje, verificar se o horário já passou (margem de 1h)
      if (appointmentDate === today) {
        const [hh, mm] = intent.time.split(':').map(Number);
        const slotTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
        const marginMs = 60 * 60 * 1000;
        if (slotTime.getTime() - now.getTime() < marginMs) return 'expired';
      }

      // 2. Buscar client_id vinculado a este auth user
      const { data: clientData } = await supabase
        .from('clients')
        .select('id, owner_id')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (!clientData) return null;

      // 3. Verificar se o slot já está ocupado
      const { data: existingAppt } = await supabase
        .from('appointments')
        .select('id')
        .eq('appointment_date', appointmentDate)
        .eq('appointment_time', intent.time)
        .eq('owner_id', clientData.owner_id)
        .eq('status', 'pending')
        .limit(1);

      if (existingAppt && existingAppt.length > 0) return 'unavailable';

      // 4. Salvar agendamento no Supabase
      const parsedPrice = intent.price
        ? Number(String(intent.price).replace(/\./g, '').replace(',', '.'))
        : 0;

      const { error: insertError } = await supabase.from('appointments').insert({
        client_id: clientData.id,
        appointment_date: appointmentDate,
        appointment_time: intent.time,
        service_type: intent.serviceName || 'Serviço Agendado',
        vehicle_type: intent.vehicleName || 'Veículo',
        estimated_value: isNaN(parsedPrice) ? 0 : parsedPrice,
        payment_method: intent.paymentName || 'Pagamento no Local',
        status: 'pending',
        owner_id: clientData.owner_id,
      });

      if (insertError) return null;

      // 5. Decidir fluxo baseado no método de pagamento
      const paymentId = intent.paymentId || 'local';
      if (paymentId === 'pix' || paymentId === 'card') {
        await AsyncStorage.setItem(
          'reset_checkout_intent',
          JSON.stringify({
            serviceName: intent.serviceName,
            servicePrice: intent.price,
            vehicleName: intent.vehicleName,
            paymentId: paymentId,
            paymentName: intent.paymentName,
            date: appointmentDate,
            time: intent.time,
          })
        );
        return 'checkout';
      }

      return 'confirmed';
    } catch (e) {
      console.warn('Auto-confirm booking failed:', e);
      return null;
    }
  };

  /** Navega e mostra alert baseado no resultado do auto-confirm */
  const navigateAfterPendingBooking = (
    status: 'confirmed' | 'checkout' | 'expired' | 'unavailable' | null
  ) => {
    switch (status) {
      case 'confirmed':
        Alert.alert('Agendamento confirmado!', 'Seu horário está reservado.');
        router.replace('/home');
        break;
      case 'checkout':
        Alert.alert('Agendamento reservado!', 'Complete o pagamento para garantir seu horário.');
        router.replace('/booking');
        break;
      case 'expired':
        Alert.alert('Agendamento expirado', 'A data ou horário escolhido já passou. Agende novamente.');
        router.replace('/home');
        break;
      case 'unavailable':
        Alert.alert('Horário indisponível', 'Esse horário já foi reservado. Escolha outro.');
        router.replace('/home');
        break;
      default:
        router.replace('/home');
        break;
    }
  };

  const handleLogin = () => {
    if (forgotPassword) {
      handleForgotPassword();
      return;
    }
    if (isSignUp) {
      handleSignUpSubmit();
      return;
    }
    if (mode === 'phone') {
      handlePhoneLogin();
    } else {
      handleEmailLogin();
    }
  };

  const switchMode = (newMode: LoginMode) => {
    setMode(newMode);
    setError('');
    pillTranslateX.value = withSpring(newMode === 'phone' ? 0 : halfToggle + 4, {
      stiffness: 300,
      damping: 30,
    });
  };

  const getInputStyle = (inputName: string) => [
    styles.input,
    focusedInput === inputName && styles.inputFocused,
  ];

  const getHeading = () => {
    if (forgotPassword) return 'Recuperar senha';
    if (isSignUp) return 'Criar conta';
    if (hasPendingBooking) return 'Quase lá!';
    return 'Bem-vindo de volta';
  };

  const getSubheading = () => {
    if (forgotPassword) return 'Enviaremos um link para redefinir sua senha';
    if (isSignUp) return 'Cadastre-se para agendar seus serviços';
    if (hasPendingBooking) return 'Entre para confirmar seu agendamento';
    return 'Faça login para continuar';
  };

  const getButtonLabel = () => {
    if (loading) {
      if (forgotPassword) return 'Enviando...';
      if (isSignUp) return 'Criando conta...';
      return 'Entrando...';
    }
    if (forgotPassword) return 'Enviar link de recuperação';
    if (isSignUp) return 'Criar minha conta';
    return 'Entrar';
  };

  return (
    <View style={styles.container}>
      {/* Background: grid + 20 particles (matching web's count={20}) */}
      <ScrollBackground scrollY={scrollY} particleCount={20} />
      <GridBackground />
      {/* Top radial yellow glow — web: w-[600px] h-[500px] opacity-[0.08] from-[#fff000] to-transparent */}
      <LinearGradient
        colors={['rgba(255,240,0,0.08)', 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: 'absolute',
          top: 0,
          left: '50%',
          marginLeft: -200,
          width: 400,
          height: 350,
          pointerEvents: 'none',
        }}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <Animated.ScrollView
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* Logo */}
          <Animated.View
            entering={FadeInDown.duration(600).springify()}
            style={styles.logoContainer}
          >
            <View style={styles.logoCircle}>
              <Image source={resetLogo} style={styles.logoImage} resizeMode="cover" />
              {/* Inner glow overlay — web: inset 0 0 20px rgba(255,240,0,0.1) */}
              <LinearGradient
                colors={['rgba(255,240,0,0.12)', 'transparent']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  borderRadius: 70,
                }}
              />
            </View>
          </Animated.View>

          {/* Pending booking banner */}
          {hasPendingBooking && (
            <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.pendingBanner}>
              <Ionicons name="calendar-outline" size={20} color="#fff000" />
              <View style={styles.pendingBannerText}>
                <Text style={styles.pendingTitle}>Agendamento salvo!</Text>
                <Text style={styles.pendingSubtitle}>Faça login para confirmar seu horário</Text>
              </View>
            </Animated.View>
          )}

          {/* Heading */}
          <Animated.View
            entering={FadeInDown.delay(200).duration(400)}
            style={styles.headingContainer}
            key={forgotPassword ? 'forgot' : isSignUp ? 'signup' : 'login'}
          >
            <Text style={styles.heading}>{getHeading()}</Text>
            <Text style={styles.subheading}>{getSubheading()}</Text>
          </Animated.View>

          {/* Error message */}
          {error !== '' && (
            <Animated.View
              entering={FadeInDown.duration(300)}
              exiting={FadeOut.duration(200)}
              style={styles.errorContainer}
            >
              <Text style={styles.errorText}>{error}</Text>
            </Animated.View>
          )}

          {/* Sign Up Success */}
          {signUpSuccess && (
            <Animated.View entering={FadeInDown.duration(400)} style={styles.successContainer}>
              <Ionicons name="person-add-outline" size={24} color="#fff000" style={{ alignSelf: 'center', marginBottom: 8 }} />
              <Text style={styles.successTitle}>Conta criada!</Text>
              <Text style={styles.successSubtitle}>
                Verifique seu e-mail para confirmar a conta, depois faça login.
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setIsSignUp(false);
                  setSignUpSuccess(false);
                  setError('');
                }}
              >
                <Text style={styles.successLink}>Ir para o login</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* Reset sent confirmation */}
          {resetSent && (
            <Animated.View entering={FadeInDown.duration(400)} style={styles.successContainer}>
              <Text style={styles.successTitle}>E-mail enviado!</Text>
              <Text style={styles.successSubtitle}>
                Verifique sua caixa de entrada em{' '}
                <Text style={styles.successEmail}>{forgotEmail}</Text> para redefinir sua senha.
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setForgotPassword(false);
                  setResetSent(false);
                  setError('');
                }}
              >
                <Text style={styles.successLink}>Voltar ao login</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

          {!signUpSuccess && !resetSent && (
            <>
              {/* Mode toggle (login only) */}
              {!isSignUp && !forgotPassword && (
                <Animated.View entering={FadeInDown.delay(300).duration(400)} style={styles.toggleContainer}>
                  <View style={styles.toggleTrack}>
                    {/* Animated yellow pill */}
                    <Animated.View style={[styles.togglePill, pillAnimatedStyle]} />
                    <TouchableOpacity
                      style={styles.toggleButton}
                      onPress={() => switchMode('phone')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.toggleLabel,
                          mode === 'phone' && styles.toggleLabelActive,
                        ]}
                      >
                        Celular
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.toggleButton}
                      onPress={() => switchMode('email')}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.toggleLabel,
                          mode === 'email' && styles.toggleLabelActive,
                        ]}
                      >
                        E-mail
                      </Text>
                    </TouchableOpacity>
                  </View>
                </Animated.View>
              )}

              {/* =================== FORGOT PASSWORD =================== */}
              {forgotPassword && (
                <Animated.View entering={FadeInDown.delay(300).duration(400)} style={styles.fieldGroup}>
                  <Text style={styles.label}>SEU E-MAIL</Text>
                  <TextInput
                    style={getInputStyle('forgotEmail')}
                    value={forgotEmail}
                    onChangeText={setForgotEmail}
                    placeholder="seu@email.com"
                    placeholderTextColor="#52525b"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => setFocusedInput('forgotEmail')}
                    onBlur={() => setFocusedInput(null)}
                  />
                </Animated.View>
              )}

              {/* =================== SIGN UP FORM =================== */}
              {isSignUp && !forgotPassword && (
                <View>
                  {/* Name */}
                  <Animated.View entering={FadeInDown.delay(300).duration(400)} style={styles.fieldGroup}>
                    <Text style={styles.label}>SEU NOME</Text>
                    <TextInput
                      style={getInputStyle('signUpName')}
                      value={signUpName}
                      onChangeText={setSignUpName}
                      placeholder="Nome completo"
                      placeholderTextColor="#52525b"
                      autoCapitalize="words"
                      onFocus={() => setFocusedInput('signUpName')}
                      onBlur={() => setFocusedInput(null)}
                    />
                  </Animated.View>

                  {/* Phone (optional) */}
                  <Animated.View entering={FadeInDown.delay(350).duration(400)} style={styles.fieldGroup}>
                    <Text style={styles.label}>
                      CELULAR <Text style={styles.labelOptional}>(opcional)</Text>
                    </Text>
                    <View style={styles.phoneInputContainer}>
                      <View style={styles.phonePrefix}>
                        <Text style={styles.phonePrefixText}>+55</Text>
                        <View style={styles.phoneDivider} />
                      </View>
                      <TextInput
                        style={[getInputStyle('signUpPhone'), styles.phoneInput]}
                        value={formatPhone(signUpPhone)}
                        onChangeText={(t) => setSignUpPhone(t.replace(/\D/g, ''))}
                        placeholder="(00) 00000-0000"
                        placeholderTextColor="#52525b"
                        keyboardType="phone-pad"
                        onFocus={() => setFocusedInput('signUpPhone')}
                        onBlur={() => setFocusedInput(null)}
                      />
                    </View>
                    <Text style={styles.phoneHint}>
                      Informe para vincular seu histórico de serviços
                    </Text>
                  </Animated.View>

                  {/* Email */}
                  <Animated.View entering={FadeInDown.delay(400).duration(400)} style={styles.fieldGroup}>
                    <Text style={styles.label}>E-MAIL</Text>
                    <TextInput
                      style={getInputStyle('signUpEmail')}
                      value={signUpEmail}
                      onChangeText={setSignUpEmail}
                      placeholder="seu@email.com"
                      placeholderTextColor="#52525b"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      onFocus={() => setFocusedInput('signUpEmail')}
                      onBlur={() => setFocusedInput(null)}
                    />
                  </Animated.View>

                  {/* Password */}
                  <Animated.View entering={FadeInDown.delay(450).duration(400)} style={{ marginBottom: 24 }}>
                    <Text style={styles.label}>CRIAR SENHA</Text>
                    <View style={styles.passwordContainer}>
                      <TextInput
                        style={[getInputStyle('signUpPassword'), styles.passwordInput]}
                        value={signUpPassword}
                        onChangeText={setSignUpPassword}
                        placeholder="Mínimo 6 caracteres"
                        placeholderTextColor="#52525b"
                        secureTextEntry={!showPassword}
                        onFocus={() => setFocusedInput('signUpPassword')}
                        onBlur={() => setFocusedInput(null)}
                      />
                      <TouchableOpacity
                        style={styles.eyeButton}
                        onPress={() => setShowPassword(!showPassword)}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={20}
                          color="#a1a1aa"
                        />
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                </View>
              )}

              {/* =================== LOGIN FORM =================== */}
              {!isSignUp && !forgotPassword && (
                <View>
                  {/* Identifier field */}
                  <Animated.View entering={FadeInDown.delay(400).duration(400)} style={styles.fieldGroup}>
                    {mode === 'phone' ? (
                      <View>
                        <Text style={styles.label}>NÚMERO DE CELULAR</Text>
                        <View style={styles.phoneInputContainer}>
                          <View style={styles.phonePrefix}>
                            <Text style={styles.phonePrefixText}>+55</Text>
                            <View style={styles.phoneDivider} />
                          </View>
                          <TextInput
                            style={[getInputStyle('phone'), styles.phoneInput]}
                            value={formatPhone(phone)}
                            onChangeText={(t) => setPhone(t.replace(/\D/g, ''))}
                            placeholder="(00) 00000-0000"
                            placeholderTextColor="#52525b"
                            keyboardType="phone-pad"
                            onFocus={() => setFocusedInput('phone')}
                            onBlur={() => setFocusedInput(null)}
                          />
                        </View>
                      </View>
                    ) : (
                      <View>
                        <Text style={styles.label}>ENDEREÇO DE E-MAIL</Text>
                        <TextInput
                          style={getInputStyle('email')}
                          value={email}
                          onChangeText={setEmail}
                          placeholder="seu@email.com"
                          placeholderTextColor="#52525b"
                          keyboardType="email-address"
                          autoCapitalize="none"
                          autoCorrect={false}
                          onFocus={() => setFocusedInput('email')}
                          onBlur={() => setFocusedInput(null)}
                        />
                      </View>
                    )}
                  </Animated.View>

                  {/* Password */}
                  <Animated.View entering={FadeInDown.delay(500).duration(400)} style={{ marginBottom: 8 }}>
                    <Text style={styles.label}>SENHA</Text>
                    <View style={styles.passwordContainer}>
                      <TextInput
                        style={[getInputStyle('password'), styles.passwordInput]}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="Digite sua senha"
                        placeholderTextColor="#52525b"
                        secureTextEntry={!showPassword}
                        onFocus={() => setFocusedInput('password')}
                        onBlur={() => setFocusedInput(null)}
                      />
                      <TouchableOpacity
                        style={styles.eyeButton}
                        onPress={() => setShowPassword(!showPassword)}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={20}
                          color="#a1a1aa"
                        />
                      </TouchableOpacity>
                    </View>
                  </Animated.View>

                  {/* Forgot password link */}
                  <Animated.View entering={FadeIn.delay(550).duration(300)} style={styles.forgotContainer}>
                    <TouchableOpacity
                      onPress={() => {
                        setForgotPassword(true);
                        setError('');
                        setForgotEmail(email);
                      }}
                    >
                      <Text style={styles.forgotText}>Esqueci minha senha</Text>
                    </TouchableOpacity>
                  </Animated.View>
                </View>
              )}

              {/* Submit button */}
              <Animated.View entering={FadeInDown.delay(600).duration(400)}>
                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading && (
                    <ActivityIndicator size="small" color="#040404" style={{ marginRight: 8 }} />
                  )}
                  <Text style={styles.buttonText}>{getButtonLabel()}</Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Biometric login button (native only) */}
              {biometricAvailable && !isSignUp && !forgotPassword && Platform.OS !== 'web' && (
                <Animated.View entering={FadeInDown.delay(620).duration(400)}>
                  <TouchableOpacity
                    style={styles.biometricButton}
                    onPress={handleBiometricLogin}
                    disabled={biometricLoading}
                    activeOpacity={0.7}
                  >
                    {biometricLoading ? (
                      <ActivityIndicator size="small" color="#fff000" />
                    ) : (
                      <Fingerprint size={24} color="#fff000" weight="regular" />
                    )}
                    <Text style={styles.biometricButtonText}>Entrar com biometria</Text>
                  </TouchableOpacity>
                </Animated.View>
              )}

              {/* Toggle login/signup/forgot */}
              <Animated.View entering={FadeIn.delay(650).duration(300)} style={styles.toggleLinkContainer}>
                {forgotPassword ? (
                  <Text style={styles.toggleLinkText}>
                    Lembrou a senha?{' '}
                    <Text
                      style={styles.toggleLinkYellow}
                      onPress={() => {
                        setForgotPassword(false);
                        setError('');
                      }}
                    >
                      Voltar ao login
                    </Text>
                  </Text>
                ) : isSignUp ? (
                  <Text style={styles.toggleLinkText}>
                    Já tem uma conta?{' '}
                    <Text
                      style={styles.toggleLinkYellow}
                      onPress={() => {
                        setIsSignUp(false);
                        setError('');
                        setSignUpSuccess(false);
                      }}
                    >
                      Fazer login
                    </Text>
                  </Text>
                ) : (
                  <Text style={styles.toggleLinkText}>
                    Não tem conta?{' '}
                    <Text
                      style={styles.toggleLinkYellow}
                      onPress={() => {
                        setIsSignUp(true);
                        setError('');
                      }}
                    >
                      Criar conta
                    </Text>
                  </Text>
                )}
              </Animated.View>

              {/* Back link */}
              <Animated.View entering={FadeIn.delay(700).duration(300)} style={styles.backLinkContainer}>
                <TouchableOpacity onPress={() => router.push('/')}>
                  <Text style={styles.backLinkText}>Voltar para o início</Text>
                </TouchableOpacity>
              </Animated.View>
            </>
          )}
        </Animated.ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#040404',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',   // vertically center like web's flex items-center
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 48,
    maxWidth: 430,
    alignSelf: 'center',
    width: '100%',
  },

  // Logo
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#0c0c0c',
    borderWidth: 3,
    borderColor: '#fff000',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    // Yellow glow shadow — boxShadow: 0 0 40px rgba(255,240,0,0.6)
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 40,
    elevation: 20,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },

  // Pending booking banner
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 240, 0, 0.25)',
    backgroundColor: 'rgba(255, 240, 0, 0.06)',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  pendingBannerText: {
    flex: 1,
  },
  pendingTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff000',
  },
  pendingSubtitle: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },

  // Heading
  headingContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  subheading: {
    fontSize: 14,
    color: '#a1a1aa',
    textAlign: 'center',
  },

  // Error
  errorContainer: {
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  errorText: {
    fontSize: 13,
    color: '#f87171',
  },

  // Success / Reset sent
  successContainer: {
    marginBottom: 24,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 240, 0, 0.25)',
    backgroundColor: 'rgba(255, 240, 0, 0.06)',
    paddingHorizontal: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  successTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff000',
    marginBottom: 4,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 12,
    color: '#a1a1aa',
    textAlign: 'center',
    marginBottom: 12,
  },
  successEmail: {
    color: '#f4f4f5',
    fontWeight: '500',
  },
  successLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff000',
    textDecorationLine: 'underline',
  },

  // Mode toggle
  toggleContainer: {
    marginBottom: 24,
  },
  toggleTrack: {
    flexDirection: 'row',
    backgroundColor: '#0c0c0c',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    position: 'relative',
  },
  togglePill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    width: '48.5%',
    backgroundColor: '#fff000',
    borderRadius: 12,
    // Yellow glow — boxShadow: 0 0 16px rgba(255,240,0,0.4)
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  toggleButton: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#a1a1aa',
  },
  toggleLabelActive: {
    color: '#040404',
  },

  // Form fields
  label: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#a1a1aa',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  labelOptional: {
    color: '#52525b',
    textTransform: 'none',
    fontWeight: '400',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  input: {
    height: 54,
    backgroundColor: '#0c0c0c',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#f4f4f5',
  },
  inputFocused: {
    borderColor: 'rgba(255, 240, 0, 0.7)',
    // Animated glow on focus
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 8,
    backgroundColor: 'rgba(255, 240, 0, 0.025)',
  },

  // Phone input
  phoneInputContainer: {
    position: 'relative',
  },
  phonePrefix: {
    position: 'absolute',
    left: 16,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 2,
  },
  phonePrefixText: {
    fontSize: 15,
    color: '#a1a1aa',
  },
  phoneDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  phoneInput: {
    paddingLeft: 80,
  },
  phoneHint: {
    fontSize: 10,
    color: '#52525b',
    marginTop: 6,
    marginLeft: 4,
  },

  // Password
  passwordContainer: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: 50,
  },
  eyeButton: {
    position: 'absolute',
    right: 16,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },

  // Forgot password
  forgotContainer: {
    alignItems: 'flex-end',
    marginBottom: 24,
  },
  forgotText: {
    fontSize: 12,
    color: '#a1a1aa',
  },

  // Button
  button: {
    width: '100%',
    height: 58,
    borderRadius: 16,
    backgroundColor: '#fff000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    // Yellow shadow — boxShadow: 0 0 28px rgba(255,240,0,0.6)
    shadowColor: '#fff000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 28,
    elevation: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
    shadowOpacity: 0,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#040404',
  },

  // Toggle link (create account / already have account)
  toggleLinkContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  toggleLinkText: {
    fontSize: 13,
    color: '#a1a1aa',
  },
  toggleLinkYellow: {
    color: '#fff000',
    fontWeight: '700',
  },

  // Biometric button
  biometricButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 240, 0, 0.2)',
    backgroundColor: 'rgba(255, 240, 0, 0.04)',
    marginBottom: 16,
  },
  biometricButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff000',
  },

  // Back link
  backLinkContainer: {
    alignItems: 'center',
    marginBottom: 64,
  },
  backLinkText: {
    fontSize: 13,
    color: '#52525b',
  },
});
