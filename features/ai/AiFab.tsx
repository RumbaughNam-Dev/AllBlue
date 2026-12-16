import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import { LiquidGlassView as GlassView } from '@/utils/liquidGlass';
import { DUO_SYSTEM_TABS } from '@/utils/foldable';
import { useAiFabLiftValue } from '@/features/ai/fabLift';
import { getSideStripBottomGap, getTabBarContentClearance, hasSideTabStrip } from '@/utils/tabBarLayout';

const SIZE = 58;
const GAP = 12;
const FACE = require('@/assets/images/mukboman.png');
const BUBBLE_TEXT = 'AI 에이전트와 함께 해요!';

// AI 비서 플로팅 버튼 (2026-12-02, 처음엔 admin만 → 같은 날 모든 회원): 탭 첫 화면들의 오른쪽 아래.
// 보일지는 서버가 정함(/ai/status enabled). 서버가 아직 AI 경로가 없으면 숨김. 탭 레이아웃에만 있어서
// 한 단계 더 들어간 화면(그 위에 쌓이는 화면)에선 가려져 안 보임. 커뮤니티 탭은 글쓰기 버튼 위에 쌓음
export default function AiFab() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [enabled, setEnabled] = useState(false);
  const loggedIn = !!user?.id;
  const lift = useAiFabLiftValue();

  useFocusEffect(useCallback(() => {
    if (!loggedIn) { setEnabled(false); return; }
    let active = true;
    api.getAiStatus().then(res => { if (active) setEnabled(res.enabled); }).catch(() => {});
    return () => { active = false; };
  }, [loggedIn]));

  // 말풍선이 통 통 튐: 위로 살짝 → 떨어지며 튕김 → 잠깐 쉼, 반복 (움직임 줄이기 설정이면 멈춤)
  const hop = useRef(new Animated.Value(0)).current;
  const visible = loggedIn && enabled;
  useEffect(() => {
    if (!visible) return;
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (cancelled || reduce) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(hop, { toValue: -8, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 420, easing: Easing.bounce, useNativeDriver: true }),
        Animated.delay(700),
      ]));
      loop.start();
    }).catch(() => {});
    return () => { cancelled = true; loop?.stop(); hop.setValue(0); };
  }, [visible, hop]);

  if (!visible) return null;
  // 커뮤니티 홈의 글쓰기 버튼과 같은 바닥 높이 (features/community/CommunityHomeScreen)
  const bottomSpace = DUO_SYSTEM_TABS ? insets.bottom : hasSideTabStrip(insets.right, Platform.OS) ? getSideStripBottomGap(insets.bottom) : getTabBarContentClearance(insets.bottom, Platform.OS);
  // 아래에 꽉 찬 버튼이 있는 화면은 그 버튼 위로 (fabLift)
  const bottom = bottomSpace + GAP + (pathname === '/community' ? SIZE + GAP : 0) + lift;
  const open = () => router.push('/ai');

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      {/* 버튼 위 말풍선 (눌러도 열림) */}
      <Animated.View style={{ transform: [{ translateY: hop }] }}>
        <Pressable onPress={open} accessible={false} style={({ pressed }) => [styles.bubbleWrap, pressed && { opacity: 0.8 }]}>
          <View style={styles.bubble}><Text style={styles.bubbleText}>{BUBBLE_TEXT}</Text></View>
          <View style={styles.tail} />
        </Pressable>
      </Animated.View>
      {GlassView ? (
        <GlassView isInteractive glassEffectStyle="regular" colorScheme="dark" style={styles.glass}>
          <Pressable accessibilityRole="button" accessibilityLabel="AI 에이전트에게 물어보기" onPress={open} style={styles.inner}>
            <Image source={FACE} style={styles.face} accessibilityIgnoresInvertColors />
          </Pressable>
        </GlassView>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="AI 에이전트에게 물어보기" onPress={open} style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}>
          <Image source={FACE} style={styles.face} accessibilityIgnoresInvertColors />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: 20, alignItems: 'flex-end' },
  bubbleWrap: { alignItems: 'flex-end', marginBottom: 6 },
  bubble: {
    backgroundColor: Colors.brand.white, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  bubbleText: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: Colors.brand.primary },
  // 말풍선 꼬리: 버튼 가운데를 가리킴
  tail: { width: 10, height: 10, backgroundColor: Colors.brand.white, transform: [{ rotate: '45deg' }], marginTop: -5, marginRight: SIZE / 2 - 5 },
  face: { width: 46, height: 46 },
  glass: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: 'hidden' },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: {
    width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: Colors.brand.accent, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
});
