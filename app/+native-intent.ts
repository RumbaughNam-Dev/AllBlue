// 앱 밖에서 들어오는 주소(위젯 · 알림 · 링크)를 화면 주소로 바꿈.
// 예전 캘린더 위젯 주소 allblue://calendar → '일정' 탭 (2026-12-18).
//   예전엔 (tabs)/calendar 화면이 '일정' 탭으로 넘기는 <Redirect>였는데, 그 화면이 앱을 켤 때 잡히면
//   아이콘으로 열어도 첫 화면이 홈이 아니라 일정 탭이 됐음. 그래서 그 화면을 없애고 들어오는 주소에서만 바꿈.
const OLD_CALENDAR = /^(?:allblue:\/\/\/?|\/)calendar\/?(?:[?#].*)?$/;

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return OLD_CALENDAR.test(path) ? '/b' : path;
}
