import { getTabBarBottomPadding, getSideStripBottomGap, SIDE_STRIP_CENTER_SHIFT, TAB_BAR_HEIGHT } from '@/utils/tabBarLayout';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, Animated, Easing, LayoutChangeEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LiquidGlassView } from '@/utils/liquidGlass';
import type { BottomTabBarProps } from 'expo-router/tabs';
import Colors from '@/constants/Colors';
import { Ionicons } from '@expo/vector-icons';

type TabIconConfig = {
  icon: string;
  iconOutline: string;
  label: string;
};

// By route name, so a tab that is shown only to some users doesn't shift the others' icons.
// TIDE 리스킨: 탭 4개. 홈(index, 시안 첫 화면)은 탭 바에 칸이 없고 로고로 감. '일정'(b)은 캘린더 화면.
// calendar는 예전 주소라 '일정' 탭으로 넘김
const TAB_ICONS: Record<string, TabIconConfig> = {
  b: { icon: 'calendar', iconOutline: 'calendar-outline', label: '일정' },
  c: { icon: 'people', iconOutline: 'people-outline', label: '친구' },
  community: { icon: 'chatbubble', iconOutline: 'chatbubble-outline', label: '커뮤니티' },
  tour: { icon: 'paper-plane', iconOutline: 'paper-plane-outline', label: '투어' },
};

// 탭은 모노톤: 활성 탭만 흰색 · 밝은 글래스, 비활성은 중간 회색
function TabIcon({ focused, tab, showLabel }: { focused: boolean; tab: TabIconConfig; showLabel: boolean }) {
  const opacity = useRef(new Animated.Value(focused ? 1 : 0.5)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: focused ? 1 : 0.5,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [focused]);

  return (
    <Animated.View style={{ opacity, alignItems: 'center' }}>
      <Ionicons name={(focused ? tab.icon : tab.iconOutline) as any} size={21} color={Colors.brand.white} />
      {showLabel && <Text style={styles.tabLabel} numberOfLines={1}>{tab.label}</Text>}
    </Animated.View>
  );
}

// 홈 · 일정 탭에서만 탭 캡슐 오른쪽에 같은 높이로 떠 있는 '일정추가' (핵심 행동이라 메인 색)
function AddScheduleButton({ size }: { size: number }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="일정 만들기"
      onPress={() => router.push({ pathname: '/schedule-add', params: { date: '' } })}
      style={({ pressed }) => [styles.addButton, { width: size, height: size, borderRadius: size / 2 }, pressed && { backgroundColor: Colors.tide.mainPressed }]}
    >
      <Ionicons name="add" size={22} color={Colors.tide.onMain} />
      <Text style={styles.addLabel}>일정추가</Text>
    </Pressable>
  );
}

// Vertical bar: a rounded rectangle, not a fully rounded (oval-looking) capsule.
const STRIP_RADIUS = 20;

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
  const tabSize = barSize - 8;
  // Only shown tabs with an icon get a slot; the highlight and slot sizes follow them, not state.routes.
  const routes = state.routes.filter((route) => !descriptors[route.key]?.options.hidden && TAB_ICONS[route.name]);
  const focusedKey = state.routes[state.index]?.key;
  const showAdd = ['index', 'b'].includes(state.routes[state.index]?.name ?? '');
  const focusedIndex = routes.findIndex((route) => route.key === focusedKey);
  const tabCount = routes.length;
  const slideX = useRef(new Animated.Value(0)).current;
  // Length of the tab row along the bar, inside its padding; 0 until laid out.
  const [rowLength, setRowLength] = useState(0);
  // Vertical tabs are fixed squares; horizontal ones share the row, so a tab shown or hidden resizes them.
  const tabLength = rowLength > 0 && tabCount > 0 ? (vertical ? tabSize : rowLength / tabCount) : 0;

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
    const padding = 8; // 4px each side
    const length = totalLength - padding;
    // Put the highlight on the focused tab without sliding there.
    if (focusedIndex >= 0) slideX.setValue(focusedIndex * (vertical ? tabSize : length / tabCount));
    setRowLength(length);
  };

  const content = (
    <View style={[styles.tabRow, vertical && { flexDirection: 'column', width: barSize, height: undefined, borderRadius: STRIP_RADIUS - 4 }]} onLayout={onTabRowLayout}>
      {/* Sliding highlight */}
      {tabLength > 0 && focusedIndex >= 0 && (
        <Animated.View
          style={[
            styles.highlight,
            vertical ? {
              width: tabSize,
              height: tabLength,
              borderRadius: STRIP_RADIUS - 6,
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
          <Pressable key={route.key} onPress={onPress} style={[styles.tab, vertical && { flex: 0, width: tabSize, height: tabSize }]}>
            <TabIcon focused={isFocused} tab={tab} showLabel={!vertical} />
          </Pressable>
        );
      })}
    </View>
  );

  const glass = LiquidGlassView ? (
    <LiquidGlassView glassEffectStyle="regular" colorScheme="dark" style={[styles.blurContainer, vertical ? { width: barSize, borderRadius: STRIP_RADIUS } : styles.barFlex]}>
      {content}
    </LiquidGlassView>
  ) : Platform.OS === 'ios' ? (
    <BlurView intensity={60} tint="dark" style={[styles.blurContainer, vertical ? { width: barSize, borderRadius: STRIP_RADIUS } : styles.barFlex]}>
      {content}
    </BlurView>
  ) : (
    <View style={[styles.androidContainer, vertical ? { width: barSize, borderRadius: STRIP_RADIUS } : styles.barFlex]}>
      {content}
    </View>
  );

  return (
    <View style={vertical
      ? [styles.stripContainer, { width: stripWidth, right: 0, paddingRight: SIDE_STRIP_CENTER_SHIFT * 2, paddingBottom: getSideStripBottomGap(insets.bottom) }]
      : [styles.container, { paddingBottom: getTabBarBottomPadding(insets.bottom, Platform.OS) }]}>
      <View style={vertical ? styles.columnWithAdd : styles.rowWithAdd}>
        {glass}
        {showAdd && <AddScheduleButton size={barSize} />}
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
  rowWithAdd: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%' },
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
  blurContainer: {
    borderRadius: TAB_BAR_HEIGHT / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  androidContainer: {
    borderRadius: TAB_BAR_HEIGHT / 2,
    backgroundColor: 'rgba(22, 28, 36, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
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
  addLabel: { fontFamily: 'SUIT-Bold', fontSize: 10, color: Colors.tide.onMain, marginTop: -1 },
  tabLabel: { fontFamily: 'SUIT-SemiBold', fontSize: 10, color: Colors.brand.white, marginTop: 3 },
  tabRow: {
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    alignItems: 'center',
    padding: 4,
    overflow: 'hidden',
    borderRadius: TAB_BAR_HEIGHT / 2,
  },
  highlight: {
    position: 'absolute',
    top: 4,
    left: 4,
    height: TAB_BAR_HEIGHT - 8,
    borderRadius: (TAB_BAR_HEIGHT - 8) / 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: TAB_BAR_HEIGHT - 8,
  },
});
