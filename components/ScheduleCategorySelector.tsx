import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  categories: readonly { code: string; label: string }[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
};

// TIDE: 선택 칩. 선택된 것만 메인 색, 나머지는 무채색 글래스 캡슐.
export default function ScheduleCategorySelector({ categories, value, onChange, disabled = false }: Props) {
  return (
    <View style={styles.list}>
      {categories.map(category => {
        const selected = value === category.code;
        return (
          <Pressable key={category.code} onPress={() => onChange(category.code)} disabled={disabled}
            accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
            style={({ pressed }) => [styles.option, pressed && !selected && styles.pressed, selected && styles.selected, disabled && styles.disabled]}>
            <Text style={[styles.label, selected && styles.labelSelected]}>{category.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 40, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: T.glassBorder, backgroundColor: T.glass, justifyContent: 'center' },
  pressed: { backgroundColor: T.glassPressed },
  selected: { backgroundColor: T.main, borderColor: T.main },
  disabled: { opacity: 0.5 },
  label: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text, flexShrink: 1 },
  labelSelected: { color: T.onMain },
});
