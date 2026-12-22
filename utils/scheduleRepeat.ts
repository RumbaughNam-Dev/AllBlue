// 반복 일정 (2026-12-22): 일정 날짜 기준으로 종료일(포함)까지 날짜마다 실제 일정을 만듦.
// 서버 src/allblue/schedule-series.ts의 seriesDates와 같은 계산 (여기서는 '몇 회 만들어지는지' 미리 보여 주는 데만 씀)

export type RepeatFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export const REPEAT_OPTIONS: { value: RepeatFrequency; label: string }[] = [
  { value: 'DAILY', label: '매일' },
  { value: 'WEEKLY', label: '매주' },
  { value: 'MONTHLY', label: '매월' },
  { value: 'YEARLY', label: '매년' },
];
export const REPEAT_LABEL: Record<RepeatFrequency, string> = { DAILY: '매일', WEEKLY: '매주', MONTHLY: '매월', YEARLY: '매년' };
export const REPEAT_MAX = 100;

const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function repeatDates(start: string, frequency: RepeatFrequency, end: string): string[] {
  const [y, m, d] = start.split('-').map(Number);
  const dates: string[] = [];
  for (let i = 0; ; i++) {
    const date = frequency === 'DAILY' ? new Date(Date.UTC(y, m - 1, d + i))
      : frequency === 'WEEKLY' ? new Date(Date.UTC(y, m - 1, d + i * 7))
      : frequency === 'MONTHLY' ? new Date(Date.UTC(y, m - 1 + i, d))
      : new Date(Date.UTC(y + i, m - 1, d));
    const s = ymd(date);
    if (s > end) break;
    // 31일 · 2월 29일처럼 없는 날은 건너뜀
    if (!((frequency === 'MONTHLY' || frequency === 'YEARLY') && date.getUTCDate() !== d)) dates.push(s);
    if (dates.length > REPEAT_MAX) break;
  }
  return dates;
}

/** 종료일 기본값: 일정 날짜에서 3개월 뒤 (매년이면 3년 뒤) */
export function defaultRepeatEnd(start: string, frequency: RepeatFrequency): string {
  const [y, m, d] = start.split('-').map(Number);
  return ymd(frequency === 'YEARLY' ? new Date(Date.UTC(y + 3, m - 1, d)) : new Date(Date.UTC(y, m + 2, d)));
}

export const formatKoreanDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
};

/** 만들 수 없으면 안내 문구, 괜찮으면 null */
export function repeatProblem(start: string, frequency: RepeatFrequency, end: string): string | null {
  if (end <= start) return '반복 종료일은 일정 날짜 다음 날 이후로 골라 주세요.';
  const count = repeatDates(start, frequency, end).length;
  if (count > REPEAT_MAX) return `반복 일정은 한 번에 ${REPEAT_MAX}회까지 만들 수 있어요. 종료일을 앞당겨 주세요.`;
  if (count < 2) return '종료일까지 반복되는 날짜가 없어요. 종료일을 늦춰 주세요.';
  return null;
}
