import React, { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import Colors from '@/constants/Colors';

// 블랙 바탕 + 위쪽에 번지는 옅은 물빛(풀블리드 수중 영역). 화면 맨 뒤에 깐다.
// 아이폰 듀오를 펼쳐 좌우로 나뉘면(split) 왼쪽 · 오른쪽 칸 위에 물빛을 하나씩 그린다
export default function TideBackground({ split = false }: { split?: boolean }) {
  const window = useWindowDimensions();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const { width, height } = size ?? window;
  const h = Math.max(320, height * 0.55);
  return (
    <View pointerEvents="none" onLayout={e => setSize(e.nativeEvent.layout)}
      style={[StyleSheet.absoluteFill, { backgroundColor: Colors.tide.bg, overflow: 'hidden' }]}>
      <Svg width={width} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="tideGlow" cx="70%" cy="0%" rx="90%" ry="70%" fx="70%" fy="0%">
            <Stop offset="0" stopColor="#0A6E7A" stopOpacity="0.38" />
            <Stop offset="0.55" stopColor="#063A48" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#05080C" stopOpacity="0" />
          </RadialGradient>
          {/* 좌우 칸용: 가운데에서 내려와 양 끝이 같은 밝기로 만나서 칸 경계에 끊긴 줄이 안 생김 */}
          <RadialGradient id="tideGlowHalf" cx="50%" cy="0%" rx="70%" ry="70%" fx="50%" fy="0%">
            <Stop offset="0" stopColor="#0A6E7A" stopOpacity="0.38" />
            <Stop offset="0.55" stopColor="#063A48" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#05080C" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        {split ? (
          <>
            <Rect x="0" y="0" width={width / 2} height={h} fill="url(#tideGlowHalf)" />
            <Rect x={width / 2} y="0" width={width / 2} height={h} fill="url(#tideGlowHalf)" />
          </>
        ) : (
          <Rect x="0" y="0" width={width} height={h} fill="url(#tideGlow)" />
        )}
      </Svg>
    </View>
  );
}
