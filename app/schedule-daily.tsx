import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Linking, Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppRouter, useScreenParams, useIsPaneRoot, useIsInPane } from '@/features/split/SplitPane';
import { DUO_SYSTEM_TABS } from '@/utils/foldable';
import { getSideStripBottomGap, hasSideTabStrip } from '@/utils/tabBarLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { useLatestRequest } from '@/hooks/useLatestRequest';
import { api, CalendarEvent, Schedule, type BuddyPostSummary } from '@/services/api';
import Spinner from '@/components/Spinner';
import LevelBadge from '@/components/LevelBadge';
import FloatingActionButton from '@/components/FloatingActionButton';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';

export default function ScheduleDailyScreen() {
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const isPaneRoot = useIsPaneRoot();
  // On iPhone Duo's right pane the tab bar accessory offers this button instead.
  const inPane = useIsInPane();
  const showAddButton = !(DUO_SYSTEM_TABS && inPane);
  const { date, filter = 'mine', sourceLabel } = useScreenParams<{ date: string; filter?: string; sourceLabel?: string }>();
  const source = sourceLabel ?? (filter === 'training' ? '트레이닝' : filter === 'buddy' ? '버디 찾기' : filter === 'instructor' ? '강사 일정' : filter === 'closeFriend' ? '친한친구 일정' : filter.startsWith('group_') ? '그룹 일정' : '내 일정');
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  // 캘린더 '버디 찾기': 이 날짜의 모집 글 (다이빙 일정 대신)
  const isBuddy = filter === 'buddy';
  const [buddyPosts, setBuddyPosts] = useState<BuddyPostSummary[]>([]);
  const [adEvents, setAdEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const request = useLatestRequest();

  const dateObj = date ? new Date(date + 'T00:00:00') : new Date();
  const month = dateObj.getMonth() + 1;
  const day = dateObj.getDate();

  useFocusEffect(
    useCallback(() => {
      if (!date) return;
      const isCurrent = request.start();
      setLoading(true);
      setSchedules([]);
      setBuddyPosts([]);
      setAdEvents([]);
      setError(false);
      const [y, m] = date.split('-').map(Number);
      // 날짜 광고는 실패해도 일정 표시를 막지 않는다.
      api.getCalendarEvents(y, m)
        .then((res) => { if (isCurrent()) setAdEvents((res.events ?? []).filter((e) => e.startDate <= date && date <= e.endDate)); })
        .catch(() => {});
      (filter === 'buddy'
        ? api.getBuddyMonthly(y, m).then((res) => { if (isCurrent()) setBuddyPosts((res.posts ?? []).filter((p) => p.diveDate === date)); })
        : api.getDailySchedules(date, filter).then((res) => { if (isCurrent()) setSchedules(res.schedules ?? []); }))
        .catch(() => { if (isCurrent()) setError(true); })
        .finally(() => { if (isCurrent()) setLoading(false); });
      return () => request.invalidate();
    }, [date, filter, request])
  );

  const formatTime = (h: number, m: number) => {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  // 일정 있는 시간 슬롯만 생성
  const buildTimelineSlots = () => {
    const slotMap = new Map<string, (Schedule | BuddyPostSummary)[]>();

    [...schedules, ...buddyPosts].forEach((s) => {
      const key = formatTime(s.startHour, s.startMinute);
      if (!slotMap.has(key)) {
        slotMap.set(key, []);
      }
      slotMap.get(key)!.push(s);
    });

    return Array.from(slotMap.entries()).sort(([a], [b]) => a.localeCompare(b));
  };

  const timelineSlots = buildTimelineSlots();

  const formatShortDate = (d: string) => { const [, mm, dd] = d.split('-').map(Number); return `${mm}/${dd}`; };

  return (
    <View style={[styles.container, {
      paddingTop: insets.top,
      // iPhone Duo: the add button's bottom (12pt into bottomArea) lines up with the side tab bar.
      paddingBottom: hasSideTabStrip(insets.right, Platform.OS) ? Math.max(0, getSideStripBottomGap(insets.bottom) - 12) : insets.bottom,
    }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        {/* First screen in the unfolded right pane: nothing to go back to */}
        {isPaneRoot ? <View style={styles.backButton} /> : (
          <StripBackSlot size={36}>
            <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
              <GlassCircle fallbackStyle={styles.backCircle}>
                <Text style={styles.backArrow}>{'<'}</Text>
              </GlassCircle>
            </Pressable>
          </StripBackSlot>
        )}
        <Text style={styles.headerTitle}>{month}월 {day}일</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : error ? (
        <View style={styles.emptyArea}>
          <Text style={styles.emptyMessage}>일정을 불러오지 못했습니다. 잠시 후 다시 열어주세요.</Text>
        </View>
      ) : schedules.length === 0 && buddyPosts.length === 0 && adEvents.length === 0 ? (
        <View style={styles.emptyArea}>
          <Text style={styles.emptyMessage}>{isBuddy ? '이 날 버디를 찾는 모집이 없어요.' : '예정된 일정이 없습니다.'}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* 날짜 광고 이벤트: 타임라인 맨 위, 제목은 이벤트 색상 */}
          {adEvents.length > 0 && (
            <View>
              <View style={styles.leadingLine}>
                <View style={styles.timeLabelWrap} />
                <View style={styles.lineColumn}>
                  <View style={styles.lineLeading} />
                </View>
              </View>
              <View style={styles.timelineItem}>
                <View style={styles.timeLabelWrap}>
                  <Text style={styles.timeText}>종일</Text>
                </View>
                <View style={styles.lineColumn}>
                  <View style={styles.dotActive} />
                  <View style={styles.lineBottom} />
                </View>
                <View style={styles.timelineContent}>
                  {adEvents.map((ev) => (
                    <Pressable
                      key={`ad-${ev.id}`}
                      disabled={!ev.url}
                      style={({ pressed }) => [styles.scheduleCard, styles.adCard, pressed && { opacity: 0.7 }]}
                      onPress={() => { if (ev.url) Linking.openURL(ev.url).catch(() => {}); }}
                    >
                      <Text style={[styles.scheduleTitle, { color: ev.borderColor }]}>🎉 {ev.title}</Text>
                      <Text style={styles.scheduleDetail}>
                        • 기간 : {ev.startDate === ev.endDate ? formatShortDate(ev.startDate) : `${formatShortDate(ev.startDate)} ~ ${formatShortDate(ev.endDate)}`}
                      </Text>
                      {!!ev.url && <Text style={[styles.scheduleDetail, { color: ev.borderColor }]}>• 자세히 보기 {'>'}</Text>}
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          )}
          {timelineSlots.map(([time, items], slotIndex) => (
            <View key={time}>
              {/* 첫 슬롯 위쪽 작대기 */}
              {slotIndex === 0 && adEvents.length === 0 && (
                <View style={styles.leadingLine}>
                  <View style={styles.timeLabelWrap} />
                  <View style={styles.lineColumn}>
                    <View style={styles.lineLeading} />
                  </View>
                </View>
              )}

              {/* 시간 + dot+선 + 카드 */}
              <View style={styles.timelineItem}>
                <View style={styles.timeLabelWrap}>
                  <Text style={styles.timeText}>{time}</Text>
                </View>

                <View style={styles.lineColumn}>
                  <View style={styles.dotActive} />
                  <View style={styles.lineBottom} />
                </View>

                <View style={styles.timelineContent}>
                  {items.map((entry) => 'diveDate' in entry ? (
                    <Pressable
                      key={`buddy-${entry.id}`}
                      style={({ pressed }) => [styles.scheduleCard, pressed && { opacity: 0.7 }]}
                      onPress={() => router.push({ pathname: '/buddy-detail', params: { id: String(entry.id) } })}
                    >
                      {entry.myStatus === 'APPLIED' && <Text style={{ color: '#FFD166', fontWeight: '700', marginBottom: 6 }}>참가 신청을 보냈어요</Text>}
                      <Text style={styles.scheduleTitle}>
                        {entry.title}{' '}<Text style={styles.scheduleSource}>({source})</Text>
                      </Text>
                      <Text style={styles.scheduleDetail}>• 장소 : {entry.place || '-'}</Text>
                      <Text style={styles.scheduleDetail}>• 만든 사람 : {entry.isMine ? '나' : entry.authorNickname}</Text>
                      <Text style={styles.scheduleDetail}>• 모집 : {entry.acceptedCount} / {entry.maxMembers}명</Text>
                    </Pressable>
                  ) : ((item: Schedule) => (
                    <Pressable
                      key={item.id}
                      style={({ pressed }) => [styles.scheduleCard, pressed && { opacity: 0.7 }]}
                      onPress={() => router.push({ pathname: '/schedule-detail', params: { id: String(item.id), filter, sourceLabel: source } })}
                    >
                      {item.invitationStatus === 'pending' && <Text style={{ color: '#FFD166', fontWeight: '700', marginBottom: 6 }}>일정 등록요청이 왔어요!</Text>}
                      <Text style={styles.scheduleTitle}>
                        {item.title}{' '}<Text style={styles.scheduleSource}>({source})</Text>
                      </Text>
                      <Text style={styles.scheduleDetail}>• 장소 : {item.poolName || item.customLocation || '-'}</Text>
                      <Text style={styles.scheduleDetail}>• 일정 분류 : {item.categoryName}</Text>
                      <Text style={styles.scheduleDetail}>• {item.categoryCode === 'TRAINING' || item.categoryCode === 'FUN_DIVE' ? '참석자' : '교육생'} : {item.participantCount}명</Text>
                      {(item.participants ?? []).length > 0 ? (
                        <View style={styles.participantList}>
                          {item.participants!.map((p, i) => (
                            <View key={i} style={styles.participantItem}>
                              <Text style={styles.scheduleParticipants}>
                                {'  - '}{p.nickname}{p.name ? ` (${p.name})` : ''}{' '}
                              </Text>
                              <LevelBadge level={p.badgeLevel ?? p.level} size={18} />
                            </View>
                          ))}
                        </View>
                      ) : item.participantNames.length > 0 ? (
                        <Text style={styles.scheduleParticipants}>  - {item.participantNames.join(', ')}</Text>
                      ) : null}
                    </Pressable>
                  ))(entry))}
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Add Button */}
      {showAddButton && (
        <View style={styles.bottomArea}>
          <FloatingActionButton
            label={isBuddy ? '버디 찾기 만들기' : '일정 만들기'}
            onPress={() => router.push({ pathname: isBuddy ? '/buddy-edit' : '/schedule-add', params: { date: date ?? '' } })}
            fallbackStyle={styles.addButton}
            fallbackPressedStyle={styles.addButtonPressed}
            fallbackTextStyle={styles.addButtonText}
          />
        </View>
      )}
    </View>
  );
}

const CARD_HEIGHT = 110;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.brand.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: 20,
  },
  backButton: {
    width: 36,
    height: 36,
  },
  backCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: Colors.brand.white,
    marginRight: 1,
  },
  headerTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 22,
    color: Colors.brand.white,
  },
  emptyArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 24,
    marginVertical: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    borderStyle: 'dashed',
  },
  emptyMessage: {
    fontFamily: 'SUIT-Regular',
    fontSize: 15,
    color: 'rgba(255,255,255,0.35)',
  },
  loadingArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 20,
  },
  leadingLine: {
    flexDirection: 'row',
  },
  lineLeading: {
    width: 2,
    height: CARD_HEIGHT / 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  lineBottom: {
    width: 2,
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timeLabelWrap: {
    minWidth: 50,
    alignItems: 'flex-end',
    paddingRight: 10,
  },
  timeText: {
    fontFamily: 'SUIT-SemiBold',
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    flexShrink: 0,
    marginTop: -3,
  },
  lineColumn: {
    alignSelf: 'stretch',
    width: 20,
    alignItems: 'center',
  },
  dotActive: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: Colors.brand.white,
    backgroundColor: Colors.brand.primary,
  },
  timelineContent: {
    flex: 1,
    paddingLeft: 12,
    paddingTop: 0,
  },
  scheduleCard: {
    marginBottom: 16,
    minHeight: CARD_HEIGHT,
    marginTop: -3,
  },
  adCard: {
    minHeight: 0,
  },
  scheduleTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: Colors.brand.white,
    marginBottom: 8,
  },
  scheduleSource: {
    fontFamily: 'SUIT-Regular',
    fontSize: 12,
    color: '#9CA3AF',
  },
  scheduleDetail: {
    fontFamily: 'SUIT-Regular',
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    lineHeight: 22,
  },
  participantList: {
    marginTop: 2,
  },
  participantItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scheduleParticipants: {
    fontFamily: 'SUIT-Regular',
    fontSize: 13,
    color: 'rgba(255,255,255,0.5)',
    lineHeight: 22,
  },
  bottomArea: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  addButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonPressed: {
    opacity: 0.85,
  },
  addButtonText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: Colors.brand.white,
  },
});
