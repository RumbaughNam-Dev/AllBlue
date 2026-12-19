import React, { useRef, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing, Alert, ActivityIndicator, Platform, Modal, TextInput, KeyboardAvoidingView, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { authCallbackUrl } from '@/constants/Environment';
import { authAppReturnUrl, authResultUrl } from '@/utils/authReturn';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import KakaoLogo from '@/components/sns/KakaoLogo';
import GoogleLogo from '@/components/sns/GoogleLogo';
import NaverLogo from '@/components/sns/NaverLogo';
import AppleLogo from '@/components/sns/AppleLogo';
import { TideButton, TideBackground } from '@/components/tide';

const T = Colors.tide;

WebBrowser.maybeCompleteAuthSession();

const KAKAO_REST_API_KEY = 'b1b8a86fb3380ff331b52d75cb63ce82';
const GOOGLE_CLIENT_ID = '641869825877-apcgf1hsagbnnv8082ibvnqk60jcfs71.apps.googleusercontent.com';
const NAVER_CLIENT_ID = '5zyOGtt1ljV1kklWOYo5';
const APPLE_SERVICE_ID = 'com.rumbaugh.allblue.service';

const SNS_BUTTONS = [
  {
    key: 'kakao',
    label: '카카오로 시작하기',
    backgroundColor: '#FEE500',
    textColor: '#3C1E1E',
    Logo: KakaoLogo,
  },
  {
    key: 'google',
    label: '구글로 시작하기',
    backgroundColor: '#FFFFFF',
    textColor: '#3C4043',
    Logo: GoogleLogo,
  },
  {
    key: 'naver',
    label: '네이버로 시작하기',
    backgroundColor: '#03C75A',
    textColor: '#FFFFFF',
    Logo: NaverLogo,
  },
  {
    key: 'apple',
    label: '애플로 시작하기',
    backgroundColor: '#000000',
    textColor: '#FFFFFF',
    Logo: AppleLogo,
  },
];

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoCode, setDemoCode] = useState('');
  const demoSubmitting = useRef(false);

  const handleDemoLogin = async () => {
    if (demoSubmitting.current || !demoCode.trim()) return;
    demoSubmitting.current = true;
    setLoading(true);
    try {
      const result = await api.demoLogin(demoCode.trim());
      if (!result?.token || !result.user?.id || !result.user.nickname || result.user.demo !== true) {
        throw new Error('데모 로그인 정보를 확인할 수 없습니다.');
      }
      await login(result.token, result.user);
      setDemoCode('');
      setDemoOpen(false);
      router.replace('/(tabs)');
    } catch (error: any) {
      Alert.alert('데모 로그인', error?.status === 401 ? '데모 접속 코드를 확인해주세요.' : (error?.message || '로그인하지 못했습니다. 다시 시도해주세요.'));
    } finally {
      demoSubmitting.current = false;
      setLoading(false);
    }
  };

  const fadeAnims = useRef(SNS_BUTTONS.map(() => new Animated.Value(0))).current;
  const slideAnims = useRef(SNS_BUTTONS.map(() => new Animated.Value(24))).current;
  const titleFade = useRef(new Animated.Value(0)).current;
  const titleSlide = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(titleFade, {
        toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(titleSlide, {
        toValue: 0, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
    ]).start();

    const buttonAnimations = SNS_BUTTONS.map((_, i) =>
      Animated.parallel([
        Animated.timing(fadeAnims[i], {
          toValue: 1, duration: 500, delay: 200 + i * 100,
          easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
        Animated.timing(slideAnims[i], {
          toValue: 0, duration: 500, delay: 200 + i * 100,
          easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }),
      ])
    );
    Animated.parallel(buttonAnimations).start();
  }, []);

  const handleKakaoLogin = async () => {
    const redirectUri = authCallbackUrl('kakao');
    const appReturnUrl = authAppReturnUrl('kakao-callback');
    const authUrl =
      `https://kauth.kakao.com/oauth/authorize?` +
      `client_id=${KAKAO_REST_API_KEY}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&state=${encodeURIComponent(appReturnUrl)}`;

    try {
      setLoading(true);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, appReturnUrl);
      if (result.type === 'success' && result.url) {
        const parsed = Linking.parse(authResultUrl(result.url));
        const params = (parsed.queryParams ?? {}) as Record<string, string>;

        if (params.error) {
          Alert.alert('로그인 실패', params.error);
          return;
        }

        const isNewUser = params.isNewUser === 'true';
        if (isNewUser ? !params.tempToken : !params.token || !params.userId) {
          Alert.alert('로그인 실패', '로그인 정보가 올바르지 않습니다. 다시 시도해주세요.');
          return;
        }
        if (isNewUser) {
          Alert.alert(
            '회원 정보가 없어요.',
            '추가 정보를 입력해주세요!',
            [
              {
                text: '확인',
                onPress: () =>
                  router.push({
                    pathname: '/register',
                    params: {
                      tempToken: params.tempToken,
                      nickname: params.nickname ?? '',
                      profileImage: params.profileImage ?? '',
                    },
                  }),
              },
            ]
          );
        } else {
          await login(params.token, {
            id: params.userId,
            name: params.name,
            nickname: params.nickname ?? params.name,
            profileImage: params.profileImage,
          });
          router.replace('/(tabs)');
        }
      }
    } catch {
      Alert.alert('로그인 실패', '로그인을 완료하지 못했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    const redirectUri = authCallbackUrl('google');
    const appReturnUrl = authAppReturnUrl('google-callback');
    const authUrl =
      `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(GOOGLE_CLIENT_ID)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent('openid email profile')}` +
      `&state=${encodeURIComponent(appReturnUrl)}`;

    try {
      setLoading(true);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, appReturnUrl);
      if (result.type === 'success' && result.url) {
        const parsed = Linking.parse(authResultUrl(result.url));
        const params = (parsed.queryParams ?? {}) as Record<string, string>;

        if (params.error) {
          Alert.alert('로그인 실패', params.error);
          return;
        }

        const isNewUser = params.isNewUser === 'true';
        if (isNewUser ? !params.tempToken : !params.token || !params.userId) {
          Alert.alert('로그인 실패', '로그인 정보가 올바르지 않습니다. 다시 시도해주세요.');
          return;
        }
        if (isNewUser) {
          Alert.alert(
            '회원 정보가 없어요.',
            '추가 정보를 입력해주세요!',
            [
              {
                text: '확인',
                onPress: () =>
                  router.push({
                    pathname: '/register',
                    params: {
                      tempToken: params.tempToken,
                      nickname: params.nickname ?? '',
                      profileImage: params.profileImage ?? '',
                    },
                  }),
              },
            ]
          );
        } else {
          await login(params.token, {
            id: params.userId,
            name: params.name,
            nickname: params.nickname ?? params.name,
            profileImage: params.profileImage,
          });
          router.replace('/(tabs)');
        }
      }
    } catch {
      Alert.alert('로그인 실패', '로그인을 완료하지 못했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleNaverLogin = async () => {
    const redirectUri = authCallbackUrl('naver');
    const appReturnUrl = authAppReturnUrl('naver-callback');
    const authUrl =
      `https://nid.naver.com/oauth2.0/authorize?` +
      `client_id=${NAVER_CLIENT_ID}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&state=${encodeURIComponent(appReturnUrl)}`;

    try {
      setLoading(true);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, appReturnUrl);
      if (result.type === 'success' && result.url) {
        const parsed = Linking.parse(authResultUrl(result.url));
        const params = (parsed.queryParams ?? {}) as Record<string, string>;

        if (params.error) {
          Alert.alert('로그인 실패', params.error);
          return;
        }

        const isNewUser = params.isNewUser === 'true';
        if (isNewUser ? !params.tempToken : !params.token || !params.userId) {
          Alert.alert('로그인 실패', '로그인 정보가 올바르지 않습니다. 다시 시도해주세요.');
          return;
        }
        if (isNewUser) {
          Alert.alert(
            '회원 정보가 없어요.',
            '추가 정보를 입력해주세요!',
            [
              {
                text: '확인',
                onPress: () =>
                  router.push({
                    pathname: '/register',
                    params: {
                      tempToken: params.tempToken,
                      nickname: params.nickname ?? '',
                      profileImage: params.profileImage ?? '',
                    },
                  }),
              },
            ]
          );
        } else {
          await login(params.token, {
            id: params.userId,
            name: params.name,
            nickname: params.nickname ?? params.name,
            profileImage: params.profileImage,
          });
          router.replace('/(tabs)');
        }
      }
    } catch {
      Alert.alert('로그인 실패', '로그인을 완료하지 못했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleAppleLogin = async () => {
    const redirectUri = authCallbackUrl('apple');
    const appReturnUrl = authAppReturnUrl('apple-callback');
    const authUrl =
      `https://appleid.apple.com/auth/authorize?` +
      `client_id=${APPLE_SERVICE_ID}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent('name email')}` +
      `&response_mode=form_post` +
      `&state=${encodeURIComponent(appReturnUrl)}`;

    try {
      setLoading(true);
      const result = await WebBrowser.openAuthSessionAsync(authUrl, appReturnUrl);
      if (result.type === 'success' && result.url) {
        const parsed = Linking.parse(authResultUrl(result.url));
        const params = (parsed.queryParams ?? {}) as Record<string, string>;

        if (params.error) {
          Alert.alert('로그인 실패', params.error);
          return;
        }

        const isNewUser = params.isNewUser === 'true';
        if (isNewUser ? !params.tempToken : !params.token || !params.userId) {
          Alert.alert('로그인 실패', '로그인 정보가 올바르지 않습니다. 다시 시도해주세요.');
          return;
        }
        if (isNewUser) {
          Alert.alert(
            '회원 정보가 없어요.',
            '추가 정보를 입력해주세요!',
            [
              {
                text: '확인',
                onPress: () =>
                  router.push({
                    pathname: '/register',
                    params: {
                      tempToken: params.tempToken,
                      nickname: params.nickname ?? '',
                      profileImage: params.profileImage ?? '',
                    },
                  }),
              },
            ]
          );
        } else {
          await login(params.token, {
            id: params.userId,
            name: params.name,
            nickname: params.nickname ?? params.name,
            profileImage: params.profileImage,
          });
          router.replace('/(tabs)');
        }
      }
    } catch {
      Alert.alert('로그인 실패', '로그인을 완료하지 못했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  const handlePress = (key: string) => {
    switch (key) {
      case 'kakao':
        handleKakaoLogin();
        break;
      case 'google':
        handleGoogleLogin();
        break;
      case 'naver':
        handleNaverLogin();
        break;
      case 'apple':
        handleAppleLogin();
        break;
      default:
        Alert.alert('준비 중', '아직 지원하지 않는 로그인 방식이에요.');
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 32 }]}>
      <TideBackground />
      <StatusBar style="light" />

      <Animated.View
        style={[styles.titleArea, { opacity: titleFade, transform: [{ translateY: titleSlide }] }]}
      >
        <Image source={require('@/assets/images/logo-tide.png')} style={styles.logo} accessibilityLabel="allblue" accessibilityIgnoresInvertColors />
      </Animated.View>

      <View style={styles.buttonArea}>
        {SNS_BUTTONS.map((btn, i) => (
          <Animated.View
            key={btn.key}
            style={{ opacity: fadeAnims[i], transform: [{ translateY: slideAnims[i] }] }}
          >
            <Pressable
              style={({ pressed }) => [
                styles.snsButton,
                { backgroundColor: btn.backgroundColor },
                btn.backgroundColor === '#000000' && styles.snsButtonDarkEdge,
                pressed && styles.snsButtonPressed,
              ]}
              onPress={() => handlePress(btn.key)}
              disabled={loading}
            >
              <View style={styles.logoContainer}>
                <btn.Logo size={22} />
              </View>
              <Text style={[styles.snsButtonText, { color: btn.textColor }]}>{btn.label}</Text>
            </Pressable>
          </Animated.View>
        ))}
        <Pressable accessibilityRole="button" onPress={() => setDemoOpen(true)} disabled={loading} style={styles.demoButton}>
          <Text style={styles.demoButtonText}>데모 모드로 체험하기</Text>
        </Pressable>
      </View>

      <Modal transparent visible={demoOpen} animationType="fade" onRequestClose={() => { if (!loading) { setDemoOpen(false); setDemoCode(''); } }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.demoBackdrop, { paddingLeft: 24 + insets.left, paddingRight: 24 + insets.right }]}>
          <View style={styles.demoCard}>
            <Text style={styles.demoTitle}>데모 모드로 체험하기</Text>
            <Text style={styles.demoDescription}>제공받은 접속 코드를 입력해주세요.{ '\n' }공용 계정이므로 개인정보는 입력하지 마세요.</Text>
            <TextInput accessibilityLabel="데모 접속 코드" placeholder="접속 코드" placeholderTextColor={T.placeholder} value={demoCode} onChangeText={setDemoCode}
              secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!loading} maxLength={128} style={styles.demoInput}
              returnKeyType="go" onSubmitEditing={handleDemoLogin} />
            <View style={styles.demoActions}>
              <TideButton label="취소" variant="glass" style={styles.flex1} disabled={loading} onPress={() => { setDemoOpen(false); setDemoCode(''); }} />
              <TideButton label="체험 시작" variant="main" style={styles.flex1} busy={loading} disabled={!demoCode.trim()} onPress={handleDemoLogin} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={Colors.brand.white} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: T.bg,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  flex1: { flex: 1 },
  titleArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logo: { width: 180, height: 180 },
  divider: { width: 24, height: 1, backgroundColor: T.textFaint, marginVertical: 16 },
  subtitle: {
    fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textMute,
    letterSpacing: 6, textTransform: 'uppercase',
  },
  buttonArea: { gap: 10 },
  demoButton: { paddingVertical: 12, minHeight: 44 },
  demoButtonText: { color: T.textSub, textAlign: 'center', fontSize: 14, textDecorationLine: 'underline' },
  demoBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  demoCard: { width: '100%', maxWidth: 420, padding: 24, borderRadius: 28, backgroundColor: T.sheet, borderWidth: 1, borderColor: T.cardBorder, gap: 16 },
  demoTitle: { fontSize: 20, fontFamily: 'SUIT-Bold', color: T.text },
  demoDescription: { fontSize: 14, lineHeight: 21, color: T.textSub },
  demoInput: { height: 52, borderWidth: 1, borderColor: T.inputBorder, backgroundColor: T.input, borderRadius: 26, paddingHorizontal: 18, color: T.text, fontSize: 16 },
  demoActions: { flexDirection: 'row', gap: 10 },
  snsButton: {
    flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 27, paddingHorizontal: 20,
  },
  snsButtonDarkEdge: { borderWidth: 1, borderColor: T.glassBorder },
  snsButtonPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  logoContainer: { width: 28, alignItems: 'center' },
  snsButtonText: {
    flex: 1, textAlign: 'center', fontFamily: 'SUIT-SemiBold', fontSize: 15, marginRight: 28,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
