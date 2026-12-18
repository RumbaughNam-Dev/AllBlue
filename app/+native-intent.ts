// 앱 밖에서 들어오는 주소(위젯 · 알림 · 링크)를 화면 주소로 바꿈.
// 달력 위젯 주소 allblue://calendar → 홈 (2026-12-18).
//   처음엔 '일정' 탭으로 보냈는데, 아이폰 듀오에서 앱을 열 때마다 일정 탭이 첫 화면이 됨
//   (코드 안에는 일정 탭으로 가는 곳이 이 주소뿐). 홈에도 달력이 있어 위젯으로 열어도 홈으로.
const OLD_CALENDAR = /^(?:allblue:\/\/\/?|\/)calendar\/?(?:[?#].*)?$/;

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return OLD_CALENDAR.test(path) ? '/' : path;
}
