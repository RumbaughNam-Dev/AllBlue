import React, { useRef } from 'react';
import { View, Text, Pressable, StyleSheet, PanResponder } from 'react-native';
import Colors from '@/constants/Colors';
import type { CalendarEvent } from '@/services/api';

const T = Colors.tide;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');

type DayEvent = { date: string; title: string; color: string; requested?: boolean };

type Props = {
  year: number;
  month: number; // 0-11
  events: DayEvent[];
  calendarEvents?: CalendarEvent[];
  // 채운 원으로 표시할 날짜 (타임라인 시작 날짜). 없으면 오늘을 테두리로만
  selected: string | null;
  today: string;
  onDatePress: (date: string) => void;
  onSwipe?: (direction: 'prev' | 'next') => void;
};

// TIDE 일정 탭의 작은 월간 캘린더: 글래스 카드 안에 날짜 숫자 + 일정이 있는 날 아래 점.
// 날짜 광고(calendarEvents)는 그 기간 날짜 아래에 얇은 띠로.
export default function MiniCalendar({ year, month, events, calendarEvents = [], selected, today, onDatePress, onSwipe }: Props) {
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const keyOf = (d: number) => `${year}-${pad(month + 1)}-${pad(d)}`;

  const byDate = new Map<string, DayEvent[]>();
  for (const e of events) {
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date)!.push(e);
  }

  const swipeRef = useRef(onSwipe);
  swipeRef.current = onSwipe;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 15 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => {
      if (g.dx > 50) swipeRef.current?.('prev');
      else if (g.dx < -50) swipeRef.current?.('next');
    },
  })).current;

  return (
    <View style={styles.card} {...pan.panHandlers}>
      <View style={styles.row}>
        {WEEKDAYS.map((w, i) => (
          <Text key={w} style={[styles.weekday, i === 0 && { color: T.sunday }, i === 6 && { color: T.saturday }]}>{w}</Text>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.row}>
          {week.map((d, di) => {
            if (d === null) return <View key={di} style={styles.cell} />;
            const key = keyOf(d);
            const dayEvents = byDate.get(key) ?? [];
            const isSelected = selected === key;
            const isToday = today === key;
            const ad = calendarEvents.find((e) => e.startDate <= key && key <= e.endDate);
            const requested = dayEvents.some((e) => e.requested);
            const label = `${month + 1}월 ${d}일${dayEvents.length ? `, 일정 ${dayEvents.length}건` : ''}${ad ? `, ${ad.title}` : ''}`;
            return (
              <Pressable key={di} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: isSelected }}
                onPress={() => onDatePress(key)} style={styles.cell}>
                <View style={[styles.num, isSelected && styles.numSelected, !isSelected && isToday && styles.numToday]}>
                  <Text style={[
                    styles.numText,
                    di === 0 && { color: T.sunday },
                    di === 6 && { color: T.saturday },
                    isSelected && { color: T.onMain },
                  ]}>{d}</Text>
                </View>
                <View style={styles.marks}>
                  {dayEvents.length > 0 && <View style={[styles.dot, requested && { backgroundColor: T.warn }]} />}
                  {dayEvents.length > 1 && <View style={[styles.dot, { opacity: 0.55 }]} />}
                </View>
                {ad ? <View style={[styles.adBar, { backgroundColor: ad.borderColor }]} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: T.card, borderColor: T.cardBorder, borderWidth: 1, borderRadius: 24,
    paddingHorizontal: 8, paddingTop: 14, paddingBottom: 8,
  },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: 'SUIT-SemiBold', fontSize: 12, color: T.textMute, marginBottom: 8 },
  cell: { flex: 1, height: 46, alignItems: 'center' },
  num: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  numSelected: { backgroundColor: T.main },
  numToday: { borderWidth: 1.5, borderColor: T.main },
  numText: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text },
  marks: { flexDirection: 'row', gap: 3, height: 6, marginTop: 1 },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: T.main },
  adBar: { position: 'absolute', bottom: 1, left: 2, right: 2, height: 2, borderRadius: 1, opacity: 0.8 },
});
