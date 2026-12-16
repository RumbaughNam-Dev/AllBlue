import StartupPopups from '@/features/notices/StartupPopups';
import NotificationBell from '@/features/notifications/NotificationBell';
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { AppState, View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import type { ViewInstance } from 'react-native';
import { Tabs, useRouter, useFocusEffect } from 'expo-router';
import { hasSideTabStrip } from '@/utils/tabBarLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomTabBar from '@/components/CustomTabBar';
import { StripTabBarRelay, useStripTabBarSetter } from '@/components/StripTabBarHost';
import SideSheet from '@/components/SideSheet';
import Colors from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import { Image } from 'react-native';
import { adminBadgeText, useAdminPendingCounts } from '@/hooks/useAdminPendingCounts';
import { SplitProvider, PaneHost, useIsSplit, useActivePane } from '@/features/split/SplitPane';
import { NativeTabs } from 'expo-router/native-tabs';
import { Ionicons } from '@expo/vector-icons';
import { DUO_SYSTEM_TABS } from '@/utils/foldable';
import GamePickerPopup from '@/features/games/GamePickerPopup';
import { useNewGameBadge } from '@/features/games/newBadge';
import QuestPopup from '@/features/grade/QuestPopup';
import GradeStartup from '@/features/grade/GradeStartup';
import { registerAvatarTarget, useGamePickerRequests, useDailyLeft, useUserGrade } from '@/features/grade/store';
import { TideBackground } from '@/components/tide';
import { hasInstructorAccess } from '@/utils/userRole';
import { refreshDiveActivity } from '@/features/liveActivity/sync';
import { refreshHomeWidgets } from '@/features/homeWidgets/sync';
import AiFab from '@/features/ai/AiFab';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const [sheetVisible, setSheetVisible] = useState(false);
  const [gamesVisible, setGamesVisible] = useState(false);
  const newGame = useNewGameBadge();
  const { user, updateUser } = useAuth();
  const grade = useUserGrade(user?.id);
  const questLeft = useDailyLeft();
  const showGames = true; // 2026-11-20 모두에게 공개 (그 전엔 admin만)
  // 투어 · 커뮤니티 탭은 만드는 동안 admin에게만 보였음 (그동안 다른 사용자는 탭 3개)
  const showTour = true; // 2026-11-09 모두에게 공개 (그 전엔 admin만) — 백엔드 TOURS_OPEN_TO_ALL과 함께
  const showCommunity = true; // 2026-11-06 모두에게 공개 (그 전엔 admin만)
  const router = useRouter();
  // 경험치 · 배지가 빨려 들어갈 프로필 사진 자리
  const avatarRef = useRef<ViewInstance>(null);
  useEffect(() => {
    registerAvatarTarget(() => new Promise(resolve => {
      const node = avatarRef.current;
      if (!node) return resolve(null);
      node.measureInWindow((x, y, width, height) => resolve(width ? { x, y, width, height } : null));
    }));
    return () => registerAvatarTarget(null);
  }, []);
  // 퀘스트 '게임 한 판 하기' → 게임 고르기 팝업
  const gameRequests = useGamePickerRequests();
  useEffect(() => { if (gameRequests) { newGame.markSeen(); setGamesVisible(true); } }, [gameRequests]); // eslint-disable-line react-hooks/exhaustive-deps
  const updateUserRef = useRef(updateUser);
  updateUserRef.current = updateUser;
  // 16장: admin이면 프로필 사진에 관리자 기능의 처리할 건수 합계 (프로필 '관리자 기능' 버튼과 같은 숫자)
  const { total: adminTotal, reload: reloadAdminCounts } = useAdminPendingCounts(user?.level === 'A');

  useFocusEffect(useCallback(() => {
    if (!user?.id) return;
    let active = true;
    let requestId = 0;
    const refresh = async () => {
      const id = ++requestId;
      try {
        const res = await api.getProfile();
        if (!active || id !== requestId || res.profile?.level == null) return;
        await updateUserRef.current({ level: res.profile.level, badgeLevel: res.profile.badgeLevel ?? null });
      } catch {
        // Retain the cached badge while offline; retry on focus or app return.
      }
    };
    void refresh();
    void reloadAdminCounts();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') { void refresh(); void reloadAdminCounts(); refreshDiveActivity(); refreshHomeWidgets(1000); }
    });
    return () => { active = false; subscription.remove(); };
  }, [user?.id, reloadAdminCounts]));

  return (
    <SplitProvider paneInScenes={DUO_SYSTEM_TABS}>
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <TabsBackground />
      {/* Toolbar — TIDE 리스킨 (2026-12-16): 로고 + Lv 배지(프로필) · 오른쪽에 알림 · 메뉴만. 퀘스트 · 게임은 메뉴 안으로 */}
      <View style={styles.toolbar}>
        <View style={styles.toolbarLeft}>
          {/* 왼쪽 로고를 누르면 홈. 홈은 아래 탭 바에 칸이 없고 앱을 열면 처음 보임 */}
          <Pressable accessibilityRole="button" accessibilityLabel="홈" hitSlop={8} onPress={() => router.navigate('/')}
            style={({ pressed }) => pressed && { opacity: 0.6 }}>
            <Text style={styles.toolbarTitle} numberOfLines={1}>all<Text style={{ color: Colors.tide.main }}>b</Text>lue</Text>
          </Pressable>
          {/* 프로필 사진을 Lv 배지 안에 압축 (경험치 · 배지가 빨려 들어가는 자리도 이 사진) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`내 프로필, ${levelPillText(user?.level, grade?.level)}`}
            style={({ pressed }) => [styles.levelPill, pressed && { backgroundColor: Colors.tide.electricPressed }]}
            onPress={() => router.push('/profile')}
          >
            <View ref={avatarRef} collapsable={false} style={styles.pillAvatar}>
              <PillAvatar uri={user?.profileImage} nickname={user?.nickname} />
              {adminBadgeText(adminTotal) ? (
                <View style={styles.adminCount} accessibilityLabel={`처리할 관리자 요청 ${adminBadgeText(adminTotal)}건`}>
                  <Text style={styles.adminCountText}>{adminBadgeText(adminTotal)}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.levelPillText} numberOfLines={1}>{levelPillText(user?.level, grade?.level)}</Text>
          </Pressable>
        </View>

        <View style={styles.toolbarActions}>
          <NotificationBell key={user?.id} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={newGame.isNew || questLeft ? '메뉴, 새 소식 있음' : '메뉴'}
            style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: Colors.tide.glassPressed }]}
            onPress={() => setSheetVisible(true)}
          >
            <Ionicons name="menu" size={20} color="white" />
            {newGame.isNew || questLeft ? <View style={styles.menuDot} /> : null}
          </Pressable>
        </View>
      </View>

      {DUO_SYSTEM_TABS ? <DuoTabsBody showTour={showTour} showCommunity={showCommunity} /> : <TabsBody showTour={showTour} showCommunity={showCommunity} />}
      {/* 시스템 탭(듀오) 모드는 왼쪽 칸이 따로 없어 화면 기준 오른쪽 아래 */}
      {DUO_SYSTEM_TABS && <AiFab />}

      {user && <StartupPopups key={user.id} userId={user.id} />}
      {user && <GradeStartup key={`grade-${user.id}`} userId={user.id} />}
      <QuestPopup />

      {/* Side Sheet */}
      <SideSheet visible={sheetVisible} onClose={() => setSheetVisible(false)} newGame={showGames && newGame.isNew}
        onOpenGames={showGames ? () => { newGame.markSeen(); setGamesVisible(true); } : undefined} />
      {showGames && <GamePickerPopup visible={gamesVisible} onClose={() => setGamesVisible(false)} />}
    </View>
    </SplitProvider>
  );
}

// iPhone Duo: the system tab bar and its bottom accessory, which iOS moves to the spare strip on the
// right when unfolded. Each tab screen holds its own right pane (SplitScene).
function DuoTabsBody({ showTour, showCommunity }: { showTour: boolean; showCommunity: boolean }) {
  const { activeTab, route } = useActivePane();
  // Where the in-screen '다이빙 만들기' buttons were: the dive list, and the day shown on the right.
  const createDate = activeTab === 'b' ? '' : activeTab === 'calendar' && route?.pathname === '/schedule-daily' ? route.params.date : null;
  return (
    <NativeTabs tintColor={Colors.tide.main} iconColor="rgba(255,255,255,0.55)" backgroundColor={Colors.tide.bg}>
      {/* 시스템 탭 바(지금은 꺼 둠)는 숨긴 탭으로 갈 수 없어서 홈을 첫 탭으로 보여 줌 — 켤 때 다시 볼 것 */}
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf="house" />
        <NativeTabs.Trigger.Label>홈</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {/* TIDE 리스킨: 캘린더 + 다이빙 → '일정' 탭(b) 하나. 캘린더는 주소로만 */}
      <NativeTabs.Trigger name="calendar" hidden>
        <NativeTabs.Trigger.Icon sf="calendar" />
        <NativeTabs.Trigger.Label>캘린더</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="b">
        <NativeTabs.Trigger.Icon sf="calendar" />
        <NativeTabs.Trigger.Label>일정</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="c">
        <NativeTabs.Trigger.Icon sf="person.2" />
        <NativeTabs.Trigger.Label>친구</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="community" hidden={!showCommunity}>
        <NativeTabs.Trigger.Icon sf="bubble.left.and.bubble.right" />
        <NativeTabs.Trigger.Label>커뮤니티</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tour" hidden={!showTour}>
        <NativeTabs.Trigger.Icon sf="airplane" />
        <NativeTabs.Trigger.Label>투어</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      {createDate !== null && (
        <NativeTabs.BottomAccessory>
          <CreateDiveAccessory date={createDate} />
        </NativeTabs.BottomAccessory>
      )}
    </NativeTabs>
  );
}

function CreateDiveAccessory({ date }: { date: string }) {
  const router = useRouter();
  // 'inline' is the compact form iOS uses when the tab bar is minimized.
  const placement = NativeTabs.BottomAccessory.usePlacement();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="일정 만들기"
      onPress={() => router.push({ pathname: '/schedule-add', params: { date } })}
      style={({ pressed }) => [styles.accessory, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name="add" size={20} color={Colors.brand.white} />
      {placement === 'regular' && <Text style={styles.accessoryText}>일정 만들기</Text>}
    </Pressable>
  );
}

// Unfolded, the tab screen takes the left half and screens opened from it the right half.
function TabsBody({ showTour, showCommunity }: { showTour: boolean; showCommunity: boolean }) {
  const isSplit = useIsSplit();
  const insets = useSafeAreaInsets();
  // With a side strip the bar is drawn by StripTabBarHost above every screen, not inside the left half.
  const setStripBar = useStripTabBarSetter();
  const strip = hasSideTabStrip(insets.right, Platform.OS) && setStripBar !== null;
  return (
    <View style={styles.body}>
      <View style={styles.half}>
        <Tabs
          tabBar={(props) => strip ? <StripTabBarRelay {...props} onChange={setStripBar} /> : <CustomTabBar {...props} />}
          screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
        >
          {/* 홈은 첫 화면이라 맨 앞 (안드로이드 뒤로가기도 홈으로). CustomTabBar에 아이콘이 없어 탭 바엔 안 보임 */}
          <Tabs.Screen name="index" />
          <Tabs.Screen name="calendar" />
          <Tabs.Screen name="b" />
          <Tabs.Screen name="c" />
          {/* 막히면 탭 바에서 빠지고, 주소로 열어도 첫 탭으로 돌아감 */}
          <Tabs.Protected guard={showCommunity}>
            <Tabs.Screen name="community" />
          </Tabs.Protected>
          <Tabs.Protected guard={showTour}>
            <Tabs.Screen name="tour" />
          </Tabs.Protected>
        </Tabs>
        {/* AI 비서 버튼: 탭 첫 화면(왼쪽 칸)의 오른쪽 아래 */}
        <AiFab />
      </View>
      {isSplit && (
        <View style={[styles.half, styles.paneHalf]}>
          <PaneHost />
        </View>
      )}
    </View>
  );
}


// 펼친 아이폰 듀오(좌우 칸)에서는 칸마다 위쪽 물빛
function TabsBackground() {
  return <TideBackground split={useIsSplit()} />;
}

// Lv 배지 글: 활동 등급 레벨 + 역할 (강사 · 관리자). 등급을 아직 모르면 역할만
function levelPillText(level?: string | number | null, gradeLevel?: number | null) {
  const role = level === 'A' ? '관리자' : hasInstructorAccess(level) ? '강사' : null;
  const lv = gradeLevel != null ? `Lv.${gradeLevel}` : null;
  return [lv, role].filter(Boolean).join(' · ') || '내 프로필';
}

function PillAvatar({ uri, nickname }: { uri?: string | null; nickname?: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (uri && failed !== uri) return <Image source={{ uri }} style={styles.pillImage} onError={() => setFailed(uri)} />;
  return <View style={styles.pillImage}><Text style={styles.pillInitial}>{nickname?.charAt(0) || '?'}</Text></View>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.tide.bg,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
  },
  // Equal flex keeps the two halves exactly 1:1.
  half: {
    flex: 1,
  },
  accessory: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  accessoryText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 15,
    color: Colors.brand.white,
  },
  paneHalf: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(255,255,255,0.12)',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: 20,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolbarLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: 8 },
  toolbarTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 22,
    color: Colors.brand.white,
    letterSpacing: 0.5,
  },
  levelPill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingLeft: 4,
    paddingRight: 13,
    borderRadius: 18,
    backgroundColor: Colors.tide.electric,
  },
  pillAvatar: { width: 28, height: 28 },
  pillImage: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  pillInitial: { fontFamily: 'SUIT-Bold', fontSize: 12, color: 'white' },
  levelPillText: { flexShrink: 1, fontFamily: 'SUIT-Bold', fontSize: 13, color: 'white' },
  adminCount: {
    position: 'absolute', bottom: -5, right: -7, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.tide.warn, borderWidth: 1.5, borderColor: Colors.tide.electric,
  },
  adminCountText: { fontFamily: 'SUIT-Bold', fontSize: 9, color: 'white' },
  iconButton: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.tide.glass, borderWidth: 1, borderColor: Colors.tide.glassBorder,
  },
  menuDot: { position: 'absolute', top: 7, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.tide.warn },
});
