import { getScheduleMarkerColor } from '@/utils/scheduleMarker';
import { useTabBarClearance } from '@/hooks/useTabBarClearance';
import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Image, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { refreshDiveActivity } from '@/features/liveActivity/sync';
import { refreshHomeWidgets } from '@/features/homeWidgets/sync';
import { useAppRouter, usePaneDefault, SplitScene } from '@/features/split/SplitPane';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { api, Schedule, type PendingDocuments } from '@/services/api';
import { useCalendarSchedules } from '@/hooks/useCalendarSchedules';
import { TideButton, TideCard, TideChip, TideTag } from '@/components/tide';
import MiniCalendar from '@/features/schedule/MiniCalendar';
import GroupCards from '@/features/home/GroupCards';

// 앱 홈 (TIDE 시안 첫 화면, 2026-12-17): 앱을 열면 처음 보이고, 왼쪽 위 로고를 누르면 돌아옴.
//   아래 '일정' 탭은 예전 캘린더 화면 (app/(tabs)/b.tsx).
//   위: 다음 일정 (배경 없이 글과 카드만) → 월간 캘린더 + 필터 칩 → 다가오는 일정 타임라인 → 요약 카드
//   '내 일정'에서 날짜를 누르면 아래 타임라인이 그날부터의 일정으로 바뀜. 다른 필터는 예전처럼 그날 목록 화면을 엶.
//   일정 만들기는 아래 탭 캡슐 오른쪽의 '일정추가' 캡슐 (CustomTabBar)
//   라이브 액티비티 · 홈 화면 위젯도 여기서 맞춤 (예전 홈이 하던 일)

const T = Colors.tide;
const DAY_NAMES = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
const MAX_FUTURE_MONTHS = 3;

const pad = (n: number) => String(n).padStart(2, '0');
const dateKeyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthKey = (y: number, m: number) => `${y}-${m}`; // m: 1-12
const formatTime = (h: number, m: number) => `${pad(h)}:${pad(m)}`;

function parseDate(dateStr: string) {
  const [y, mo, d] = dateStr.split('-').map(Number);
  return new Date(y, mo - 1, d);
}
function startMs(s: Pick<Schedule, 'scheduleDate' | 'startHour' | 'startMinute'>) {
  const d = parseDate(s.scheduleDate);
  d.setHours(s.startHour, s.startMinute, 0, 0);
  return d.getTime();
}
function sectionTitle(dateStr: string) {
  const d = parseDate(dateStr);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAY_NAMES[d.getDay()]})`;
}
// '오늘 17:00' · '내일 17:00' · '12월 20일 10:00'
function whenText(s: Schedule, now: Date) {
  const d = parseDate(s.scheduleDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  const time = formatTime(s.startHour, s.startMinute);
  if (days === 0) return `오늘 ${time}`;
  if (days === 1) return `내일 ${time}`;
  if (days === 2) return `모레 ${time}`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${time}`;
}
function placeOf(s: Schedule) {
  return s.customLocation || s.poolName || '';
}
// 참가자 이름 + 프로필 사진 (사진은 2026-12-18 서버부터 옴, 그 전 서버는 이름만)
type Person = { name: string; image?: string | null };
function peopleOf(s: Schedule): Person[] {
  if (s.participants?.length) return s.participants.map((p) => ({ name: p.nickname, image: p.profileImage }));
  return (s.participantNames ?? []).map((name) => ({ name }));
}
const categoryTone = (s: Schedule) => (s.categoryCode === 'CERTIFICATION' ? 'electric' : 'neutral') as 'electric' | 'neutral';

const DOCS_SHOWN = 3;
const DOC_NAMES = { liability: '면책동의서', medical: '의료진술서' } as const;
const docWhen = (item: PendingDocuments['items'][number]) => {
  const [, m, d] = item.scheduleDate.split('-').map(Number);
  return `${m}월 ${d}일 ${pad(item.startHour)}:${pad(item.startMinute)}`;
};

export default function HomeScreen() {
  const router = useAppRouter();
  usePaneDefault('home', { message: '여기에 일정 상세 내용이 표시돼요', hint: '왼쪽에서 궁금한 일정을 눌러 보세요' });
  // iPhone Duo uses the system tab bar, which the safe area already clears.
  const bottomSpace = useTabBarClearance();

  // 캘린더 점 · 필터 (예전 캘린더 탭과 같은 데이터)
  const { events, calendarEvents, filter, filterOptions, error: calendarError, retry: retryCalendar, handleMonthChange, handleFilterChange } = useCalendarSchedules();

  // 타임라인: 내 일정 (예전 다이빙 탭과 같은 데이터), 월 단위로 불러 둠
  const [scheduleMap, setScheduleMap] = useState<Map<string, Schedule[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const loaded = useRef(new Set<string>());
  const failed = useRef(new Map<string, { year: number; month: number }>());
  const requests = useRef(new Map<string, symbol>());
  const lastMonthRef = useRef<{ year: number; month: number } | null>(null);
  const loadingMoreRef = useRef(false);

  // 홈 아래 '서류 미제출' 카드: 내가 만든 다가오는 일정에서 서류를 안 낸 교육생 (없으면 카드 없음)
  const [pendingDocs, setPendingDocs] = useState<PendingDocuments | null>(null);

  const [now, setNow] = useState(() => new Date());
  const todayKey = dateKeyOf(now);
  // 타임라인 시작 날짜 (기본: 오늘 — 지금 이후 일정)
  const [fromDate, setFromDate] = useState<string>(todayKey);
  const [calMonth, setCalMonth] = useState(() => ({ year: now.getFullYear(), month: now.getMonth() })); // month: 0-11

  const fetchMonth = useCallback(async (year: number, month: number, force = false) => {
    const key = monthKey(year, month);
    if (!force && loaded.current.has(key)) return true;
    const id = Symbol(key);
    requests.current.set(key, id);
    try {
      const res = await api.getMonthlySchedules(year, month);
      if (requests.current.get(key) !== id) return false;
      setScheduleMap((prev) => {
        const next = new Map(prev);
        const prefix = `${year}-${pad(month)}`;
        for (const k of [...next.keys()]) if (k.startsWith(prefix)) next.delete(k);
        for (const s of res.schedules ?? []) {
          if (!next.has(s.scheduleDate)) next.set(s.scheduleDate, []);
          next.get(s.scheduleDate)!.push(s);
        }
        return next;
      });
      loaded.current.add(key);
      failed.current.delete(key);
      setLoadError(failed.current.size > 0);
      const last = lastMonthRef.current;
      if (!last || year * 12 + month > last.year * 12 + last.month) lastMonthRef.current = { year, month };
      return true;
    } catch {
      if (requests.current.get(key) === id) {
        failed.current.set(key, { year, month });
        setLoadError(true);
      }
      return false;
    }
  }, []);

  // 처음 · 다시 볼 때: 이번 달과 다음 달, 이미 불러 둔 달은 새로
  useFocusEffect(useCallback(() => {
    let active = true;
    setNow(new Date());
    refreshDiveActivity(); // 다가오는 다이빙 라이브 액티비티
    refreshHomeWidgets(); // 홈 화면 위젯
    api.getPendingDocuments().then((res) => { if (active) setPendingDocs(res); }).catch(() => {});
    const run = async () => {
      if (loaded.current.size === 0) {
        setLoading(true);
        const d = new Date();
        const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
        await Promise.all([fetchMonth(d.getFullYear(), d.getMonth() + 1, true), fetchMonth(next.getFullYear(), next.getMonth() + 1, true)]);
        if (active) setLoading(false);
      } else {
        await Promise.all([...loaded.current].map((k) => {
          const [y, m] = k.split('-').map(Number);
          return fetchMonth(y, m, true);
        }));
      }
    };
    void run();
    return () => { active = false; requests.current.clear(); };
  }, [fetchMonth]));

  // 다른 달 날짜를 고르면 그 달과 다음 달을 불러 둠
  useEffect(() => {
    const d = parseDate(fromDate);
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    void fetchMonth(d.getFullYear(), d.getMonth() + 1);
    void fetchMonth(next.getFullYear(), next.getMonth() + 1);
  }, [fromDate, fetchMonth]);

  const all = useMemo(() => [...scheduleMap.values()].flat().sort((a, b) => startMs(a) - startMs(b)), [scheduleMap]);
  const nowMs = now.getTime();
  const upcoming = useMemo(() => all.filter((s) => startMs(s) >= nowMs), [all, nowMs]);
  const next = upcoming[0];

  // 타임라인: fromDate가 오늘이면 지금 이후, 아니면 그날 0시 이후
  const timeline = useMemo(() => {
    const from = fromDate === todayKey ? nowMs : parseDate(fromDate).getTime();
    const items = all.filter((s) => startMs(s) >= from);
    const sections: { date: string; items: Schedule[] }[] = [];
    for (const s of items) {
      const last = sections[sections.length - 1];
      if (last && last.date === s.scheduleDate) last.items.push(s);
      else sections.push({ date: s.scheduleDate, items: [s] });
    }
    return sections;
  }, [all, fromDate, todayKey, nowMs]);

  // 요약: 오늘 · 이번 주(오늘~일요일 전 토요일까지)
  const summary = useMemo(() => {
    const todays = all.filter((s) => s.scheduleDate === todayKey);
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7);
    const week = all.filter((s) => { const t = parseDate(s.scheduleDate).getTime(); return t >= weekStart.getTime() && t < weekEnd.getTime(); });
    const people = new Set(week.flatMap((s) => peopleOf(s).map((p) => p.name)));
    const kinds = new Map<string, number>();
    for (const s of week) kinds.set(s.categoryName, (kinds.get(s.categoryName) ?? 0) + 1);
    return { todays, week, people: people.size, kinds: [...kinds.entries()] };
  }, [all, todayKey, now]);

  const loadMore = async () => {
    if (loadingMoreRef.current || loadError) return;
    const last = lastMonthRef.current;
    if (!last) return;
    const limit = new Date(now.getFullYear(), now.getMonth() + MAX_FUTURE_MONTHS, 1);
    const target = new Date(last.year, last.month, 1); // last.month is 1-12 → next month
    if (target.getTime() > limit.getTime()) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    await fetchMonth(target.getFullYear(), target.getMonth() + 1);
    loadingMoreRef.current = false;
    setLoadingMore(false);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 400) void loadMore();
  };
  const retry = async () => {
    await Promise.all([...failed.current.values()].map(({ year, month }) => fetchMonth(year, month, true)));
  };

  const onMonthChange = (year: number, month: number) => {
    setCalMonth({ year, month });
    handleMonthChange(year, month);
  };
  const filterLabel = (key: string) => filterOptions.find((o) => o.key === key)?.label;
  const onDatePress = (date: string) => {
    if (filter === 'mine') {
      setFromDate(date);
      return;
    }
    // 다른 필터는 그날 목록 화면에서 (버디 찾기 글 등)
    const sourceLabel = filter.startsWith('group_') ? `${filterLabel(filter) ?? '그룹'} 그룹 일정` : filterLabel(filter) ?? '내 일정';
    router.push({ pathname: '/schedule-daily', params: { date, filter, sourceLabel } });
  };

  const openSchedule = (s: Schedule) => router.push({ pathname: '/schedule-detail', params: { id: String(s.id) } });
  const fromLabel = fromDate === todayKey ? '다가오는 일정' : `${sectionTitle(fromDate)}부터`;
  const todayDate = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${DAY_NAMES[now.getDay()]}`;

  return (
    <SplitScene tab="home">
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace + 100 }]}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={200}
      >
        {/* 다음 일정: 배경 없이 큰 글 + 카드 */}
        <Text style={styles.today}>{todayDate}</Text>
        {loading ? (
          <View style={styles.heroLoading}><ActivityIndicator color={T.textMute} /></View>
        ) : next ? (
          <>
            <Text style={styles.hero}>
              다음 일정은{'\n'}<Text style={styles.heroAccent}>{whenText(next, now)}</Text>이에요
            </Text>
            <NextCard schedule={next} upcomingCount={upcoming.length} onPress={() => openSchedule(next)} />
          </>
        ) : (
          <>
            <Text style={styles.hero}>다가오는 일정이{'\n'}<Text style={styles.heroAccent}>아직 없어요</Text></Text>
            <TideCard style={styles.emptyNext}>
              <Text style={styles.emptyNextText}>첫 일정을 만들면 여기에 다음 일정이 크게 보여요.</Text>
              <TideButton label="일정 만들기" size="md" onPress={() => router.push({ pathname: '/schedule-add', params: { date: '' } })} />
            </TideCard>
          </>
        )}

        {/* 월간 캘린더 + 필터 */}
        <View style={styles.monthRow}>
          <Text style={styles.monthYear}>{calMonth.year}년 <Text style={styles.monthBig}>{calMonth.month + 1}월</Text></Text>
          <View style={styles.monthArrows}>
            <ArrowButton icon="chevron-back" label="이전 달" onPress={() => {
              const d = new Date(calMonth.year, calMonth.month - 1, 1);
              onMonthChange(d.getFullYear(), d.getMonth());
            }} />
            <ArrowButton icon="chevron-forward" label="다음 달" onPress={() => {
              const d = new Date(calMonth.year, calMonth.month + 1, 1);
              onMonthChange(d.getFullYear(), d.getMonth());
            }} />
          </View>
        </View>
        {/* 한 줄로, 좌우로 넘겨 봄 (화면 가장자리까지 넘어가도록 바깥 여백만큼 넓힘) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
          {filterOptions.map((o) => (
            <TideChip key={o.key} label={o.label} selected={filter === o.key} onPress={() => handleFilterChange(o.key)} />
          ))}
        </ScrollView>
        {calendarError && (
          <Pressable onPress={retryCalendar} style={styles.errorRow}>
            <Text style={styles.errorText}>일정을 불러오지 못했어요. 눌러서 다시 시도해 주세요.</Text>
          </Pressable>
        )}
        <MiniCalendar
          year={calMonth.year}
          month={calMonth.month}
          events={events}
          calendarEvents={calendarEvents}
          selected={filter === 'mine' ? fromDate : null}
          today={todayKey}
          onDatePress={onDatePress}
          onSwipe={(dir) => {
            const d = new Date(calMonth.year, calMonth.month + (dir === 'next' ? 1 : -1), 1);
            onMonthChange(d.getFullYear(), d.getMonth());
          }}
        />

        {/* 다가오는 일정 */}
        <View style={styles.timelineHeader}>
          <Text style={styles.sectionTitle}>{fromLabel}</Text>
          {fromDate !== todayKey && (
            <Pressable accessibilityRole="button" onPress={() => setFromDate(todayKey)} style={({ pressed }) => [styles.smallPill, pressed && { backgroundColor: T.glassPressed }]}>
              <Text style={styles.smallPillText}>오늘부터</Text>
            </Pressable>
          )}
        </View>
        {loadError && (
          <Pressable onPress={retry} style={styles.errorRow}>
            <Text style={styles.errorText}>일정을 불러오지 못했어요. 눌러서 다시 시도해 주세요.</Text>
          </Pressable>
        )}
        {!loading && timeline.length === 0 && !loadError && (
          <TideCard style={styles.emptyTimeline}>
            <Text style={styles.emptyTimelineText}>{fromDate === todayKey ? '예정된 일정이 없어요.' : '이날부터 예정된 일정이 없어요.'}</Text>
          </TideCard>
        )}
        {timeline.map((section) => (
          <View key={section.date}>
            <Text style={styles.dateLabel}>{sectionTitle(section.date)}</Text>
            {section.items.map((s) => <TimelineCard key={s.id} schedule={s} onPress={() => openSchedule(s)} />)}
          </View>
        ))}
        {loadingMore && <ActivityIndicator style={{ marginVertical: 16 }} color={T.textMute} />}

        {/* 요약 카드 */}
        {!loading && (
          <View style={styles.summaryRow}>
            <TideCard style={styles.summaryCard}>
              <Text style={styles.summaryKicker}>오늘 · {now.getMonth() + 1}월 {now.getDate()}일</Text>
              <Text style={styles.summaryBig}>{summary.todays.length ? `일정 ${summary.todays.length}건` : '일정 없어요'}</Text>
              <Text style={styles.summarySub} numberOfLines={2}>
                {next ? `${whenText(next, now)} ${next.title}${summary.todays.length ? '' : ' 준비만 남았어요'}` : '편하게 쉬어 가는 날이에요'}
              </Text>
            </TideCard>
            <TideCard style={styles.summaryCard}>
              <Text style={[styles.summaryKicker, { color: T.electricText }]}>이번 주 요약</Text>
              <Text style={styles.summaryBig}>일정 {summary.week.length}건</Text>
              <Text style={styles.summarySub} numberOfLines={2}>
                {summary.week.length ? `${summary.kinds.slice(0, 2).map(([k, n]) => `${k} ${n}건`).join(' · ')}\n함께하는 사람 ${summary.people}명` : '이번 주는 아직 비어 있어요'}
              </Text>
            </TideCard>
          </View>
        )}
        {/* 서류 미제출 (시안 홈 맨 아래) */}
        {!loading && !!pendingDocs?.count && (
          <TideCard tone="warn" style={styles.docsCard}>
            <Text style={styles.docsKicker}>서류 미제출</Text>
            <Text style={styles.summaryBig}>교육생 {pendingDocs.count}명</Text>
            {pendingDocs.items.slice(0, DOCS_SHOWN).map((item) => (
              <Pressable key={`${item.scheduleId}-${item.participant.id}`} style={({ pressed }) => [styles.docsRow, pressed && { opacity: 0.6 }]}
                accessibilityRole="button" accessibilityLabel={`${item.participant.nickname} ${item.missing.map((m) => DOC_NAMES[m]).join(' · ')} 미제출, ${item.title} 일정 보기`}
                onPress={() => router.push({ pathname: '/schedule-detail', params: { id: String(item.scheduleId) } })}>
                <View style={styles.flex1}>
                  <Text style={styles.docsName} numberOfLines={1}>{item.participant.nickname}</Text>
                  <Text style={styles.docsSub} numberOfLines={1}>{item.missing.map((m) => DOC_NAMES[m]).join(' · ')} · {docWhen(item)} {item.title}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={T.textMute} />
              </Pressable>
            ))}
            {pendingDocs.count > DOCS_SHOWN && <Text style={styles.docsMore}>외 {pendingDocs.count - DOCS_SHOWN}명</Text>}
          </TideCard>
        )}
        {/* 내 그룹 (시안 홈 맨 아래 '물 NUDIVERS' 카드 자리) */}
        {!loading && <GroupCards />}
      </ScrollView>
    </SplitScene>
  );
}

function ArrowButton({ icon, label, onPress }: { icon: 'chevron-back' | 'chevron-forward'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.arrow, pressed && { backgroundColor: T.glassPressed }]}>
      <Ionicons name={icon} size={18} color="white" />
    </Pressable>
  );
}

// 겹친 작은 동그라미: 프로필 사진, 없거나 못 불러오면 이름 첫 글자
export function PeopleStack({ people, max = 4 }: { people: Person[]; max?: number }) {
  if (!people.length) return null;
  return (
    <View style={styles.stack}>
      {people.slice(0, max).map((p, i) => <StackDot key={i} person={p} index={i} />)}
    </View>
  );
}
function StackDot({ person, index }: { person: Person; index: number }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = person.image && failedImage !== person.image ? person.image : null;
  return (
    <View style={[styles.stackDot, { marginLeft: index ? -8 : 0, backgroundColor: STACK_COLORS[index % STACK_COLORS.length] }]}>
      {image ? (
        <Image source={{ uri: image }} style={styles.stackImage} onError={() => setFailedImage(image)} />
      ) : (
        <Text style={styles.stackText}>{person.name.charAt(0)}</Text>
      )}
    </View>
  );
}
const STACK_COLORS = ['#2C6E8F', '#5E3FF1', '#0E8F86', '#8F4A7A', '#7A6A2C'];

function NextCard({ schedule: s, upcomingCount, onPress }: { schedule: Schedule; upcomingCount: number; onPress: () => void }) {
  const people = peopleOf(s);
  const d = parseDate(s.scheduleDate);
  return (
    <TideCard onPress={onPress} style={styles.nextCard} accessibilityLabel={`다음 일정 ${s.title}`}>
      <Text style={styles.nextKicker}>다음 일정 · {d.getMonth() + 1}월 {d.getDate()}일 ({DAY_NAMES[d.getDay()]})</Text>
      <Text style={styles.nextTitle} numberOfLines={2}>{s.title}</Text>
      {placeOf(s) ? <Text style={styles.nextPlace} numberOfLines={1}>{placeOf(s)}</Text> : null}
      {people.length > 0 && (
        <View style={styles.peopleRow}>
          <PeopleStack people={people} />
          <Text style={styles.peopleText} numberOfLines={1}>{people.map((p) => p.name).join(', ')}</Text>
        </View>
      )}
      <View style={styles.statsRow}>
        <Stat value={formatTime(s.startHour, s.startMinute)} label="시작 시간" />
        <Stat value={`${s.participantCount ?? people.length}명`} label="함께하는 사람" />
        <Stat value={`${upcomingCount}건`} label="다가오는 일정" />
      </View>
    </TideCard>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function TimelineCard({ schedule: s, onPress }: { schedule: Schedule; onPress: () => void }) {
  const people = peopleOf(s);
  const pending = s.invitationStatus === 'pending' || s.invitationStatus === 'applied';
  return (
    <TideCard onPress={onPress} style={styles.tlCard} accessibilityLabel={`${formatTime(s.startHour, s.startMinute)} ${s.title}`}>
      <View style={styles.tlTimeCol}>
        <Text style={styles.tlTime}>{formatTime(s.startHour, s.startMinute)}</Text>
      </View>
      <View style={[styles.tlBar, { backgroundColor: getScheduleMarkerColor(s) }]} />
      <View style={styles.tlBody}>
        <View style={styles.tlTags}>
          {s.categoryName ? <TideTag label={s.categoryName} tone={categoryTone(s)} /> : null}
          {pending ? <TideTag label={s.invitationStatus === 'applied' ? '참가 신청' : '일정등록 요청'} tone="warn" /> : null}
        </View>
        <Text style={styles.tlTitle} numberOfLines={2}>{s.title}</Text>
        {placeOf(s) ? <Text style={styles.tlPlace} numberOfLines={1}>{placeOf(s)}</Text> : null}
        {people.length > 0 && (
          <View style={styles.peopleRow}>
            <PeopleStack people={people} />
            <Text style={styles.peopleText} numberOfLines={1}>{people.map((p) => p.name).join(', ')}</Text>
          </View>
        )}
      </View>
    </TideCard>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  today: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub, marginBottom: 6 },
  hero: { fontFamily: 'SUIT-Bold', fontSize: 30, lineHeight: 40, color: T.text, letterSpacing: -0.6, marginBottom: 18 },
  heroAccent: { color: T.main },
  heroLoading: { height: 120, alignItems: 'flex-start', justifyContent: 'center' },
  emptyNext: { gap: 14 },
  emptyNextText: { fontFamily: 'SUIT-Regular', fontSize: 14, lineHeight: 21, color: T.textSub },

  nextCard: { padding: 20 },
  nextKicker: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.main, marginBottom: 8 },
  nextTitle: { fontFamily: 'SUIT-Bold', fontSize: 22, color: T.text, letterSpacing: -0.3 },
  nextPlace: { fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textSub, marginTop: 4 },
  peopleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  peopleText: { flex: 1, fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub },
  stack: { flexDirection: 'row' },
  stackDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#0B1016' },
  stackText: { fontFamily: 'SUIT-Bold', fontSize: 11, color: 'white' },
  stackImage: { width: 22, height: 22, borderRadius: 11 },
  statsRow: { flexDirection: 'row', marginTop: 18, gap: 8 },
  stat: { flex: 1 },
  statValue: { fontFamily: 'SUIT-Regular', fontSize: 30, color: T.text, letterSpacing: -0.5 },
  statLabel: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textSub, marginTop: 2 },

  monthRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 32, marginBottom: 14 },
  monthYear: { fontFamily: 'SUIT-SemiBold', fontSize: 15, color: T.textSub },
  monthBig: { fontFamily: 'SUIT-Bold', fontSize: 28, color: T.text },
  monthArrows: { flexDirection: 'row', gap: 8 },
  arrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  chipScroll: { flexGrow: 0, marginHorizontal: -20, marginBottom: 16 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 20 },
  errorRow: { paddingVertical: 10 },
  errorText: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.warnText, textAlign: 'center' },

  timelineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 4 },
  sectionTitle: { fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text },
  smallPill: { height: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  smallPillText: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.text },
  dateLabel: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.textSub, marginTop: 16, marginBottom: 8 },
  emptyTimeline: { marginTop: 12, alignItems: 'center', paddingVertical: 28 },
  emptyTimelineText: { fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textMute },

  tlCard: { flexDirection: 'row', padding: 16, marginBottom: 10 },
  tlTimeCol: { width: 56 },
  tlTime: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  tlBar: { width: 3, borderRadius: 2, marginRight: 14, opacity: 0.9 },
  tlBody: { flex: 1 },
  tlTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  tlTitle: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text },
  tlPlace: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub, marginTop: 3 },

  summaryRow: { flexDirection: 'row', gap: 10, marginTop: 20 },
  docsCard: { marginTop: 10, padding: 16 },
  flex1: { flex: 1 },
  docsKicker: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.warnText },
  docsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  docsName: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text },
  docsSub: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textSub, marginTop: 2 },
  docsMore: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute, marginTop: 12 },
  summaryCard: { flex: 1, padding: 16 },
  summaryKicker: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.main },
  summaryBig: { fontFamily: 'SUIT-Bold', fontSize: 20, color: T.text, marginTop: 6 },
  summarySub: { fontFamily: 'SUIT-Regular', fontSize: 12, lineHeight: 17, color: T.textSub, marginTop: 6 },
});
