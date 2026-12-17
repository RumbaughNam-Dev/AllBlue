// 홈 화면 위젯(다가오는 일정 · 5주 캘린더)이 받는 데이터 — iOS(expo-widgets)와 안드로이드(modules/allblue-widgets)가 같은 모양을 씀.
// 앱이 일정을 받을 때마다 다시 넣고, 위젯은 '오늘'을 스스로 계산해서 그림(앱을 안 열어도 날짜가 넘어가면 맞게 보이도록 8주치를 넣어 둠).
export type WidgetUpcoming = {
  id: number;
  title: string;
  start: number; // 시작 시각 (ms)
  place: string;
  color: string; // 캘린더 점 색 (utils/scheduleMarker)
};

export type WidgetDayEvent = {
  t: string; // 제목
  c: string; // 점 색
  r?: 1; // 일정 등록 요청 · 참가 신청 (노란 글자)
};

export type HomeWidgetData = {
  loggedIn: boolean;
  start: string; // days[0]의 날짜 'YYYY-MM-DD' (일요일)
  days: WidgetDayEvent[][]; // start부터 하루씩, 8주(56일)
  upcoming: WidgetUpcoming[]; // 시작 시각 순, 최대 12개
  updatedAt: number;
  logo?: string; // iOS: 앱 그룹 폴더에 복사한 시안 로고 PNG (file://). 없으면 글자 로고
};
