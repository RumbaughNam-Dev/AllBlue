import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Linking, Platform,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppRouter, useScreenParams, useIsPaneRoot, useIsInPane, usePaneBackground } from '@/features/split/SplitPane';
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
import { Ionicons } from '@expo/vector-icons';

const T = Colors.tide;

export default function ScheduleDailyScreen() {
  const paneBg = usePaneBackground();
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
    <View style={[styles.container, paneBg, {
      paddingTop: insets.top,
      // iPhone Duo: the add button's bottom (12pt into bottomArea) lines up with the side tab bar.
      paddingBottom: hasSideTabStrip(insets.right, Platform.OS) ? Math.max(0, getSideStripBottomGap(insets.bottom) - 12) : insets.bottom,
    }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        {/* First screen in the unfolded right pane: nothing to go back to */}
        {isPaneRoot ? <View style={styles.backButton} /> : (
          <StripBackSlot size={40}>
            <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
              <GlassCircle size={40}>
                <Ionicons name="chevron-back" size={20} color={T.text} />
              </GlassCircle>
            </Pressable>
          </StripBackSlot>
        )}
        <Text style={styles.headerTitle}>{month}월 {day}일</Text>
        <View style={{ width: 40 }} />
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
                      {entry.myStatus === 'APPLIED' && <Text style={styles.pendingText}>참가 신청을 보냈어요</Text>}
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
                      {item.invitationStatus === 'pending' && <Text style={styles.pendingText}>일정 등록요청이 왔어요!</Text>}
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
    backgroundColor: T.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: 20,
  },
  backButton: {
    width: 40,
    height: 40,
  },
  headerTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 18,
    color: T.text,
  },
  emptyArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 22,
    borderStyle: 'dashed',
  },
  emptyMessage: {
    fontFamily: 'SUIT-Regular',
    fontSize: 15,
    color: T.textMute,
    textAlign: 'center',
  },
  loadingArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  leadingLine: {
    flexDirection: 'row',
  },
  lineLeading: {
    width: 2,
    height: CARD_HEIGHT / 2,
    backgroundColor: T.divider,
  },
  lineBottom: {
    width: 2,
    flex: 1,
    backgroundColor: T.divider,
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
    fontFamily: 'SUIT-Bold',
    fontSize: 15,
    color: T.text,
    flexShrink: 0,
    marginTop: 12,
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
    marginTop: 16,
    backgroundColor: T.main,
  },
  timelineContent: {
    flex: 1,
    paddingLeft: 10,
    paddingTop: 0,
  },
  scheduleCard: {
    marginBottom: 12,
    minHeight: CARD_HEIGHT,
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.cardBorder,
    borderRadius: 18,
    padding: 16,
  },
  adCard: {
    minHeight: 0,
  },
  pendingText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 13,
    color: T.warnText,
    marginBottom: 6,
  },
  scheduleTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: T.text,
    marginBottom: 8,
  },
  scheduleSource: {
    fontFamily: 'SUIT-Regular',
    fontSize: 12,
    color: T.textMute,
  },
  scheduleDetail: {
    fontFamily: 'SUIT-Regular',
    fontSize: 13,
    color: T.textSub,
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
    color: T.textMute,
    lineHeight: 22,
  },
  bottomArea: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  addButton: {
    height: 54,
    borderRadius: 27,
    backgroundColor: T.main,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonPressed: {
    backgroundColor: T.mainPressed,
  },
  addButtonText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: T.onMain,
  },
});
