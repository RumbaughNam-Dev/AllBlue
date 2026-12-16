import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  label: string;
  // electric: 강조(자격증 과정 · AIDA 등) · main: 긍정(PB · 완료) · warn: 주의 · neutral: 기본
  tone?: 'neutral' | 'electric' | 'main' | 'warn';
  style?: StyleProp<ViewStyle>;
};

// 작은 꼬리표 (일정 분류, 상태 등)
export default function TideTag({ label, tone = 'neutral', style }: Props) {
  const c = tone === 'electric' ? { bg: T.electricSoft, text: T.electricText }
    : tone === 'main' ? { bg: T.mainSoft, text: T.main }
    : tone === 'warn' ? { bg: T.warnSoft, text: T.warnText }
    : { bg: 'rgba(255,255,255,0.1)', text: 'rgba(255,255,255,0.8)' };
  return (
    <View style={[styles.tag, { backgroundColor: c.bg }, style]}>
      <Text style={[styles.text, { color: c.text }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'flex-start', paddingHorizontal: 9, height: 22, borderRadius: 11, justifyContent: 'center' },
  text: { fontFamily: 'SUIT-Bold', fontSize: 11 },
});
