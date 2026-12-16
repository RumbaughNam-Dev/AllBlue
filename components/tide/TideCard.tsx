import React from 'react';
import { View, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  // warn: 주의 카드 (미제출 · 만료 임박) · electric: 보조 강조 카드 · dashed: 빈 자리
  tone?: 'default' | 'warn' | 'electric' | 'dashed';
  accessibilityLabel?: string;
};

// 글래스 카드: 블랙 바탕 위 반투명 면 + 가는 테두리 + 큰 모서리.
export default function TideCard({ children, onPress, style, tone = 'default', accessibilityLabel }: Props) {
  const toneStyle = tone === 'warn' ? styles.warn : tone === 'electric' ? styles.electric : tone === 'dashed' ? styles.dashed : null;
  if (!onPress) return <View style={[styles.card, toneStyle, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.card, toneStyle, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

export const tideCardStyle = {
  backgroundColor: T.card,
  borderColor: T.cardBorder,
  borderWidth: 1,
  borderRadius: 22,
} as const;

const styles = StyleSheet.create({
  card: { ...tideCardStyle, padding: 18 },
  pressed: { backgroundColor: T.cardStrong },
  warn: { borderColor: T.warnBorder, backgroundColor: 'rgba(255,60,109,0.06)' },
  electric: { borderColor: 'rgba(94,63,241,0.5)', backgroundColor: 'rgba(94,63,241,0.18)' },
  dashed: { borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.2)', backgroundColor: 'transparent' },
});
