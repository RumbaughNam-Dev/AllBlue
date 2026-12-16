import React from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import { LiquidGlassView } from '@/utils/liquidGlass';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  size?: number;
  // Shown where Liquid Glass is unavailable (iOS < 26, Android, or a build without the native module).
  fallbackStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

// Round control (back, month arrows, toolbar icons). The parent Pressable handles the tap.
// TIDE: 대체 모양은 무채색 글래스 원 (T.glass + 1px T.glassBorder). 부르는 곳의 fallbackStyle이 위에 덮임.
export default function GlassCircle({ size = 36, fallbackStyle, children }: Props) {
  if (!LiquidGlassView) {
    return (
      <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder }, fallbackStyle]}>
        {children}
      </View>
    );
  }
  return (
    <LiquidGlassView
      isInteractive
      glassEffectStyle="regular"
      colorScheme="dark"
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}
    >
      {children}
    </LiquidGlassView>
  );
}
