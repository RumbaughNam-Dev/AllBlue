import React from 'react';
import { Pressable, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  // 선택된 칩 색: main(기본) · electric
  tone?: 'main' | 'electric';
  size?: 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
  count?: number;
};

// 필터 · 선택 칩. 선택된 칩만 메인 색으로 상태를 표시하고 나머지는 무채색 글래스.
export default function TideChip({ label, selected = false, onPress, tone = 'main', size = 'md', style, count }: Props) {
  const on = tone === 'electric' ? { bg: T.electric, text: T.onElectric } : { bg: T.main, text: T.onMain };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        size === 'sm' && styles.chipSm,
        selected ? { backgroundColor: on.bg, borderColor: on.bg } : { backgroundColor: pressed ? T.glassPressed : T.glass, borderColor: T.glassBorder },
        style,
      ]}
    >
      <Text style={[styles.text, size === 'sm' && styles.textSm, { color: selected ? on.text : T.text }]} numberOfLines={1}>
        {label}{count != null ? ` ${count}` : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { height: 38, paddingHorizontal: 16, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipSm: { height: 30, paddingHorizontal: 12, borderRadius: 15 },
  text: { fontFamily: 'SUIT-Bold', fontSize: 14 },
  textSm: { fontSize: 12 },
});
