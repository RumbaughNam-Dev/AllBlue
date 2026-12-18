import { getTabBarBottomPadding, getSideStripBottomGap, SIDE_STRIP_CENTER_SHIFT, TAB_BAR_HEIGHT } from '@/utils/tabBarLayout';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, Animated, LayoutChangeEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/tabs';
import Colors from '@/constants/Colors';
import TabLineIcon, { type TabIconName } from '@/components/tide/TabIcons';

type TabIconConfig = {
  icon: TabIconName;
  label: string;
};

// By route name, so a tab that is shown only to some users doesn't shift the others' icons.
// TIDE 리스킨: 탭 4개. 홈(index, 시안 첫 화면)은 탭 캡슐에 칸이 없고 로고 · 캡슐 옆 동그란 홈 버튼으로 감. '일정'(b)은 캘린더 화면.
// 캘린더 위젯 주소(allblue://calendar)는 app/+native-intent.ts가 홈으로 넘김
const TAB_ICONS: Record<string, TabIconConfig> = {
  b: { icon: 'calendar', label: '일정' },
  c: { icon: 'users', label: '친구' },
  community: { icon: 'message', label: '커뮤니티' },
  tour: { icon: 'send', label: '투어' },
};

// 시안 그대로 (2026-12-17): 얇은 선 아이콘 + 굵은 글, 활성 탭만 흰색 · 비활성은 중간 회색 (같은 아이콘, 색만 다름)
const INACTIVE = 'rgba(255,255,255,0.5)';
function TabIcon({ focused, tab, showLabel }: { focused: boolean; tab: TabIconConfig; showLabel: boolean }) {
  const color = focused ? Colors.brand.white : INACTIVE;
  return (
    <View style={{ alignItems: 'center' }}>
      <TabLineIcon name={tab.icon} size={21} color={color} />
      {showLabel && <Text style={[styles.tabLabel, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{tab.label}</Text>}
    </View>
  );
}

// 모든 탭에서 탭 캡슐 오른쪽(듀오 세로 캡슐은 아래)에 항상 떠 있는 '일정추가' (핵심 행동이라 메인 색). 탭마다 나타났다 사라지면 탭 위치가 흔들려서 항상 보임
function AddScheduleButton({ size }: { size: number }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="일정 만들기"
      onPress={() => router.push({ pathname: '/schedule-add', params: { date: '' } })}
      style={({ pressed }) => [styles.addButton, { width: size, height: size, borderRadius: size / 2 }, pressed && { backgroundColor: Colors.tide.mainPressed }]}
    >
      <TabLineIcon name="plus" size={22} strokeWidth={2.2} color={Colors.tide.onMain} />
      <Text style={styles.addLabel}>일정추가</Text>
    </Pressable>
  );
}

// 홈 버튼 (2026-12-18 사용자): 가로 캡슐은 '일정' 왼쪽, 접은 듀오 세로 캡슐은 그 위에 동그란 글래스 버튼.
// 홈은 탭 바에 칸이 없어서(앱 첫 화면 · 로고로 감) 따로 둠. 홈에 있으면 흰 아이콘 · 밝은 테두리
const HOME_SIZE = 48;
function HomeButton({ focused, onPress }: { focused: boolean; onPress: () => void }) {
  const color = focused ? Colors.brand.white : INACTIVE;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="홈"
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={({ pressed }) => [styles.homeButton, focused && styles.homeFocused, pressed && { backgroundColor: 'rgba(40,46,56,0.95)' }]}
    >
      <TabLineIcon name="home" size={21} color={color} />
    </Pressable>
  );
}

// 캡슐 안쪽 여백 (시안: 선택된 탭 알약이 위아래 · 양옆 6pt 안쪽). 캡슐 테두리 1pt 안쪽 기준
const PAD = 6;
const ROW_HEIGHT = TAB_BAR_HEIGHT - 2;
const PILL_HEIGHT = ROW_HEIGHT - PAD * 2;

// 접은 아이폰 듀오의 오른쪽 여백: 같은 캡슐을 세로로 세움 (칸 높이 = 아이콘 + 글)
const V_SLOT_HEIGHT = 58;

// 접은 듀오에서 오른쪽 여백 세로 탭 메뉴(캡슐 + 일정추가)의 맨 위 (창 기준 pt). 탭 4개 · 일정추가는 항상 있어서 자리가 고정.
// 닫기 · 뒤로가기 버튼을 이 바로 위에 둬서 위쪽 다이나믹 아일랜드가 커져도 겹치지 않게 함 (StripBackSlot)
export function getStripTabBarTop(windowHeight: number, bottomInset: number, stripWidth: number): number {
  const barSize = Math.min(TAB_BAR_HEIGHT, stripWidth - 4);
  const capsule = Object.keys(TAB_ICONS).length * V_SLOT_HEIGHT + PAD * 2 + 2; // 칸들 + 안쪽 여백 + 테두리
  return windowHeight - getSideStripBottomGap(bottomInset) - (HOME_SIZE + 10 + capsule + 10 + barSize); // 10: columnWithAdd gap
}

type Props = BottomTabBarProps & {
  // Width of the right safe-area strip to stand the bar up in, instead of floating it at the bottom.
  stripWidth?: number;
  // Closes screens stacked over the tabs; true when it did, so the tab opens even if already selected.
  leaveStack?: () => boolean;
};

export default function CustomTabBar({ state, descriptors, emitter, navigateToTab, stripWidth, leaveStack }: Props) {
  const insets = useSafeAreaInsets();
  const vertical = stripWidth !== undefined;
  // Vertical: as wide as the strip allows, up to the usual bar height.
  const barSize = vertical ? Math.min(TAB_BAR_HEIGHT, stripWidth - 4) : TAB_BAR_HEIGHT;
  // 세로 캡슐 안 칸 폭 (테두리 1pt · 안쪽 여백 PAD 빼고)
  const vSlotWidth = barSize - 2 - PAD * 2;
  // Only shown tabs with an icon get a slot; the highlight and slot sizes follow them, not state.routes.
  const routes = state.routes.filter((route) => !descriptors[route.key]?.options.hidden && TAB_ICONS[route.name]);
  const focusedKey = state.routes[state.index]?.key;
  const focusedIndex = routes.findIndex((route) => route.key === focusedKey);
  const homeRoute = state.routes.find((route) => route.name === 'index');
  const homeFocused = !!homeRoute && homeRoute.key === focusedKey;
  const goHome = () => {
    if (!homeRoute) return;
    const leftStack = leaveStack?.() ?? false;
    const event = emitter.emit({ type: 'tabPress', target: homeRoute.key, canPreventDefault: true });
    if ((leftStack || !homeFocused) && !event.defaultPrevented) navigateToTab(homeRoute.key);
  };
  const tabCount = routes.length;
  const slideX = useRef(new Animated.Value(0)).current;
  // Length of the tab row along the bar, inside its padding; 0 until laid out.
  const [rowLength, setRowLength] = useState(0);
  // Vertical slots have a fixed height; horizontal ones share the row, so a tab shown or hidden resizes them.
  const tabLength = rowLength > 0 && tabCount > 0 ? (vertical ? V_SLOT_HEIGHT : rowLength / tabCount) : 0;

  // 홈(탭 바에 칸이 없음)에 있다가 탭을 누르면 밀려 들어오지 않고 그 자리에 바로 (2026-11-09)
  const prevFocused = useRef(focusedIndex);
  useEffect(() => {
    const from = prevFocused.current;
    prevFocused.current = focusedIndex;
    if (tabLength > 0 && focusedIndex >= 0 && from < 0) {
      slideX.setValue(focusedIndex * tabLength);
    } else if (tabLength > 0 && focusedIndex >= 0) {
      Animated.spring(slideX, {
        toValue: focusedIndex * tabLength,
        damping: 18,
        stiffness: 180,
        useNativeDriver: true,
      }).start();
    }
  }, [focusedIndex, tabLength]);

  const onTabRowLayout = (e: LayoutChangeEvent) => {
    const totalLength = vertical ? e.nativeEvent.layout.height : e.nativeEvent.layout.width;
    const padding = PAD * 2;
    const length = totalLength - padding;
    // Put the highlight on the focused tab without sliding there.
    if (focusedIndex >= 0) slideX.setValue(focusedIndex * (vertical ? V_SLOT_HEIGHT : length / tabCount));
    setRowLength(length);
  };

  const content = (
    <View style={[styles.tabRow, vertical && { flexDirection: 'column', width: barSize - 2, height: undefined, borderRadius: (barSize - 2) / 2 }]} onLayout={onTabRowLayout}>
      {/* Sliding highlight */}
      {tabLength > 0 && focusedIndex >= 0 && (
        <Animated.View
          style={[
            styles.highlight,
            vertical ? {
              width: vSlotWidth,
              height: V_SLOT_HEIGHT,
              borderRadius: vSlotWidth / 2,
              transform: [{ translateY: slideX }],
            } : {
              width: tabLength,
              transform: [{ translateX: slideX }],
            },
          ]}
        />
      )}

      {/* Tab buttons */}
      {routes.map((route, index) => {
        const isFocused = focusedIndex === index;
        const tab = TAB_ICONS[route.name];

        const onPress = () => {
          const leftStack = leaveStack?.() ?? false;
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if ((leftStack || !isFocused) && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <Pressable key={route.key} onPress={onPress} style={[styles.tab, vertical && { flex: 0, width: vSlotWidth, height: V_SLOT_HEIGHT }]}>
            <TabIcon focused={isFocused} tab={tab} showLabel />
          </Pressable>
        );
      })}
    </View>
  );

  // 시안의 어두운 글래스 캡슐 (iOS 리퀴드 글래스 대신, 기기마다 같은 모양)
  const glass = Platform.OS === 'ios' ? (
    <BlurView intensity={60} tint="dark" style={[styles.blurContainer, vertical ? { width: barSize, borderRadius: barSize / 2 } : styles.barFlex]}>
      {content}
    </BlurView>
  ) : (
    <View style={[styles.androidContainer, vertical ? { width: barSize, borderRadius: barSize / 2 } : styles.barFlex]}>
      {content}
    </View>
  );

  return (
    <View style={vertical
      ? [styles.stripContainer, { width: stripWidth, right: 0, paddingRight: SIDE_STRIP_CENTER_SHIFT * 2, paddingBottom: getSideStripBottomGap(insets.bottom) }]
      : [styles.container, { paddingBottom: getTabBarBottomPadding(insets.bottom, Platform.OS) }]}>
      <View style={vertical ? styles.columnWithAdd : styles.rowWithAdd}>
        {homeRoute && <HomeButton focused={homeFocused} onPress={goHome} />}
        {glass}
        <AddScheduleButton size={barSize} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  // 넓은 화면(펼친 듀오 등)에서도 시안 폰 폭의 캡슐 그대로 가운데에 (탭이 길게 늘어나지 않게)
  rowWithAdd: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', maxWidth: 460 },
  columnWithAdd: { alignItems: 'center', gap: 10 },
  barFlex: { flex: 1 },
  // Fills the right safe-area strip of the window (drawn by StripTabBarHost above all screens);
  // the bar sits at its bottom, level with the screens' bottom content.
  stripContainer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // 시안: 바탕 #11161F 글래스 · 테두리 흰색 16%
  blurContainer: {
    borderRadius: TAB_BAR_HEIGHT / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(17,22,31,0.82)',
  },
  androidContainer: {
    borderRadius: TAB_BAR_HEIGHT / 2,
    backgroundColor: 'rgba(17,22,31,0.97)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  addButton: {
    backgroundColor: Colors.tide.main,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00D6C9',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  homeButton: {
    width: HOME_SIZE,
    height: HOME_SIZE,
    borderRadius: HOME_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17,22,31,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  homeFocused: { borderColor: 'rgba(255,255,255,0.4)', backgroundColor: 'rgba(40,46,56,0.95)' },
  addLabel: { fontFamily: 'SUIT-Bold', fontSize: 11, color: Colors.tide.onMain, marginTop: 1 },
  tabLabel: { fontFamily: 'SUIT-Bold', fontSize: 11, marginTop: 4 },
  tabRow: {
    flexDirection: 'row',
    height: ROW_HEIGHT,
    alignItems: 'center',
    padding: PAD,
    overflow: 'hidden',
    borderRadius: TAB_BAR_HEIGHT / 2,
  },
  // 시안: 선택된 탭은 밝은 글래스 알약 (채움 흰색 16% · 테두리 흰색 30%)
  highlight: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: PILL_HEIGHT,
  },
});
