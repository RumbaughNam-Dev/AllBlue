import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DUO_SYSTEM_TABS } from '@/utils/foldable';
import { getSideStripBottomGap, getTabBarContentClearance, hasStatusSideStrip } from '@/utils/tabBarLayout';

// 접은 아이폰 듀오만 탭 메뉴가 오른쪽 여백(세로 캡슐)에 있음. 펼치면 다른 폰처럼 아래 가로 캡슐
export function useTabBarInSideStrip(): boolean {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return hasStatusSideStrip(insets.right, width, Platform.OS);
}

// 탭 화면 맨 아래에 비워 둘 높이 (아래 탭 캡슐에 가리지 않게)
export function useTabBarClearance(): number {
  const insets = useSafeAreaInsets();
  const inStrip = useTabBarInSideStrip();
  if (DUO_SYSTEM_TABS) return insets.bottom;
  return inStrip ? getSideStripBottomGap(insets.bottom) : getTabBarContentClearance(insets.bottom, Platform.OS);
}
