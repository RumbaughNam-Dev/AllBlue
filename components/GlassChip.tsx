import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { LiquidGlassView } from '@/utils/liquidGlass';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  active?: boolean;
  // 화면의 주요 버튼: TIDE 메인 색 (글자는 진한 색으로)
  prominent?: boolean;
  // Shown where Liquid Glass is unavailable (iOS < 26, Android, or a build without the native module).
  fallbackStyle?: StyleProp<ViewStyle>;
  // Overrides the glass chip's own padding (e.g. a round icon-only chip).
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

// Segment / filter chip. The parent Pressable handles the tap.
// The selected chip gets a light tint so it stands out from the clear ones beside it.
// TIDE: 대체 모양은 글래스 캡슐 (prominent면 메인 색 캡슐). 부르는 곳의 fallbackStyle이 위에 덮임.
export default function GlassChip({ active = false, prominent = false, fallbackStyle, style, children }: Props) {
  if (!LiquidGlassView) {
    return <View style={[styles.fallback, active && styles.fallbackActive, prominent && styles.fallbackProminent, fallbackStyle]}>{children}</View>;
  }
  return (
    <LiquidGlassView
      isInteractive
      glassEffectStyle={active || prominent ? 'regular' : 'clear'}
      tintColor={prominent ? 'rgba(0,214,201,0.9)' : active ? 'rgba(255,255,255,0.22)' : undefined}
      colorScheme="dark"
      style={[styles.chip, style]}
    >
      {children}
    </LiquidGlassView>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: T.glass,
    borderWidth: 1,
    borderColor: T.glassBorder,
  },
  fallbackActive: { backgroundColor: T.glassPressed },
  fallbackProminent: { backgroundColor: T.main, borderColor: T.main },
});
