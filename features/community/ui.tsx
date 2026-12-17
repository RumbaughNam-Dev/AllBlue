import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import GlassCircle from '@/components/GlassCircle';
import GlassChip from '@/components/GlassChip';
import ProfileAvatar from '@/components/ProfileAvatar';
import StripBackSlot from '@/components/StripBackSlot';
import { useAppRouter, useIsPaneRoot } from '@/features/split/SplitPane';
import type { CommunityAuthor, CommunityBoard } from '@/services/api';
import { useUserGrade } from '@/features/grade/store';

const T = Colors.tide;
import GradePill from '@/features/grade/GradePill';

export const BOARD_NAME: Record<CommunityBoard | 'GREETING', string> = {
  ESSAY: '에세이', FREE: '자유게시판', PROMO: '교육단체 홍보', GREETING: '출석인사',
};

// 서버 community-rules.ts와 같은 규칙 (보내기 전에 앱에서도 검사)
export const LIMITS = {
  titleMin: 2, titleMax: 40, freeContentMax: 2000, essayImageMax: 20, essayVideoMax: 10,
  promoImageMax: 10, tagMax: 10, tagLength: 20, commentMax: 500, greetingMax: 80, reportMemoMax: 200,
};

// 신고 사유 (11장)
export const REPORT_REASONS = [
  { code: 'SPAM', label: '스팸 · 홍보' },
  { code: 'ABUSE', label: '욕설 · 비하' },
  { code: 'OBSCENE', label: '음란 · 불쾌' },
  { code: 'ETC', label: '기타' },
];
export const reportReasonLabel = (code: string) => REPORT_REASONS.find(r => r.code === code)?.label ?? code;

// '방금 전' · '12분 전' · '3시간 전' · 일주일 안이면 '2일 전', 그 뒤로는 '11.02' (해가 다르면 '2025.11.02')
export function timeAgo(iso: string, now = new Date()) {
  const date = new Date(iso);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 60 / 24)}일 전`;
  const kst = new Date(date.getTime() + 9 * 3600_000).toISOString();
  const thisYear = new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 4);
  return kst.slice(0, 4) === thisYear ? `${kst.slice(5, 7)}.${kst.slice(8, 10)}` : `${kst.slice(0, 4)}.${kst.slice(5, 7)}.${kst.slice(8, 10)}`;
}

// 한국 시간 '09:12'
export const clockTime = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600_000).toISOString().slice(11, 16);

// left: 뒤로가기 바로 오른쪽에 둘 버튼 (예: 글쓰기). right: 오른쪽 끝 (예: 돋보기)
export function CommunityHeader({ title, left, right, onBack }: { title: string; left?: React.ReactNode; right?: React.ReactNode; onBack?: () => void }) {
  const router = useAppRouter();
  const paneRoot = useIsPaneRoot();
  return (
    <View style={styles.header}>
      <View style={[styles.headerSide, styles.headerLeft]}>
        {/* 왼쪽 버튼이 있으면 뒤로가기가 없거나(오른쪽 칸 첫 화면) 여백으로 옮겨질 때 그 자리를 비워 두지 않음 → 버튼이 왼쪽 끝에 붙음 */}
        {paneRoot ? (left ? null : <View style={styles.headerBack} />) : (
          <StripBackSlot size={44} collapse={!!left}>
            <Pressable accessibilityLabel="뒤로가기" onPress={onBack ?? (() => router.back())} style={styles.headerBack} hitSlop={8}>
              <GlassCircle size={40} fallbackStyle={styles.headerCircle}><Ionicons name="chevron-back" size={20} color="white" /></GlassCircle>
            </Pressable>
          </StripBackSlot>
        )}
        {left}
      </View>
      <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
      <View style={[styles.headerSide, styles.headerRight]}>{right}</View>
    </View>
  );
}

// electric: 보조 행동(글쓰기 등) → 일렉트릭 원
export function HeaderButton({ icon, label, onPress, electric }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; electric?: boolean }) {
  if (electric) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
        style={({ pressed }) => [styles.headerCircle, styles.headerCircleElectric, pressed && { backgroundColor: T.electricPressed }]}>
        <Ionicons name={icon} size={20} color={T.onElectric} />
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      <GlassCircle size={40} fallbackStyle={styles.headerCircle}><Ionicons name={icon} size={20} color="white" /></GlassCircle>
    </Pressable>
  );
}

export function TextHeaderButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} hitSlop={8}
      style={({ pressed }) => [styles.headerActionPill, pressed && { backgroundColor: T.mainPressed }]}>
      {disabled ? <ActivityIndicator size="small" color={T.onMain} /> : <Text style={styles.headerAction}>{label}</Text>}
    </Pressable>
  );
}

export function ActionChip({ icon, label, onPress, active }: { icon?: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      <GlassChip active={active} fallbackStyle={[styles.chipFallback, active && styles.chipActive]}>
        <View style={styles.chipContent}>
          {icon && <Ionicons name={icon} size={15} color={active ? T.onMain : T.text} />}
          <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
        </View>
      </GlassChip>
    </Pressable>
  );
}

export function AuthorLine({ author, meta, onPress, size = 'small' }: { author: CommunityAuthor; meta?: string; onPress?: () => void; size?: 'small' | 'large' }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={styles.authorLine}>
      {size === 'large' && <ProfileAvatar userId={author.userId} profileImage={author.profileImage} nickname={author.nickname} level={author.badgeLevel} />}
      <View style={{ flexShrink: 1 }}>
        <View style={styles.authorNameRow}>
          <Text style={styles.authorName} numberOfLines={1}>{author.nickname}</Text>
          {author.badgeLevel === '5' && <Text style={styles.instructorTag}>강사</Text>}
          {size === 'small' && <AuthorGrade userId={author.userId} />}
        </View>
        {!!meta && <Text style={styles.meta}>{meta}</Text>}
      </View>
    </Pressable>
  );
}

// 사진 없는 작성자 줄: 닉네임 옆에 활동 등급 '프린이 Lv 1' (사진이 있는 큰 줄은 사진 위에)
export function AuthorGrade({ userId }: { userId: string }) {
  const grade = useUserGrade(userId);
  return grade ? <GradePill grade={grade} size={9} /> : null;
}

export function LikeButton({ liked, count, onPress, small }: { liked: boolean; count: number; onPress: () => void; small?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={liked ? '좋아요 취소' : '좋아요'} accessibilityState={{ selected: liked }}
      onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.like, pressed && { opacity: 0.6 }]}>
      <Ionicons name={liked ? 'heart' : 'heart-outline'} size={small ? 14 : 20} color={liked ? T.warnText : T.textSub} />
      <Text style={[small ? styles.metaStrong : styles.likeText]}>{small ? count : `좋아요 ${count}`}</Text>
    </Pressable>
  );
}

export function Counts({ likeCount, commentCount, showComments = true }: { likeCount: number; commentCount: number; showComments?: boolean }) {
  return (
    <View style={styles.counts}>
      <Ionicons name="heart-outline" size={12} color={T.textMute} />
      <Text style={styles.meta}>{likeCount}</Text>
      {showComments && <>
        <Ionicons name="chatbubble-outline" size={12} color={T.textMute} style={{ marginLeft: 6 }} />
        <Text style={styles.meta}>{commentCount}</Text>
      </>}
    </View>
  );
}

export function CenterMessage({ message, onRetry, loading }: { message?: string; onRetry?: () => void; loading?: boolean }) {
  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={T.textMute} /></View>;
  return (
    <Pressable disabled={!onRetry} onPress={onRetry} style={styles.center}>
      <Text style={styles.emptyText}>{message}</Text>
      {onRetry && <Text style={styles.retry}>눌러서 다시 시도해 주세요</Text>}
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: T.bg },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  headerSide: { width: 84, height: 44, justifyContent: 'center' },
  headerRight: { alignItems: 'flex-end' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerBack: { width: 44, height: 44, justifyContent: 'center' },
  // 뒤로가기 · 머리 아이콘 원 (리퀴드 글래스가 없을 때)
  headerCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, alignItems: 'center', justifyContent: 'center' },
  headerCircleElectric: { backgroundColor: T.electric, borderColor: T.electric },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  // 머리 오른쪽 '등록' · '저장': 화면의 핵심 행동 → 작은 메인 캡슐
  headerActionPill: { height: 34, minWidth: 58, paddingHorizontal: 16, borderRadius: 17, backgroundColor: T.main, alignItems: 'center', justifyContent: 'center' },
  headerAction: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.onMain },
  chipFallback: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, justifyContent: 'center' },
  chipActive: { backgroundColor: T.main, borderColor: T.main },
  chipContent: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chipText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.text },
  chipTextActive: { color: T.onMain },
  authorLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorName: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text, flexShrink: 1 },
  instructorTag: { fontFamily: 'SUIT-Bold', fontSize: 11, color: T.main },
  meta: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute },
  metaStrong: { fontFamily: 'SUIT-SemiBold', fontSize: 12, color: T.textSub },
  like: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  likeText: { fontFamily: 'SUIT-SemiBold', fontSize: 15, color: T.text },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute, textAlign: 'center' },
  retry: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textFaint },
  // 글래스 목록 카드 (행 카드 radius 18)
  card: { backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18 },
  sectionTitle: { fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text },
  label: { fontFamily: 'SUIT-SemiBold', fontSize: 14, color: T.textSub, marginBottom: 8 },
  error: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.warnText, marginTop: 6 },
  // 한 줄 입력: 높이 52 캡슐 (여러 줄은 화면에서 radius 20으로 덮어씀)
  input: {
    backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder, borderRadius: 26, color: T.text, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14, fontFamily: 'SUIT-Regular', fontSize: 16, lineHeight: 22,
  },
  inputError: { borderColor: T.warn },
  primaryButton: { minHeight: 54, borderRadius: 27, backgroundColor: T.main, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primaryButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.onMain },
  secondaryButton: { minHeight: 54, borderRadius: 27, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  secondaryButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text },
  warnButton: { minHeight: 54, borderRadius: 27, backgroundColor: T.warnSoft, borderWidth: 1, borderColor: T.warnBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  warnButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.warnText },
  tag: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.electricText },
});
