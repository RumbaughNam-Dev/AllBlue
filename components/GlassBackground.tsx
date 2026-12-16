import React from 'react';
import { StyleSheet } from 'react-native';
import { LiquidGlassView } from '@/utils/liquidGlass';

type Props = {
  radius?: number;
  // Buttons react to touch; panels (sheets, menus, popups) stay still.
  interactive?: boolean;
  tintColor?: string;
};

// Liquid Glass layer behind an existing surface (button, sheet, menu, popup) on iOS 26+.
// Put it first inside the surface and add `glassClear` to the surface's style so its own
// background gives way to the glass. Elsewhere it renders nothing and the surface looks as before.
// Keep the surface itself at full opacity and animate its size or position instead: glass attached
// while the surface is nearly transparent is skipped by iOS for good, and the panel shows through pale.
export default function GlassBackground({ radius = 0, interactive = false, tintColor }: Props) {
  if (!LiquidGlassView) return null;
  return (
    <LiquidGlassView
      pointerEvents="none"
      isInteractive={interactive}
      glassEffectStyle="regular"
      colorScheme="dark"
      tintColor={tintColor}
      style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
    />
  );
}

export const glassClear = LiquidGlassView ? { backgroundColor: 'transparent' } : null;

// Panels hold text, so they keep a dark tint for legibility over whatever is behind them (TIDE: 블랙 시트).
export const PANEL_TINT = 'rgba(16,22,29,0.72)';
