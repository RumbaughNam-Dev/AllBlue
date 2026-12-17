import { HStack, Image, Link, Rectangle, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  aspectRatio, background, clipped, containerBackground, cornerRadius, fixedSize, font, foregroundStyle, frame, kerning, lineLimit, opacity, padding, resizable, widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { HomeWidgetData } from './types';

// iOS 홈 화면 위젯 ② 5주 캘린더 (systemLarge 4×4, 아이폰에서 가장 큰 크기).
// 지난주(일요일 시작)부터 다다다음주까지 5줄. 날짜 칸을 누르면 그날 일정(schedule-daily)이 열림.
// 'widget' 함수 안은 위젯 확장에서 따로 돌아서 바깥 상수 · 함수를 못 씀 — 색 · 계산은 모두 함수 안에.
// TIDE 리스킨 (2026-12-17): 검정 바탕 + 위쪽 물빛, 시안 로고, 메인 청록. 날짜는 굵지 않게 · 조금 작게 (사용자)
const CalendarWidget = (props: HomeWidgetData, environment: WidgetEnvironment) => {
  'widget';
  const white = '#FFFFFF';
  const dim = '#FFFFFF9E'; // 흰색 62%
  const cyan = '#00D6C9'; // TIDE 메인
  const onCyan = '#03211F';
  const sun = '#FF6B8A';
  const sat = '#7FB2FF';
  const request = '#FF7A9A'; // 요청 · 신청 (TIDE 주의 글자)
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const DAY = 86400000;

  const now = environment.date ?? new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [sy, sm, sd] = (props.start || '2000-01-01').split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const todayIdx = Math.round((todayUtc - startUtc) / DAY);
  const firstIdx = todayIdx - now.getDay() - 7; // 지난주 일요일
  const lines = 3; // 칸마다 보이는 일정 줄 수

  const ymd = (t: number) => {
    const d = new Date(t);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  };

  const cell = (idx: number, col: number) => {
    const t = startUtc + idx * DAY;
    const d = new Date(t);
    const isToday = idx === todayIdx;
    const isPast = idx < todayIdx;
    const showMonth = d.getUTCDate() === 1 || idx === firstIdx;
    const events = (props.loggedIn && props.days?.[idx]) || [];
    const shown = events.slice(0, events.length > lines ? lines - 1 : lines);
    const more = events.length - shown.length;
    const dayColor = col === 0 ? sun : col === 6 ? sat : white;
    const label = showMonth ? `${d.getUTCMonth() + 1}/${d.getUTCDate()}` : String(d.getUTCDate());
    return (
      <Link key={idx} destination={`allblue://schedule-daily?date=${ymd(t)}&filter=mine`}>
        <VStack alignment="leading" spacing={1}
          modifiers={[frame({ maxWidth: 10000, maxHeight: 10000, alignment: 'topLeading' }), padding({ horizontal: 1.5, top: 2 }), opacity(isPast ? 0.45 : 1)]}>
          {isToday ? (
            <Text modifiers={[font({ size: 9.5, weight: 'medium' }), foregroundStyle(onCyan), padding({ horizontal: 4, vertical: 0.5 }), background(cyan), cornerRadius(7)]}>{label}</Text>
          ) : (
            <Text modifiers={[font({ size: 9.5, weight: 'regular' }), foregroundStyle(dayColor), padding({ horizontal: 1 })]}>{label}</Text>
          )}
          {shown.map((ev, i) => (
            // 칸이 좁아서 '…' 대신 칸 끝에서 잘라 글자를 하나라도 더 보이게
            <HStack key={i} spacing={2} modifiers={[frame({ minWidth: 0, maxWidth: 10000, alignment: 'leading' }), clipped()]}>
              <RoundedRectangle cornerRadius={1} modifiers={[foregroundStyle(ev.c || cyan), frame({ width: 2, height: 9 })]} />
              <Text modifiers={[font({ size: 8.5, weight: ev.r ? 'bold' : 'medium' }), foregroundStyle(ev.r ? request : white), lineLimit(1), fixedSize({ horizontal: true, vertical: false })]}>{ev.t}</Text>
            </HStack>
          ))}
          {more > 0 ? <Text modifiers={[font({ size: 8, weight: 'semibold' }), foregroundStyle(dim)]}>{`+${more}`}</Text> : null}
        </VStack>
      </Link>
    );
  };

  const rows = [0, 1, 2, 3, 4].map(w => (
    <VStack key={w} spacing={0} modifiers={[frame({ maxWidth: 10000, maxHeight: 10000 }), background(w === 1 ? '#FFFFFF0D' : '#00000000'), cornerRadius(6)]}>
      <Rectangle modifiers={[foregroundStyle('#FFFFFF14'), frame({ height: 0.5 })]} />
      <HStack spacing={0} alignment="top" modifiers={[frame({ maxWidth: 10000, maxHeight: 10000 })]}>
        {[0, 1, 2, 3, 4, 5, 6].map(c => cell(firstIdx + w * 7 + c, c))}
      </HStack>
    </VStack>
  ));

  return (
    <VStack alignment="leading" spacing={4}
      modifiers={[frame({ maxWidth: 10000, maxHeight: 10000, alignment: 'topLeading' }),
        // 앱과 같은 바탕: 검정 #05080C + 위쪽 오른편에서 내려오는 청록 물빛
        containerBackground({ type: 'radialGradient', colors: ['#072F36', '#051016', '#05080C'], center: { x: 0.7, y: 0 }, startRadius: 0, endRadius: 320 }, 'widget'),
        widgetURL('allblue://calendar')]}>
      <HStack spacing={6}>
        {props.logo ? (
          <Image uiImage={props.logo} modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ width: 30, height: 30 })]} />
        ) : (
          <Text modifiers={[font({ size: 13, weight: 'light' }), kerning(2.6), foregroundStyle(white)]}>
            <Text>all</Text>
            <Text modifiers={[foregroundStyle(cyan)]}>b</Text>
            <Text>lue</Text>
          </Text>
        )}
        <Spacer />
        <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(white)]}>{`${now.getFullYear()}년 ${now.getMonth() + 1}월`}</Text>
      </HStack>
      <HStack spacing={0}>
        {weekdays.map((w, i) => (
          <Text key={w} modifiers={[font({ size: 10, weight: 'semibold' }), foregroundStyle(i === 0 ? sun : i === 6 ? sat : dim), frame({ maxWidth: 10000, alignment: 'leading' }), padding({ leading: 2.5 })]}>{w}</Text>
        ))}
      </HStack>
      {props.loggedIn ? null : (
        <Text modifiers={[font({ size: 11 }), foregroundStyle(dim)]}>로그인하면 일정이 보여요</Text>
      )}
      <VStack spacing={0} modifiers={[frame({ maxWidth: 10000, maxHeight: 10000 })]}>
        {rows}
      </VStack>
    </VStack>
  );
};

export default createWidget('CalendarWidget', CalendarWidget);
