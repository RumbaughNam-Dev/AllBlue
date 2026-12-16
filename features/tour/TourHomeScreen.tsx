import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DeviceEventEmitter, View, Text, StyleSheet, ScrollView, FlatList, Pressable, ActivityIndicator, RefreshControl, Platform, useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { TideButton } from '@/components/tide';
import { useAppRouter, usePaneDefault } from '@/features/split/SplitPane';
import { DUO_SYSTEM_TABS } from '@/utils/foldable';
import { getTabBarContentClearance, getSideStripBottomGap, hasSideTabStrip } from '@/utils/tabBarLayout';
import { api, type TourCard, type TourHome } from '@/services/api';
import TourBanner from './TourBanner';
import { TourEmpty, TourPhotoCard } from './TourCards';
import { GRID_GAP, gridColumns } from './ui';
import { TOURS_CHANGED } from './nav';

const SIDE = 20;
const T = Colors.tide;

// 3장 투어 홈: 위 버튼 줄(고정: 내 투어 · 투어 검색) · 광고 최대 5개 · '참여자 모집중' · '인솔자 모집중' · '모집 마감' 세 줄
// (가로 스크롤, 최근 등록 순 10개) · 아래 '여행 만들기' 큰 버튼
// TIDE 리스킨 (2026-12-16): 큰 제목 '바다로 떠나는 다음 투어', '여행 만들기'는 떠 있는 버튼 → 목록 끝 메인 캡슐
export default function TourHomeScreen() {
  const appRouter = useAppRouter(); // 상세는 펼친 화면이면 오른쪽 칸
  const router = useRouter(); // 등록 · 내 투어 · 검색 · 전체보기는 전체 화면 (24장)
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const [home, setHome] = useState<TourHome | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  usePaneDefault('tour', { message: '투어를 고르면 여기에 보여요', hint: '왼쪽에서 궁금한 투어를 눌러 보세요' });

  const load = useCallback(async (mode: 'first' | 'refresh' | 'quiet' = 'quiet') => {
    if (mode === 'refresh') setRefreshing(true);
    try {
      setHome(await api.getTourHome());
      setState('ready');
    } catch {
      setState(prev => (prev === 'ready' ? prev : 'error'));
    } finally {
      setRefreshing(false);
    }
  }, []);
  const first = useRef(true);
  useFocusEffect(useCallback(() => { void load(first.current ? 'first' : 'quiet'); first.current = false; }, [load]));
  // 펼친 화면에선 홈이 계속 보여서, 투어가 바뀌면 바로 다시 받음
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(TOURS_CHANGED, () => { void load(); });
    return () => sub.remove();
  }, [load]);

  const openTour = (tourId: number) => appRouter.push({ pathname: '/tour-detail', params: { id: String(tourId) } });
  const bottomSpace = DUO_SYSTEM_TABS ? insets.bottom : hasSideTabStrip(insets.right, Platform.OS) ? getSideStripBottomGap(insets.bottom) : getTabBarContentClearance(insets.bottom, Platform.OS);

  // 광고: 가로 16:9, 화면 높이의 1/3을 넘지 않게
  const inner = Math.max(0, width - SIDE * 2);
  const bannerHeight = Math.min(inner * 9 / 16, windowHeight / 3);
  // 줄 카드: 바형에선 2개와 다음 카드가 조금 보이게 (넓으면 4개)
  const columns = gridColumns(inner);
  const cardWidth = inner ? Math.floor((inner - GRID_GAP * columns) / (columns + 0.25)) : 0;
  const empty = home && !home.banners.length && !home.recruiting.length && !home.seeking.length && !home.closed?.length;

  return (
    <View style={styles.container} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <Text style={styles.hero} accessibilityRole="header">바다로 떠나는{'\n'}다음 투어</Text>
      <View style={styles.actions}>
        <ActionChip label="내 투어" onPress={() => router.push('/tour-mine')} />
        <ActionChip icon="search" label="투어 검색" onPress={() => router.push('/tour-search')} />
      </View>

      {state === 'loading' && !home ? (
        <View style={styles.center}><ActivityIndicator size="large" color={T.textMute} /></View>
      ) : state === 'error' && !home ? (
        <Pressable onPress={() => void load('first')} style={styles.center}>
          <Text style={styles.emptyText}>투어를 불러오지 못했어요. 눌러서 다시 시도해 주세요.</Text>
        </Pressable>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: bottomSpace + 100 }, empty && styles.scrollEmpty]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor="rgba(255,255,255,0.6)" />}
        >
          {empty ? <TourEmpty message="등록된 투어가 없어요." /> : (
            <>
              {!!home?.banners.length && inner > 0 && (
                <View style={styles.bannerArea}>
                  <TourBanner banners={home.banners} width={inner} height={bannerHeight} onPress={banner => openTour(banner.tourId)} />
                </View>
              )}
              <Row title="참여자 모집중" tours={home?.recruiting ?? []} cardWidth={cardWidth} emptyText="지금 모집 중인 투어가 없어요."
                onSeeAll={() => router.push({ pathname: '/tour-list', params: { status: 'RECRUITING' } })} onOpen={openTour} />
              <Row title="인솔자 모집중" tours={home?.seeking ?? []} cardWidth={cardWidth} emptyText="인솔 강사님을 찾는 투어가 없어요."
                onSeeAll={() => router.push({ pathname: '/tour-list', params: { status: 'SEEKING_LEADER' } })} onOpen={openTour} />
              <Row title="모집 마감" tours={home?.closed ?? []} cardWidth={cardWidth} emptyText="모집 마감된 투어가 없어요."
                onSeeAll={() => router.push({ pathname: '/tour-list', params: { status: 'CLOSED' } })} onOpen={openTour} />
            </>
          )}
          {/* 여행 만들기 (2026-11-08): 누르면 참여자 · 인솔자를 고르는 등록 화면. TIDE: 목록 끝 메인 캡슐 */}
          <View style={styles.createArea}>
            <TideButton label="여행 만들기" onPress={() => router.push('/tour-register')} />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function Row({ title, tours, cardWidth, emptyText, onSeeAll, onOpen }: {
  title: string; tours: TourCard[]; cardWidth: number; emptyText: string; onSeeAll: () => void; onOpen: (id: number) => void;
}) {
  return (
    <>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {tours.length ? (
          <Pressable accessibilityRole="button" onPress={onSeeAll} hitSlop={8} style={({ pressed }) => [styles.seeAllPill, pressed && { backgroundColor: T.glassPressed }]}>
            <Text style={styles.seeAll}>전체보기</Text>
          </Pressable>
        ) : null}
      </View>
      {tours.length && cardWidth ? (
        <FlatList
          data={tours}
          keyExtractor={tour => String(tour.id)}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardList}
          renderItem={({ item }) => <TourPhotoCard tour={item} width={cardWidth} onPress={() => onOpen(item.id)} />}
        />
      ) : <Text style={styles.rowEmpty}>{emptyText}</Text>}
    </>
  );
}

// 글래스 캡슐 칩 (TIDE)
function ActionChip({ icon, label, onPress }: { icon?: 'add' | 'search'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { backgroundColor: T.glassPressed }]}>
      <View style={styles.chipContent}>
        {icon && <Ionicons name={icon} size={15} color={T.text} />}
        <Text style={styles.chipText}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  hero: { fontFamily: 'SUIT-Bold', fontSize: 28, lineHeight: 38, letterSpacing: -0.5, color: T.text, paddingHorizontal: SIDE, paddingTop: 8, paddingBottom: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: SIDE, paddingBottom: 12 },
  chip: { height: 38, paddingHorizontal: 16, borderRadius: 19, justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  chipContent: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipText: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  scroll: { paddingTop: 4 },
  scrollEmpty: { flexGrow: 1 },
  bannerArea: { paddingHorizontal: SIDE, marginBottom: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SIDE, paddingTop: 26, paddingBottom: 12 },
  sectionTitle: { fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text },
  seeAllPill: { height: 32, paddingHorizontal: 14, borderRadius: 16, justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  seeAll: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.text },
  cardList: { paddingHorizontal: SIDE, gap: GRID_GAP },
  rowEmpty: { paddingHorizontal: SIDE, fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textMute },
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute, textAlign: 'center' },
  createArea: { paddingHorizontal: SIDE, paddingTop: 28 },
});
