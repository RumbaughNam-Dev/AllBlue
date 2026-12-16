import React, { useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, useWindowDimensions, Animated, Easing, AccessibilityInfo } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';

// 시안 로고(풍선 글씨 all/blue, 바탕을 따낸 PNG) — 네이티브 첫 화면(splash-icon.png, 200pt)과 같은 크기로 이어 받아
// 말랑하게 한 번 튀고 끝남 (2026-12-16, 예전 움직이는 파란 로고 splash.webp 대신)
const LOGO = require('@/assets/images/logo-tide.png');
const NATIVE_SPLASH_SIZE = 200; // expo-splash-screen 기본 imageWidth
const HOLD_MS = 1600;
const AD_MARGIN = 24;

type Props = {
  onFinish?: () => void;
};

export default function SplashView({ onFinish }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const logoSize = NATIVE_SPLASH_SIZE;
  const adMaxHeight = Math.max(0, height - insets.top - insets.bottom - logoSize - AD_MARGIN * 3);
  // 폴더블처럼 넓은 화면에서 과도하게 커지지 않도록 화면 높이의 40%로 제한하고, 너비는 4:3에 맞춰 줄인다.
  const adHeight = Math.min((width - AD_MARGIN * 2) * 3 / 4, adMaxHeight, height * 0.4);
  const adWidth = adHeight * 4 / 3;
  const hasCalledFinish = useRef(false);
  const scale = useRef(new Animated.Value(1)).current;

  const callFinish = useCallback(() => {
    if (hasCalledFinish.current) return;
    hasCalledFinish.current = true;
    onFinish?.();
  }, [onFinish]);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
      if (cancelled || reduce) return;
      Animated.sequence([
        Animated.delay(150),
        Animated.timing(scale, { toValue: 0.9, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 3, tension: 120, useNativeDriver: true }),
      ]).start();
    }).catch(() => {});
    const timer = setTimeout(callFinish, HOLD_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [callFinish, scale]);

  return (
    <View style={styles.container}>
      <View style={styles.logoArea}>
        <Animated.Image
          source={LOGO}
          style={{ width: logoSize, height: logoSize, transform: [{ scale }] }}
          resizeMode="contain"
          accessibilityLabel="allblue"
        />
      </View>
      {/* 로고 아래 광고 자리: 지금은 비워 둠. 새 이미지를 넣을 때 여기에
          <AdSlot source={AD_IMAGES.splash} url={AD_LINKS.splash} style={...} /> 처럼 다시 넣으면 됨 */}
      <View style={[styles.ad, { width: adWidth, height: adHeight, marginBottom: AD_MARGIN + insets.bottom }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: Colors.tide.bg,
  },
  // 화면 한가운데 (네이티브 첫 화면 로고와 같은 자리)
  logoArea: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ad: {
    alignSelf: 'center',
  },
});
