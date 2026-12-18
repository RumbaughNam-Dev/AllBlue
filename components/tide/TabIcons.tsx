import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// 시안(TIDE) 하단 탭 아이콘: 얇은 선 아이콘 (Lucide 모양 · ISC 라이선스), 활성/비활성은 색만 다름
export type TabIconName = 'calendar' | 'users' | 'message' | 'send' | 'plus' | 'home';

export default function TabLineIcon({ name, size = 21, color, strokeWidth = 1.9 }: { name: TabIconName; size?: number; color: string; strokeWidth?: number }) {
  const common = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'calendar' && (
        <>
          <Path d="M8 2v4" {...common} />
          <Path d="M16 2v4" {...common} />
          <Rect x={3} y={4} width={18} height={18} rx={2} {...common} />
          <Path d="M3 10h18" {...common} />
        </>
      )}
      {name === 'users' && (
        <>
          <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" {...common} />
          <Circle cx={9} cy={7} r={4} {...common} />
          <Path d="M22 21v-2a4 4 0 0 0-3-3.87" {...common} />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...common} />
        </>
      )}
      {name === 'message' && <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" {...common} />}
      {name === 'send' && (
        <>
          <Path d="m22 2-7 20-4-9-9-4Z" {...common} />
          <Path d="M22 2 11 13" {...common} />
        </>
      )}
      {name === 'home' && (
        <>
          <Path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" {...common} />
          <Path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" {...common} />
        </>
      )}
      {name === 'plus' && (
        <>
          <Path d="M5 12h14" {...common} />
          <Path d="M12 5v14" {...common} />
        </>
      )}
    </Svg>
  );
}
