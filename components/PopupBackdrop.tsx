import React, { createContext, useContext, useRef } from 'react';
import { Platform, StyleSheet, View, ViewStyle } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import type { ViewInstance } from 'react-native';

const PopupBlurTarget = createContext<React.RefObject<ViewInstance | null> | undefined>(undefined);

// Popups live in native Modal windows, outside this Android blur target.
export function PopupBlurProvider({ children }: React.PropsWithChildren) {
  const target = useRef<ViewInstance | null>(null);
  return (
    <PopupBlurTarget.Provider value={target}>
      {Platform.OS === 'android' ? (
        <BlurTargetView ref={target} style={styles.fill}>{children}</BlurTargetView>
      ) : children}
    </PopupBlurTarget.Provider>
  );
}

export default function PopupBackdrop() {
  const target = useContext(PopupBlurTarget);
  if (Platform.OS === 'web') {
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      backgroundColor: 'rgba(5, 8, 12, 0.35)',
    } as ViewStyle]} />;
  }
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <BlurView
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        intensity={Platform.OS === 'android' ? 24 : 65}
        tint={Platform.OS === 'android' ? 'dark' : 'systemUltraThinMaterialDark'}
        {...(Platform.OS === 'android' ? {
          blurMethod: 'dimezisBlurView' as const,
          blurTarget: target,
          // A softer 12px radius keeps the background recognizable.
          blurReductionFactor: 2,
        } : {})}
      />
      {/* TIDE: 블랙 바탕에 맞춰 어두운 유리 + 옅은 검정 */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(5, 8, 12, 0.35)' }]} />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
