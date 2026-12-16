import React from 'react';
import { Pressable, Text, StyleSheet, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { LiquidGlassView as GlassView } from '@/utils/liquidGlass';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  label: string;
  onPress: () => void;
  // Used where Liquid Glass is unavailable (iOS < 26, Android, or a build without the native module).
  fallbackStyle: StyleProp<ViewStyle>;
  fallbackPressedStyle?: StyleProp<ViewStyle>;
  fallbackTextStyle: StyleProp<TextStyle>;
};

// TIDE: 대체 모양은 메인 캡슐 (T.main 바탕 + T.onMain 글자). 위치 · 크기는 부르는 곳의 fallbackStyle을 따름.
export default function FloatingActionButton({ label, onPress, fallbackStyle, fallbackPressedStyle, fallbackTextStyle }: Props) {
  if (!GlassView) {
    return (
      <Pressable style={({ pressed }) => [styles.fallback, fallbackStyle, styles.fallbackMain, pressed && fallbackPressedStyle, pressed && styles.fallbackMainPressed]} onPress={onPress}>
        <Text style={[fallbackTextStyle, styles.fallbackText]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <GlassView isInteractive glassEffectStyle="regular" colorScheme="dark" style={styles.glass}>
      <Pressable style={styles.glassPressable} onPress={onPress}>
        <Text style={styles.glassText}>{label}</Text>
      </Pressable>
    </GlassView>
  );
}

const styles = StyleSheet.create({
  fallback: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackMain: {
    backgroundColor: T.main,
    borderRadius: 27,
    shadowOpacity: 0,
    elevation: 0,
  },
  fallbackMainPressed: { backgroundColor: T.mainPressed },
  fallbackText: { fontFamily: 'SUIT-Bold', color: T.onMain },
  glass: {
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
  },
  glassPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Glass is translucent over the dark background, so the label is white.
  glassText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: '#FFFFFF',
  },
});
