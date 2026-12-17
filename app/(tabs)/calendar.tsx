import { Redirect } from 'expo-router';

// 예전 캘린더 탭 주소 (홈 화면 위젯 allblue://calendar 등) → 지금은 '일정' 탭
export default function CalendarRedirect() {
  return <Redirect href="/b" />;
}
