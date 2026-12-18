import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, type LayoutChangeEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import Colors from '@/constants/Colors';
import LevelBadge from '@/components/LevelBadge';
import type { TourCard } from '@/services/api';
import { CYAN, GRID_GAP, TOUR_STATUS, cardLines, cardWidthFor } from './ui';
import GradeFrame from '@/features/grade/GradeFrame';

const T = Colors.tide;

// 사진이 없을 때: 짙은 물빛 그라데이션 (위는 청록, 아래로 바탕색)
function WaterFill() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="tourWater" x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor="#0E7C86" />
          <Stop offset="0.55" stopColor="#08404C" />
          <Stop offset="1" stopColor="#061A22" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill="url(#tourWater)" />
    </Svg>
  );
}

// 사진 아래쪽을 살짝 어둡게 (사진 위 배지 · 글자와 카드 몸통이 이어지게)
function BottomScrim() {
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="tourScrim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.55" stopColor="#05080C" stopOpacity="0" />
          <Stop offset="1" stopColor="#05080C" stopOpacity="0.55" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill="url(#tourScrim)" />
    </Svg>
  );
}

export function Badge({ label, color, text, small }: { label: string; color: string; text: string; small?: boolean }) {
  return (
    <View style={[styles.badge, small && styles.badgeSmall, { backgroundColor: color }]}>
      <Text style={[styles.badgeText, small && styles.badgeTextSmall, { color: text }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function StatusBadge({ status, small }: { status: TourCard['status']; small?: boolean }) {
  const meta = TOUR_STATUS[status];
  return meta ? <Badge {...meta} small={small} /> : null;
}

export function TourPhoto({ uri, style, children }: { uri: string | null; style: object; children?: React.ReactNode }) {
  return (
    <View style={[style, styles.photo]}>
      {uri ? (
        <>
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <BottomScrim />
        </>
      ) : (
        <>
          <WaterFill />
          <Ionicons name="water-outline" size={26} color="rgba(255,255,255,0.28)" />
        </>
      )}
      {children}
    </View>
  );
}

// 큰 사진 카드: 사진(대표 사진, 정사각형)이 위에 크게, 글자는 아래 (목록 공통)
// badge: 사진 왼쪽 위 배지 · onMenu: 사진 오른쪽 위 '⋯' · footer: 카드 아래 버튼
// stretch: 한 줄에 놓인 카드끼리 높이를 맞추고 버튼을 아래 끝에 (글 줄 수가 카드마다 다를 때) · onNote: 한 줄로 줄인 안내를 누르면
export function TourPhotoCard({
  tour, width, badge, lines, onPress, onMenu, onNote, footer, stretch,
}: {
  tour: TourCard; width: number; badge?: React.ReactNode;
  lines?: { where?: string; meta?: string; lead?: string; leadColor?: string; count?: string | null; note?: { text: string; color: string } };
  onPress?: () => void; onMenu?: () => void; onNote?: () => void; footer?: React.ReactNode; stretch?: boolean;
}) {
  const auto = cardLines(tour);
  // meta를 따로 주면 where(나라 · 장소)도 준 것만 씀 — 자동 where가 다른 글 앞에 붙지 않게
  const l = { ...auto, ...(lines && 'meta' in lines ? { where: undefined } : {}), ...lines };
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.card, { width }, stretch && styles.stretch, pressed && styles.pressed]}>
      <TourPhoto uri={tour.coverUrl} style={{ width, height: width }}>
        {badge ? <View style={styles.badgeOnPhoto}>{badge}</View> : null}
        {onMenu ? (
          <Pressable onPress={onMenu} hitSlop={8} style={styles.menu} accessibilityLabel="더보기">
            <Ionicons name="ellipsis-horizontal" size={16} color={T.text} />
          </Pressable>
        ) : null}
      </TourPhoto>
      <View style={[styles.body, stretch && styles.stretch]}>
        <Text style={styles.title} numberOfLines={1}>{tour.name}</Text>
        {l.meta && l.where ? (
          // 나라 · 장소가 길면 그쪽만 '…'으로 줄이고 기간은 끝까지 보임
          <View style={styles.metaRow}>
            <Text style={[styles.meta, styles.metaWhere]} numberOfLines={1}>{l.where}</Text>
            <Text style={styles.meta} numberOfLines={1}>{` · ${l.meta}`}</Text>
          </View>
        ) : l.meta ? <Text style={styles.meta} numberOfLines={1}>{l.meta}</Text> : null}
        {/* 자동 인원(n/m명)일 때만 얇은 모집 막대 */}
        {l.count && l.count === auto.count && tour.capacity > 0 ? (
          <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.min(100, (tour.count / tour.capacity) * 100)}%` }]} /></View>
        ) : null}
        {l.lead || l.count ? (
          <View style={styles.leadRow}>
            <View style={styles.leadLeft}>
              {tour.leader && l.lead === auto.lead ? (
                <LeadDot nickname={tour.leader.nickname} image={tour.leader.profileImage} />
              ) : null}
              <Text style={[styles.lead, { color: l.leadColor ?? CYAN }]} numberOfLines={1}>{l.lead}</Text>
            </View>
            {l.count ? <Text style={styles.count}>{l.count}</Text> : null}
          </View>
        ) : null}
        {l.note ? (
          <Text style={[styles.lead, { color: l.note.color }]} numberOfLines={1} onPress={onNote} suppressHighlighting
            accessibilityRole={onNote ? 'button' : undefined}>{l.note.text}</Text>
        ) : null}
        {footer ? <View style={[styles.footer, stretch && styles.footerBottom]}>{footer}</View> : null}
      </View>
    </Pressable>
  );
}

// 목록 폭을 재서 한 줄 2개(600pt 미만) · 4개(600pt 이상)로 나눔
export function useGridWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const next = Math.floor(e.nativeEvent.layout.width);
    if (next > 0 && next !== width) setWidth(next);
  };
  return { width, cardWidth: width ? cardWidthFor(width) : 0, onLayout };
}

export function TourGrid<T>({ items, cardWidth, renderItem, keyOf }: {
  items: T[]; cardWidth: number; renderItem: (item: T) => React.ReactNode; keyOf: (item: T) => string | number;
}) {
  if (!cardWidth) return null;
  return (
    <View style={styles.grid}>
      {items.map(item => <View key={keyOf(item)} style={{ width: cardWidth }}>{renderItem(item)}</View>)}
    </View>
  );
}

// 카드 아래 캡슐: primary = 일렉트릭(신청 · 수락 같은 보조 행동) · dark = 글래스 · danger · salmon = 주의
export function CardButton({ label, kind = 'primary', onPress, disabled }: {
  label: string; kind?: 'primary' | 'dark' | 'danger' | 'salmon'; onPress: () => void; disabled?: boolean;
}) {
  const box = { primary: styles.btnPrimary, dark: styles.btnDark, danger: styles.btnDanger, salmon: styles.btnDanger }[kind];
  const text = { primary: styles.btnTextLight, dark: styles.btnTextMuted, danger: styles.btnTextDanger, salmon: styles.btnTextDanger }[kind];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.btn, box, pressed && styles.pressed, disabled && styles.btnOff]}>
      <Text style={[styles.btnText, text, disabled && styles.btnTextOff]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

// 크기를 고를 수 있는 프로필 사진 (참여 신청 카드는 크게, 제안 카드의 강사 줄은 작게). 사진이 없으면 닉네임 첫 글자
export function Avatar({ uri, nickname, size, level, userId }: { uri: string | null; nickname: string; size: number; level?: string; userId?: string | null }) {
  const [failed, setFailed] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <GradeFrame userId={userId} size={size}>
    <View style={round}>
      {uri && !failed ? <Image source={{ uri }} style={[round, styles.avatarImage]} onError={() => setFailed(true)} /> : (
        <View style={[round, styles.avatarEmpty]}><Text style={[styles.avatarInitial, { fontSize: Math.max(9, size * 0.4) }]}>{nickname.charAt(0) || '?'}</Text></View>
      )}
      {level ? <View style={styles.avatarBadge}><LevelBadge level={level} size={Math.max(14, size * 0.3)} /></View> : null}
    </View>
    </GradeFrame>
  );
}

// 비었을 때: 홈 툴바와 같은 'allblue' 로고를 크게 + 안내 문구
export function TourEmpty({ message }: { message: string }) {
  return (
    <View style={styles.emptyArea}>
      <Text style={styles.logo}>all<Text style={styles.logoAccent}>b</Text>lue</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
    </View>
  );
}

// 인솔자 점: 프로필 사진, 없거나 못 불러오면 닉네임 첫 글자 (사진은 2026-12-18 서버부터)
function LeadDot({ nickname, image }: { nickname: string; image?: string | null }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const uri = image && failedImage !== image ? image : null;
  return (
    <View style={styles.leadDot}>
      {uri ? <Image source={{ uri }} style={styles.leadDotImage} onError={() => setFailedImage(uri)} />
        : <Text style={styles.leadDotText}>{nickname.charAt(0) || '?'}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder },
  pressed: { opacity: 0.75 },
  photo: { alignItems: 'center', justifyContent: 'center', backgroundColor: T.cardStrong, overflow: 'hidden' },
  badgeOnPhoto: { position: 'absolute', top: 10, left: 10, right: 44, alignItems: 'flex-start' },
  menu: {
    position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(5,8,12,0.55)', borderWidth: 1, borderColor: T.glassBorder,
  },
  body: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 4 },
  title: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text },
  meta: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textSub },
  metaRow: { flexDirection: 'row' },
  metaWhere: { flexShrink: 1 },
  bar: { height: 3, borderRadius: 2, backgroundColor: T.glass, overflow: 'hidden', marginTop: 4 },
  barFill: { height: 3, borderRadius: 2, backgroundColor: T.main },
  leadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 2 },
  leadLeft: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  leadDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, alignItems: 'center', justifyContent: 'center' },
  leadDotText: { fontFamily: 'SUIT-Bold', fontSize: 9, color: T.text },
  leadDotImage: { width: 14, height: 14, borderRadius: 7 },
  lead: { flexShrink: 1, fontFamily: 'SUIT-Bold', fontSize: 12 },
  count: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.textSub },
  footer: { marginTop: 8, gap: 6 },
  stretch: { flexGrow: 1 },
  footerBottom: { marginTop: 'auto', paddingTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  badge: { paddingHorizontal: 9, height: 22, justifyContent: 'center', borderRadius: 11, maxWidth: '100%' },
  badgeSmall: { paddingHorizontal: 7, height: 18, borderRadius: 9 },
  badgeText: { fontFamily: 'SUIT-Bold', fontSize: 11 },
  badgeTextSmall: { fontSize: 10 },
  btn: { height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: 'transparent' },
  btnPrimary: { backgroundColor: T.electric },
  btnDark: { backgroundColor: T.glass, borderColor: T.glassBorder },
  btnDanger: { backgroundColor: T.warnSoft, borderColor: T.warnBorder },
  btnOff: { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.08)' },
  btnText: { fontFamily: 'SUIT-Bold', fontSize: 13 },
  btnTextLight: { color: T.onElectric },
  btnTextMuted: { color: T.text },
  btnTextDanger: { color: T.warnText },
  btnTextOff: { color: T.textMute },
  avatarImage: { backgroundColor: T.glass },
  avatarEmpty: { backgroundColor: T.glass, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontFamily: 'SUIT-Bold', color: T.text },
  avatarBadge: { position: 'absolute', bottom: -3, right: -3, borderWidth: 1.5, borderColor: T.bg, borderRadius: 10 },
  emptyArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 60 },
  // 툴바 로고와 같은 글꼴 · 자간 (SUIT-Regular, 20pt에 자간 4), 크게
  logo: { fontFamily: 'SUIT-Regular', fontSize: 34, letterSpacing: 34 * (4 / 20), color: T.text },
  logoAccent: { color: T.main },
  emptyMessage: { fontFamily: 'SUIT-SemiBold', fontSize: 15, color: T.textSub, textAlign: 'center' },
});
