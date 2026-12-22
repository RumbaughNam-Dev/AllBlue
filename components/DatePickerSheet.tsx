import PopupBackdrop from '@/components/PopupBackdrop';
import React, { useState, useRef, useEffect } from 'react';
import {
  Modal,  View, Text, StyleSheet, Pressable, Animated, Easing, useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import GlassBackground, { glassClear, PANEL_TINT } from '@/components/GlassBackground';

const T = Colors.tide;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type Props = {
  visible: boolean;
  onClose: () => void;
  selectedDate: string; // YYYY-MM-DD
  onSelect: (date: string) => void;
  // Earliest selectable day (YYYY-MM-DD); earlier days are dimmed and can't be picked.
  minDate?: string;
};

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function DatePickerSheet({ visible, onClose, selectedDate, onSelect, minDate }: Props) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(screenHeight)).current;
  const [mounted, setMounted] = useState(false);

  const sel = selectedDate ? new Date(selectedDate + 'T00:00:00') : new Date();
  const [viewYear, setViewYear] = useState(sel.getFullYear());
  const [viewMonth, setViewMonth] = useState(sel.getMonth());
  // 'day' = 달력, 'year' = 연도 고르기(12년씩), 'month' = 월 고르기
  const [mode, setMode] = useState<'day' | 'year' | 'month'>('day');
  const [yearStart, setYearStart] = useState(sel.getFullYear() - 4);

  useEffect(() => {
    if (visible) {
      const d = selectedDate ? new Date(selectedDate + 'T00:00:00') : new Date();
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      setMode('day');
      setYearStart(d.getFullYear() - 4);
      setMounted(true);
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: screenHeight, duration: 250, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ]).start(() => setMounted(false));
    }
  }, [visible]);

  const goToPrev = () => {
    if (mode === 'year') return setYearStart(yearStart - 12);
    if (mode === 'month') return setViewYear(viewYear - 1);
    if (viewMonth === 0) {
      setViewYear(viewYear - 1);
      setViewMonth(11);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const goToNext = () => {
    if (mode === 'year') return setYearStart(yearStart + 12);
    if (mode === 'month') return setViewYear(viewYear + 1);
    if (viewMonth === 11) {
      setViewYear(viewYear + 1);
      setViewMonth(0);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleDayPress = (day: number) => {
    const date = formatDate(viewYear, viewMonth, day);
    onSelect(date);
    onClose();
  };

  const openYearPicker = () => {
    if (mode === 'year') return setMode('day');
    setYearStart(viewYear - 4);
    setMode('year');
  };
  const openMonthPicker = () => setMode(mode === 'month' ? 'day' : 'month');

  // minDate 보다 완전히 앞선 연도·월은 고를 수 없게
  const minYear = minDate ? Number(minDate.slice(0, 4)) : null;
  const minMonth = minDate ? Number(minDate.slice(5, 7)) - 1 : null;
  const yearDisabled = (y: number) => minYear !== null && y < minYear;
  const monthDisabled = (y: number, m: number) =>
    minYear !== null && minMonth !== null && (y < minYear || (y === minYear && m < minMonth));

  if (!mounted) return null;

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfWeek(viewYear, viewMonth);
  const today = new Date();
  const todayStr = formatDate(today.getFullYear(), today.getMonth(), today.getDate());

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  // 마지막 주 패딩
  const lastWeek = weeks[weeks.length - 1];
  while (lastWeek.length < 7) lastWeek.push(null);

  return (
    <Modal transparent visible={mounted} animationType="none" statusBarTranslucent onRequestClose={onClose}>
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? 'auto' : 'none'}>
      <PopupBackdrop />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdropAnim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        </Pressable>
      </Animated.View>

      <Animated.View style={[styles.sheet, glassClear, { transform: [{ translateY: slideAnim }], paddingBottom: insets.bottom + 16, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <View style={[styles.calendarWrap, glassClear]}>
          <GlassBackground radius={28} tintColor={PANEL_TINT} />
          {/* 헤더 */}
          <View style={styles.header}>
            <Pressable onPress={goToPrev} style={[styles.navButton, glassClear]}>
              <GlassBackground radius={20} interactive />
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </Pressable>
            {mode === 'year' ? (
              <Pressable onPress={openYearPicker} hitSlop={8} style={styles.titleRow}>
                <Text style={styles.monthTitle}>{yearStart}년 – {yearStart + 11}년</Text>
                <Ionicons name="chevron-up" size={16} color={T.textMute} />
              </Pressable>
            ) : (
              <View style={styles.titleRow}>
                <Pressable onPress={openYearPicker} hitSlop={8} style={styles.titlePart}>
                  <Text style={styles.monthTitle}>{viewYear}년</Text>
                  <Ionicons name="chevron-down" size={14} color={T.textMute} />
                </Pressable>
                {mode === 'day' && (
                  <Pressable onPress={openMonthPicker} hitSlop={8} style={styles.titlePart}>
                    <Text style={styles.monthTitle}>{viewMonth + 1}월</Text>
                    <Ionicons name="chevron-down" size={14} color={T.textMute} />
                  </Pressable>
                )}
              </View>
            )}
            <Pressable onPress={goToNext} style={[styles.navButton, glassClear]}>
              <GlassBackground radius={20} interactive />
              <Ionicons name="chevron-forward" size={20} color={T.text} />
            </Pressable>
          </View>

          {mode === 'year' && (
            <View style={styles.pickGrid}>
              {Array.from({ length: 12 }, (_, i) => yearStart + i).map((y) => {
                const on = y === viewYear;
                const off = yearDisabled(y);
                return (
                  <Pressable key={y} disabled={off} style={[styles.pickCell, off && styles.dayDisabled]}
                    onPress={() => { setViewYear(y); setMode('month'); }}>
                    <View style={[styles.pickInner, on && styles.daySelected]}>
                      <Text style={[styles.pickText, on && styles.daySelectedText]}>{y}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {mode === 'month' && (
            <View style={styles.pickGrid}>
              {Array.from({ length: 12 }, (_, m) => m).map((m) => {
                const on = m === viewMonth;
                const off = monthDisabled(viewYear, m);
                return (
                  <Pressable key={m} disabled={off} style={[styles.pickCell, off && styles.dayDisabled]}
                    onPress={() => { setViewMonth(m); setMode('day'); }}>
                    <View style={[styles.pickInner, on && styles.daySelected]}>
                      <Text style={[styles.pickText, on && styles.daySelectedText]}>{m + 1}월</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {mode === 'day' && <>
          {/* 요일 */}
          <View style={styles.weekRow}>
            {WEEKDAYS.map((w, i) => (
              <View key={i} style={styles.weekCell}>
                <Text style={[styles.weekText, i === 0 && styles.sundayText, i === 6 && styles.saturdayText]}>{w}</Text>
              </View>
            ))}
          </View>

          {/* 날짜 */}
          {weeks.map((week, wi) => (
            <View key={wi} style={styles.weekRow}>
              {week.map((day, di) => {
                if (day === null) return <View key={di} style={styles.dayCell} />;
                const dateStr = formatDate(viewYear, viewMonth, day);
                const isSelected = dateStr === selectedDate;
                const isToday = dateStr === todayStr;
                const isSunday = di === 0;
                const isSaturday = di === 6;
                const isDisabled = !!minDate && dateStr < minDate;

                return (
                  <Pressable key={di} style={[styles.dayCell, isDisabled && styles.dayDisabled]} disabled={isDisabled} onPress={() => handleDayPress(day)}>
                    <View style={[styles.dayInner, isSelected && styles.daySelected, isToday && !isSelected && styles.dayToday]}>
                      <Text style={[
                        styles.dayText,
                        isSunday && styles.sundayText,
                        isSaturday && styles.saturdayText,
                        isSelected && styles.daySelectedText,
                      ]}>
                        {day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          </>}
        </View>
      </Animated.View>
    </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dayDisabled: { opacity: 0.25 },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
  },
  calendarWrap: {
    marginHorizontal: 16,
    borderRadius: 28,
    overflow: 'hidden',
    padding: 20,
    backgroundColor: T.sheet,
    borderWidth: 1,
    borderColor: T.cardBorder,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 16,
  },
  navButton: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titlePart: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 10 },
  pickGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 4 },
  pickCell: { width: '33.333%', alignItems: 'center', paddingVertical: 8 },
  pickInner: { minWidth: 76, height: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  pickText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text },
  monthTitle: {
    fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekCell: {
    flex: 1, alignItems: 'center', paddingVertical: 6,
  },
  weekText: {
    fontFamily: 'SUIT-SemiBold', fontSize: 12, color: T.textMute,
  },
  sundayText: {
    color: T.sunday,
  },
  saturdayText: {
    color: T.saturday,
  },
  dayCell: {
    flex: 1, alignItems: 'center', paddingVertical: 4,
  },
  dayInner: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: T.main,
  },
  dayToday: {
    borderWidth: 1.5, borderColor: T.main,
  },
  dayText: {
    fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text,
  },
  daySelectedText: {
    color: T.onMain, fontFamily: 'SUIT-Bold',
  },
});
