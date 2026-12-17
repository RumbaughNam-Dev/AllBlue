import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useAppRouter, usePaneDefault, SplitScene } from '@/features/split/SplitPane';
import Colors from '@/constants/Colors';
import Calendar from '@/components/Calendar';
import { useCalendarSchedules } from '@/hooks/useCalendarSchedules';

// '일정' 탭 (2026-12-17): 예전 캘린더 화면 — 월간 달력 + 필터, 날짜를 누르면 그날 일정.
// 시안 첫 화면(다음 일정 + 달력 + 타임라인)은 홈(features/home/HomeScreen)으로 옮김
export default function ScheduleTab() {
  const router = useAppRouter();
  const { events, calendarEvents, filter, filterOptions, error, retry, handleMonthChange, handleFilterChange } = useCalendarSchedules();
  const sourceLabel = filter.startsWith('group_')
    ? `${filterOptions.find((option) => option.key === filter)?.label ?? '그룹'} 그룹 일정`
    : filterOptions.find((option) => option.key === filter)?.label ?? '내 일정';
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  // Unfolded with no date picked yet, the right pane shows today's timeline.
  usePaneDefault('b', { pathname: '/schedule-daily', params: { date: today, filter, sourceLabel } });
  return (
    <SplitScene tab="b">
    <View style={styles.container}>
      {error && (
        <Pressable onPress={retry} style={{ padding: 12 }}>
          <Text style={styles.errorText}>일정을 불러오지 못했습니다. 눌러서 다시 시도해주세요.</Text>
        </Pressable>
      )}
      <Calendar
        events={events}
        calendarEvents={calendarEvents}
        onDatePress={(date) => router.push({ pathname: '/schedule-daily', params: { date, filter, sourceLabel } })}
        onMonthChange={handleMonthChange}
        scheduleFilter={filter}
        onFilterChange={handleFilterChange}
        filterOptions={filterOptions}
      />
    </View>
    </SplitScene>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' }, // 탭 뒤 물빛(TideBackground)이 보이게
  errorText: { fontFamily: 'SUIT-Regular', fontSize: 13, color: Colors.tide.warnText, textAlign: 'center' },
});
