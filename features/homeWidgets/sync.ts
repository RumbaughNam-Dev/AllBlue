import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';
import { api, addScheduleChangedHandler, type Schedule } from '@/services/api';
import { getScheduleMarkerColor } from '@/utils/scheduleMarker';
import { scheduleStart } from '@/features/liveActivity/sync';
import { AllblueWidgets } from '@/modules/allblue-widgets';
import type { HomeWidgetData, WidgetDayEvent } from './types';

// 홈 화면 위젯 (1.0.6 스토어 빌드부터):
// ① 다가오는 일정 4×2 ② 지난주~다다다음주 5주 캘린더 (iOS 4×4 · 안드로이드 기본 4×5, 늘리면 커짐)
// iOS는 expo-widgets(UpcomingWidget · CalendarWidget), 안드로이드는 로컬 모듈 modules/allblue-widgets(Kotlin, 직접 그림).
// 앱이 홈을 받을 때 · 앱으로 돌아올 때 · 일정이 바뀔 때 · 로그아웃할 때 8주치 일정을 넣어 두고, '오늘'은 위젯이 스스로 계산함.
const WEEKS = 8; // 지난주부터 8주 — 앱을 안 열어도 2~3주는 날짜가 넘어가도 맞게 보임
const DAY = 86_400_000;

type Factories = {
  upcoming: typeof import('./UpcomingWidget').default;
  calendar: typeof import('./CalendarWidget').default;
};

// 옛 바이너리(1.0.5 이하)엔 위젯이 없어서 불러오기만 해도 오류 → 있을 때만 씀
let factories: Factories | null | undefined;
function getFactories(): Factories | null {
  if (factories !== undefined) return factories;
  // Expo Go도 이 모듈이 없음 — require가 던지면 잡혀도 Metro가 빨간 오류로 찍어서, 먼저 있는지 봄
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoWidgets')) return (factories = null);
  try {
    factories = {
      upcoming: require('./UpcomingWidget').default,
      calendar: require('./CalendarWidget').default,
    };
  } catch {
    factories = null;
  }
  return factories;
}

// 위젯은 앱 밖(확장)에서 그려서 앱 안 그림을 못 읽음 → 시안 로고를 앱 그룹 폴더에 한 번 복사해 두고 그 경로를 넘김
const APP_GROUP = 'group.com.rumbaugh.allblue';
const LOGO_FILE = 'widget-logo-tide.png'; // 로고가 바뀌면 파일 이름도 바꿀 것
let logoUri: string | null | undefined;
async function widgetLogo(): Promise<string> {
  if (Platform.OS !== 'ios') return '';
  if (logoUri !== undefined) return logoUri ?? '';
  try {
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const group = Paths.appleSharedContainers?.[APP_GROUP];
    if (!group) {
      logoUri = null;
      return '';
    }
    const dest = new File(group, LOGO_FILE);
    if (!dest.exists) {
      const asset = Asset.fromModule(require('@/assets/images/logo-tide.png'));
      await asset.downloadAsync();
      if (!asset.localUri) throw new Error('logo asset');
      new File(asset.localUri).copy(dest);
    }
    logoUri = dest.uri;
  } catch {
    logoUri = null;
  }
  return logoUri ?? '';
}

const available = () => (Platform.OS === 'ios' ? !!getFactories() : !!AllblueWidgets);

const pad = (n: number) => String(n).padStart(2, '0');
const ymdOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function emptyData(loggedIn: boolean, start: Date): HomeWidgetData {
  return { loggedIn, start: ymdOf(start), days: Array.from({ length: WEEKS * 7 }, () => []), upcoming: [], updatedAt: Date.now() };
}

// 지난주 일요일 0시 (기기 시간)
function rangeStart(now: Date) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - d.getDay() - 7);
  return d;
}

function build(start: Date, monthly: Schedule[], upcoming: Schedule[]): HomeWidgetData {
  const data = emptyData(true, start);
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const seen = new Set<number>();
  const sorted = [...monthly].sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate) || a.startHour - b.startHour || a.startMinute - b.startMinute);
  for (const s of sorted) {
    if (seen.has(s.id)) continue;
    seen.add(s.id);
    const [y, m, d] = s.scheduleDate.slice(0, 10).split('-').map(Number);
    const idx = Math.round((Date.UTC(y, m - 1, d) - startUtc) / DAY);
    if (idx < 0 || idx >= data.days.length) continue;
    const requested = s.invitationStatus === 'pending' || s.invitationStatus === 'applied';
    const ev: WidgetDayEvent = { t: s.title, c: getScheduleMarkerColor(s) };
    if (requested) ev.r = 1;
    data.days[idx].push(ev);
  }
  const now = Date.now();
  data.upcoming = upcoming
    .filter(s => s.invitationStatus !== 'pending' && s.invitationStatus !== 'applied')
    .map(s => ({ id: s.id, title: s.title, start: scheduleStart(s), place: s.customLocation || s.poolName || '', color: getScheduleMarkerColor(s) }))
    .filter(u => Number.isFinite(u.start) && u.start + 30 * 60_000 > now)
    .sort((a, b) => a.start - b.start)
    .slice(0, 12);
  return data;
}

// iOS 타임라인: 지금 · 앞으로 14일의 자정(오늘 표시 · 5주 범위 이동) · 일정 시작 30분 뒤(목록에서 빠짐)마다 다시 그림
function timelineDates(data: HomeWidgetData) {
  const now = Date.now();
  const dates = new Set<number>([now]);
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  for (let i = 1; i <= 14; i++) dates.add(new Date(midnight.getFullYear(), midnight.getMonth(), midnight.getDate() + i).getTime());
  for (const u of data.upcoming) {
    const t = u.start + 30 * 60_000;
    if (t > now) dates.add(t);
  }
  return [...dates].sort((a, b) => a - b).slice(0, 40).map(t => new Date(t));
}

async function publish(data: HomeWidgetData) {
  if (Platform.OS === 'android') {
    AllblueWidgets?.setData(JSON.stringify(data));
    return;
  }
  const f = getFactories();
  if (!f) return;
  const props = { ...data, logo: await widgetLogo() };
  const entries = timelineDates(props).map(date => ({ date, props }));
  f.upcoming.updateTimeline(entries);
  f.calendar.updateTimeline(entries);
}

let lastSignature = '';
async function run(upcoming?: Schedule[]) {
  const token = await AsyncStorage.getItem('authToken');
  const start = rangeStart(new Date());
  if (!token) {
    lastSignature = '';
    await publish(emptyData(false, start));
    return;
  }
  // 범위(8주)가 걸친 달을 모두 받음 (보통 2~3달)
  const months = new Map<string, [number, number]>();
  for (let i = 0; i < WEEKS * 7; i += 7) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    months.set(`${d.getFullYear()}-${d.getMonth()}`, [d.getFullYear(), d.getMonth() + 1]);
  }
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + WEEKS * 7 - 1);
  months.set(`${end.getFullYear()}-${end.getMonth()}`, [end.getFullYear(), end.getMonth() + 1]);
  const [monthly, home] = await Promise.all([
    Promise.all([...months.values()].map(([y, m]) => api.getMonthlySchedules(y, m).then(r => r.schedules ?? []))).then(r => r.flat()),
    upcoming ? Promise.resolve(upcoming) : api.getHome().then(h => h.upcoming ?? []),
  ]);
  if (!(await AsyncStorage.getItem('authToken'))) return; // 받는 사이 로그아웃
  const data = build(start, monthly, home);
  // 같은 내용이면 다시 넣지 않음 (iOS 위젯 새로고침 횟수 아끼기). 날짜가 바뀌었으면 start가 달라서 다시 넣음
  const signature = JSON.stringify([data.start, data.days, data.upcoming]);
  if (signature === lastSignature) return;
  await publish(data);
  lastSignature = signature;
}

let running: Promise<void> | null = null;
let queued: { upcoming?: Schedule[] } | null = null;
function sync(upcoming?: Schedule[]): Promise<void> {
  if (running) { queued = { upcoming }; return running; }
  running = run(upcoming).catch(() => {}).finally(() => {
    running = null;
    if (queued) { const next = queued; queued = null; void sync(next.upcoming); }
  });
  return running;
}

let timer: ReturnType<typeof setTimeout> | null = null;
// 홈 화면 위젯을 맞춤. 홈 API를 이미 받았으면 upcoming을 넘김 (한 번 덜 부름)
export function refreshHomeWidgets(delay = 0, upcoming?: Schedule[]) {
  if (!available()) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; void sync(upcoming); }, delay);
}

// 로그아웃: 일정을 지우고 '로그인하면 일정이 보여요'
export function clearHomeWidgets() {
  if (!available()) return;
  if (timer) { clearTimeout(timer); timer = null; }
  lastSignature = '';
  void publish(emptyData(false, rangeStart(new Date())));
}

addScheduleChangedHandler(() => refreshHomeWidgets(800));
