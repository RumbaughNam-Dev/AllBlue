import React, { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import { LiquidGlassView as GlassView } from '@/utils/liquidGlass';
import { DUO_SYSTEM_TABS } from '@/utils/foldable';
import { getSideStripBottomGap, getTabBarContentClearance, hasSideTabStrip } from '@/utils/tabBarLayout';

const SIZE = 58;
const GAP = 12;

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

  useFocusEffect(useCallback(() => {
    if (!loggedIn) { setEnabled(false); return; }
    let active = true;
    api.getAiStatus().then(res => { if (active) setEnabled(res.enabled); }).catch(() => {});
    return () => { active = false; };
  }, [loggedIn]));

  if (!loggedIn || !enabled) return null;
  // 커뮤니티 홈의 글쓰기 버튼과 같은 바닥 높이 (features/community/CommunityHomeScreen)
  const bottomSpace = DUO_SYSTEM_TABS ? insets.bottom : hasSideTabStrip(insets.right, Platform.OS) ? getSideStripBottomGap(insets.bottom) : getTabBarContentClearance(insets.bottom, Platform.OS);
  const bottom = bottomSpace + GAP + (pathname === '/community' ? SIZE + GAP : 0);
  const open = () => router.push('/ai');

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      {GlassView ? (
        <GlassView isInteractive glassEffectStyle="regular" colorScheme="dark" style={styles.glass}>
          <Pressable accessibilityRole="button" accessibilityLabel="AI 비서" onPress={open} style={styles.inner}>
            <Ionicons name="sparkles" size={24} color={Colors.brand.white} />
          </Pressable>
        </GlassView>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="AI 비서" onPress={open} style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}>
          <Ionicons name="sparkles" size={24} color={Colors.brand.white} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: 20 },
  glass: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: 'hidden' },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: {
    width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: Colors.brand.accent, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
});
