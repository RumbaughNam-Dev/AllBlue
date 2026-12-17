import { HStack, Image, Link, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  aspectRatio, containerBackground, font, foregroundStyle, frame, kerning, lineLimit, opacity, resizable, widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { HomeWidgetData } from './types';

// iOS 홈 화면 위젯 ① 다가오는 일정 (systemMedium 4×2, 미리알림처럼 목록, 최대 4개)
// + 잠금화면 위젯 (accessoryRectangular 2×1, 2개: 제목 · 날짜 시각 두 줄씩, 장소는 뺌 2026-12-17).
// TIDE 리스킨 (2026-12-17): 검정 바탕 + 위쪽 물빛, 시안 로고, 메인 청록.
// 'widget' 함수 안은 위젯 확장에서 따로 돌아서 바깥 상수 · 함수를 못 씀 — 색 · 계산은 모두 함수 안에.
// 지난 일정은 타임라인(sync.ts가 일정 시작 30분 뒤마다 다시 그리게 넣음)에서 빠짐.
const UpcomingWidget = (props: HomeWidgetData, environment: WidgetEnvironment) => {
  'widget';
  const white = '#FFFFFF';
  const dim = '#FFFFFF9E'; // 흰색 62%
  const cyan = '#00D6C9'; // TIDE 메인
  const now = (environment.date ?? new Date()).getTime();
  const items = (props.upcoming ?? []).filter(u => u.start + 30 * 60000 > now).slice(0, 4);
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

  const dayKey = (t: number) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  };
  const dateLabel = (t: number) => {
    const diff = dayKey(t) - dayKey(now);
    if (diff === 0) return '오늘';
    if (diff === 1) return '내일';
    const d = new Date(t);
    return `${d.getMonth() + 1}/${d.getDate()}(${weekdays[d.getDay()]})`;
  };
  const timeLabel = (t: number) => {
    const d = new Date(t);
    const h = d.getHours();
    return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const header = (
    <HStack spacing={6}>
      {props.logo ? (
        <Image uiImage={props.logo} modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ width: 26, height: 26 })]} />
      ) : (
        <Text modifiers={[font({ size: 13, weight: 'light' }), kerning(2.6), foregroundStyle(white)]}>
          <Text>all</Text>
          <Text modifiers={[foregroundStyle(cyan)]}>b</Text>
          <Text>lue</Text>
        </Text>
      )}
      <Spacer />
      <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(dim)]}>다가오는 일정</Text>
    </HStack>
  );

  // 잠금화면 (2×1): 색은 시스템이 한 가지로 바꿔 그려서 흰색 · 흐림으로만 구분. 누르면 첫 일정 (잠금화면은 Link 대신 widgetURL 하나)
  if (environment.widgetFamily === 'accessoryRectangular') {
    const lockItems = items.slice(0, 2);
    const message = !props.loggedIn ? '로그인하면 일정이 보여요' : lockItems.length === 0 ? '다가오는 일정이 없어요' : null;
    return (
      <VStack alignment="leading" spacing={3}
        modifiers={[frame({ maxWidth: 10000, maxHeight: 10000, alignment: 'leading' }), containerBackground('#00000000', 'widget'),
          widgetURL(lockItems[0] ? `allblue://schedule-detail?id=${lockItems[0].id}` : 'allblue://')]}>
        {message ? (
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(2)]}>{message}</Text>
        ) : lockItems.map(item => (
          <VStack key={item.id} alignment="leading" spacing={0}>
            <Text modifiers={[font({ size: 14, weight: 'bold' }), lineLimit(1)]}>{item.title}</Text>
            <Text modifiers={[font({ size: 12, weight: 'medium' }), lineLimit(1), opacity(0.75)]}>
              {`${dateLabel(item.start)} ${timeLabel(item.start)}`}
            </Text>
          </VStack>
        ))}
      </VStack>
    );
  }

  let body;
  if (!props.loggedIn) {
    body = <Text modifiers={[font({ size: 13 }), foregroundStyle(dim)]}>로그인하면 일정이 보여요</Text>;
  } else if (items.length === 0) {
    body = <Text modifiers={[font({ size: 13 }), foregroundStyle(dim)]}>다가오는 일정이 없어요</Text>;
  } else {
    body = (
      <VStack alignment="leading" spacing={5}>
        {items.map(item => (
          <Link key={item.id} destination={`allblue://schedule-detail?id=${item.id}`}>
            <HStack spacing={8} modifiers={[frame({ maxWidth: 10000, alignment: 'leading' })]}>
              <RoundedRectangle cornerRadius={2} modifiers={[foregroundStyle(item.color || cyan), frame({ width: 4, height: 20 })]} />
              <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle(dayKey(item.start) === dayKey(now) ? cyan : dim), lineLimit(1), frame({ width: 58, alignment: 'leading' })]}>
                {dateLabel(item.start)}
              </Text>
              <Text modifiers={[lineLimit(1)]}>
                <Text modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle(white)]}>{item.title}</Text>
                {item.place ? <Text modifiers={[font({ size: 12 }), foregroundStyle(dim)]}>{`  ${item.place}`}</Text> : null}
              </Text>
              <Spacer />
              <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle(dim), lineLimit(1)]}>{timeLabel(item.start)}</Text>
            </HStack>
          </Link>
        ))}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={8}
      modifiers={[frame({ maxWidth: 10000, maxHeight: 10000, alignment: 'topLeading' }),
        // 앱과 같은 바탕: 검정 #05080C + 위쪽 오른편에서 내려오는 청록 물빛
        containerBackground({ type: 'radialGradient', colors: ['#072F36', '#051016', '#05080C'], center: { x: 0.7, y: 0 }, startRadius: 0, endRadius: 260 }, 'widget')]}>
      {header}
      {body}
      <Spacer />
    </VStack>
  );
};

export default createWidget('UpcomingWidget', UpcomingWidget);
