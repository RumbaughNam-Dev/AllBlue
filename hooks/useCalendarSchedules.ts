import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';
import { api, CalendarEvent, Schedule } from '@/services/api';
import { useLatestRequest } from './useLatestRequest';
import { getScheduleMarkerColor } from '@/utils/scheduleMarker';

type EventItem = { date: string; title: string; color: string; requested?: boolean };
type FriendGroup = { id: number; name: string; memberCount: number };
export const BUDDY_MARKER_COLOR = '#00B4D8';
const toEvents = (schedules: Schedule[]): EventItem[] => schedules.map((s) => ({
  date: s.scheduleDate,
  title: s.invitationStatus === 'pending' ? `일정등록 요청 · ${s.title}` : s.invitationStatus === 'applied' ? `참가 신청 · ${s.title}` : s.title,
  requested: s.invitationStatus === 'pending' || s.invitationStatus === 'applied',
  color: getScheduleMarkerColor(s),
}));

export function useCalendarSchedules() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filter, setFilter] = useState('mine');
  const [groups, setGroups] = useState<FriendGroup[]>([]);
  const [error, setError] = useState(false);
  const currentMonth = useRef({ year: new Date().getFullYear(), month: new Date().getMonth() });
  const cache = useRef(new Map<string, EventItem[]>());
  const pending = useRef(new Map<string, Promise<EventItem[]>>());
  const epoch = useRef(0);
  const request = useLatestRequest();
  // 날짜 광고는 필터와 무관하게 월 단위로 받는다. 실패해도 일정 표시에는 영향을 주지 않는다.
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const adCache = useRef(new Map<string, CalendarEvent[]>());
  const filterOptions = useMemo(() => [
    { key: 'mine', label: '내 일정' },
    { key: 'training', label: '트레이닝' },
    { key: 'buddy', label: '버디 찾기' },
    // 잠시 숨김 (다시 쓰려면 주석만 풀면 됨)
    // { key: 'instructor', label: '강사 일정' },
    // { key: 'closeFriend', label: '친한친구 일정' },
    ...groups.map((g) => ({ key: `group_${g.id}`, label: g.name })),
  ], [groups]);

  const fetchMonth = useCallback((year: number, month: number) => {
    const key = `${year}-${month}_${filter}`;
    const existing = pending.current.get(key);
    if (existing) return existing;
    const version = epoch.current;
    // 버디 찾기는 다이빙 일정이 아닌 모집 글을 그 날짜 칸에 보여 줌 (내가 신청한 글은 '참가 신청 ·'으로)
    const load: Promise<EventItem[]> = filter === 'buddy'
      ? api.getBuddyMonthly(year, month + 1).then((res) => (res.posts ?? []).map((p) => ({
          date: p.diveDate, title: p.myStatus === 'APPLIED' ? `참가 신청 · ${p.title}` : p.title,
          requested: p.myStatus === 'APPLIED', color: BUDDY_MARKER_COLOR,
        })))
      : api.getMonthlySchedules(year, month + 1, filter).then((res) => toEvents(res.schedules ?? []));
    const task = load
      .then((items) => {
        if (epoch.current === version) cache.current.set(key, items);
        return items;
      })
      .finally(() => {
        if (pending.current.get(key) === task) pending.current.delete(key);
      });
    pending.current.set(key, task);
    return task;
  }, [filter]);

  const handleMonthChange = useCallback((year: number, month: number) => {
    currentMonth.current = { year, month };
    const adKey = `${year}-${month}`;
    setCalendarEvents(adCache.current.get(adKey) ?? []);
    api.getCalendarEvents(year, month + 1)
      .then((res) => {
        const items = res.events ?? [];
        adCache.current.set(adKey, items);
        if (currentMonth.current.year === year && currentMonth.current.month === month) setCalendarEvents(items);
      })
      .catch(() => {});
    const isCurrent = request.start();
    setEvents(cache.current.get(`${year}-${month}_${filter}`) ?? []);
    setError(false);
    fetchMonth(year, month)
      .then((items) => { if (isCurrent()) setEvents(items); })
      .catch(() => { if (isCurrent()) setError(true); });
    for (const offset of [-1, 1]) {
      const date = new Date(year, month + offset, 1);
      const y = date.getFullYear();
      const m = date.getMonth();
      if (!cache.current.has(`${y}-${m}_${filter}`)) void fetchMonth(y, m).catch(() => {});
    }
  }, [fetchMonth, filter, request]);

  const handleFilterChange = (value: string) => {
    if (value === filter) return;
    request.invalidate();
    setEvents([]);
    setFilter(value);
  };
  const retry = () => handleMonthChange(currentMonth.current.year, currentMonth.current.month);

  useFocusEffect(useCallback(() => {
    let active = true;
    epoch.current++;
    pending.current.clear();
    api.getFriendGroups().then((res) => {
      if (active) setGroups(res.groups ?? []);
    }).catch(() => {});
    handleMonthChange(currentMonth.current.year, currentMonth.current.month);
    let appState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const resumed = appState !== 'active' && nextState === 'active';
      appState = nextState;
      if (!resumed) return;
      epoch.current++;
      pending.current.clear();
      cache.current.clear();
      handleMonthChange(currentMonth.current.year, currentMonth.current.month);
    });
    return () => {
      active = false;
      subscription.remove();
      request.invalidate();
      epoch.current++;
      pending.current.clear();
    };
  }, [handleMonthChange, request]));

  return { events, calendarEvents, filter, filterOptions, error, retry, handleMonthChange, handleFilterChange };
}
