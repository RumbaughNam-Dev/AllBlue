import React from 'react';
import { Pressable, Text, View, StyleSheet, StyleProp, ViewStyle, TextStyle, ActivityIndicator } from 'react-native';
import Colors from '@/constants/Colors';

const T = Colors.tide;

export type TideButtonVariant = 'main' | 'electric' | 'glass' | 'warn' | 'ghost';
export type TideButtonSize = 'lg' | 'md' | 'sm';

type Props = {
  label: string;
  onPress?: () => void;
  // main: 화면의 핵심 행동 하나 · electric: 보조 행동 · glass: 일반 · 취소 · warn: 삭제 · 주의 · ghost: 글자만
  variant?: TideButtonVariant;
  size?: TideButtonSize;
  disabled?: boolean;
  busy?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
};

const HEIGHT: Record<TideButtonSize, number> = { lg: 54, md: 44, sm: 34 };
const FONT: Record<TideButtonSize, number> = { lg: 16, md: 15, sm: 13 };

export function tideButtonColors(variant: TideButtonVariant) {
  switch (variant) {
    case 'main': return { bg: T.main, pressed: T.mainPressed, text: T.onMain, border: 'transparent' };
    case 'electric': return { bg: T.electric, pressed: T.electricPressed, text: T.onElectric, border: 'transparent' };
    case 'warn': return { bg: T.warnSoft, pressed: 'rgba(255,60,109,0.2)', text: T.warnText, border: T.warnBorder };
    case 'ghost': return { bg: 'transparent', pressed: T.glass, text: T.textSub, border: 'transparent' };
    default: return { bg: T.glass, pressed: T.glassPressed, text: T.text, border: T.glassBorder };
  }
}

// 캡슐 버튼. 버튼의 위계는 색으로만 나눔.
export default function TideButton({ label, onPress, variant = 'main', size = 'lg', disabled = false, busy = false, icon, style, textStyle, accessibilityLabel }: Props) {
  const c = tideButtonColors(variant);
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: off }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.base,
        { height: HEIGHT[size], borderRadius: HEIGHT[size] / 2, paddingHorizontal: size === 'sm' ? 14 : 20, backgroundColor: pressed ? c.pressed : c.bg, borderColor: c.border },
        disabled && !busy && styles.disabled,
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={c.text} /> : (
        <View style={styles.row}>
          {icon}
          <Text style={[styles.text, { fontSize: FONT[size], color: disabled ? T.textMute : c.text }, textStyle]} numberOfLines={1}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { fontFamily: 'SUIT-Bold' },
  // 비활성: 무채색 글래스
  disabled: { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.08)' },
});
