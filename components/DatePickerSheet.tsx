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

  useEffect(() => {
    if (visible) {
      const d = selectedDate ? new Date(selectedDate + 'T00:00:00') : new Date();
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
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

  const goToPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear(viewYear - 1);
      setViewMonth(11);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const goToNextMonth = () => {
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
            <Pressable onPress={goToPrevMonth} style={[styles.navButton, glassClear]}>
              <GlassBackground radius={20} interactive />
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </Pressable>
            <Text style={styles.monthTitle}>{viewYear}년 {viewMonth + 1}월</Text>
            <Pressable onPress={goToNextMonth} style={[styles.navButton, glassClear]}>
              <GlassBackground radius={20} interactive />
              <Ionicons name="chevron-forward" size={20} color={T.text} />
            </Pressable>
          </View>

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
