import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import Colors from '@/constants/Colors';

// 블랙 바탕 + 위쪽에 번지는 옅은 물빛(풀블리드 수중 영역). 화면 맨 뒤에 깐다.
export default function TideBackground() {
  const { width, height } = useWindowDimensions();
  const h = Math.max(320, height * 0.55);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: Colors.tide.bg }]}>
      <Svg width={width} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="tideGlow" cx="70%" cy="0%" rx="90%" ry="70%" fx="70%" fy="0%">
            <Stop offset="0" stopColor="#0A6E7A" stopOpacity="0.38" />
            <Stop offset="0.55" stopColor="#063A48" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#05080C" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={h} fill="url(#tideGlow)" />
      </Svg>
    </View>
  );
}
