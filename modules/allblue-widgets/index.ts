import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

// 안드로이드 홈 화면 위젯 (다가오는 일정 · 5주 캘린더, android/…/AllblueWidgetsModule.kt). 옛 바이너리면 null
// setData: features/homeWidgets/types.ts의 HomeWidgetData를 JSON으로 — 저장하고 놓인 위젯을 모두 다시 그림
type Native = { setData(json: string): void };
export const AllblueWidgets: Native | null = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('AllblueWidgets') : null;
