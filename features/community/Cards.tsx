import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CommunityCard, CommunityGreeting } from '@/services/api';
import { MentionText } from './mentions';
import { clockTime, Counts, styles as ui, timeAgo } from './ui';
import GradeFrame from '@/features/grade/GradeFrame';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Colors from '@/constants/Colors';

const T = Colors.tide;

// 사진 없는 에세이 카드 윗부분: 푸른 물빛 그라데이션 + 'essay'
function EssayWater({ width, height }: { width: number; height: number }) {
  return (
    <View style={[styles.essayImage, styles.essayWater, { height }]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="essayWater" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#0A6E7A" stopOpacity="0.9" />
            <Stop offset="0.6" stopColor="#123E7A" stopOpacity="0.75" />
            <Stop offset="1" stopColor="#05080C" stopOpacity="0.6" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill="url(#essayWater)" />
      </Svg>
      <Text style={styles.essayLabel}>essay</Text>
      <Ionicons name="book-outline" size={24} color="rgba(255,255,255,0.45)" />
    </View>
  );
}

// 에세이 카드 사진 칸: 폭 × 0.62 (가로로 긴 칸). 썸네일 입력 칸도 같은 비율
export const ESSAY_COVER_RATIO = 0.62;

// 에세이 카드: 대표 사진(따로 올린 썸네일 → 본문 첫 사진 → 첫 영상, 없으면 기본 그림) · 제목 · 강사 · 좋아요 수
//   사진 비율이 칸과 달라도 늘이거나 줄이지 않고 칸을 가득 채움 (남는 쪽은 잘림: 세로 사진이면 위아래가 잘림)
export function EssayCard({ post, onPress, width }: { post: CommunityCard; onPress: (post: CommunityCard) => void; width: number }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(post)} style={({ pressed }) => [ui.card, styles.essay, { width }, pressed && styles.pressed]}>
      {post.imageUrl ? <Image source={{ uri: post.imageUrl }} resizeMode="cover" style={[styles.essayImage, { height: width * ESSAY_COVER_RATIO }]} /> : (
        <EssayWater width={width} height={width * ESSAY_COVER_RATIO} />
      )}
      <View style={styles.essayText}>
        <Text style={styles.essayTitle} numberOfLines={2}>{post.title}</Text>
        <Text style={ui.meta} numberOfLines={1}>{post.author.nickname} · 좋아요 {post.likeCount}</Text>
      </View>
    </Pressable>
  );
}

// 자유게시판 줄: 제목 · 작성자 · 시간 · 좋아요 · 댓글 수, 사진이 있으면 오른쪽 작은 썸네일
export function FreeRow({ post, onPress }: { post: CommunityCard; onPress: (post: CommunityCard) => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(post)} style={({ pressed }) => [ui.card, styles.row, pressed && styles.pressed]}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>{post.title}</Text>
        {!!post.tags.length && <Text style={ui.tag} numberOfLines={1}>{post.tags.map(t => `#${t}`).join(' ')}</Text>}
        <View style={styles.rowMeta}>
          <Text style={ui.meta} numberOfLines={1}>{post.author.nickname} · {timeAgo(post.createdAt)}</Text>
          <Counts likeCount={post.likeCount} commentCount={post.commentCount} />
        </View>
      </View>
      {post.imageUrl && <Image source={{ uri: post.imageUrl }} style={styles.thumb} />}
    </Pressable>
  );
}

// 교육단체 홍보: 대표 이미지 위에 단체 이름과 제목
// 펼친 화면 자유게시판 (한 줄에 4개): 제목 두 줄 · 오른쪽 위 작은 사진, 태그, 맨 아래 작성자 · 시간 · 좋아요 · 댓글
export function FreeCell({ post, onPress }: { post: CommunityCard; onPress: (post: CommunityCard) => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(post)} style={({ pressed }) => [ui.card, styles.cell, pressed && styles.pressed]}>
      <View style={styles.cellTop}>
        <Text style={styles.cellTitle} numberOfLines={2}>{post.title}</Text>
        {post.imageUrl ? <Image source={{ uri: post.imageUrl }} style={styles.cellThumb} /> : null}
      </View>
      {!!post.tags.length && <Text style={ui.tag} numberOfLines={1}>{post.tags.map(t => `#${t}`).join(' ')}</Text>}
      <View style={styles.cellBottom}>
        <Text style={ui.meta} numberOfLines={1}>{post.author.nickname} · {timeAgo(post.createdAt)}</Text>
        <Counts likeCount={post.likeCount} commentCount={post.commentCount} />
      </View>
    </Pressable>
  );
}

export function PromoCard({ post, onPress, height, label }: { post: CommunityCard; onPress: (post: CommunityCard) => void; height: number; label?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${post.organization?.name ?? ''} 홍보, ${post.title}`} onPress={() => onPress(post)}
      style={({ pressed }) => [ui.card, styles.promo, { height }, pressed && { opacity: 0.85 }]}>
      {post.imageUrl && <Image source={{ uri: post.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
      <View style={styles.promoShade} />
      {!!label && <Text style={styles.promoLabel}>{label}</Text>}
      <View style={styles.promoText}>
        <Text style={styles.promoOrg} numberOfLines={1}>{post.organization?.name}</Text>
        <Text style={styles.promoTitle} numberOfLines={2}>{post.title}</Text>
      </View>
    </Pressable>
  );
}

// 인사 속 '@닉네임'(태그)은 푸른색. onOpenUser가 있으면 눌러서 그 사람 프로필 (커뮤니티 홈은 인사를 누르면 그 날 목록이라 색만)
export function GreetingRow({ greeting, onPress, onLongPress, onOpenUser, showTime = true }: {
  greeting: CommunityGreeting; onPress?: (g: CommunityGreeting) => void; onLongPress?: (g: CommunityGreeting) => void;
  onOpenUser?: (userId: string) => void; showTime?: boolean;
}) {
  return (
    <Pressable onPress={onPress && (() => onPress(greeting))} onLongPress={onLongPress && (() => onLongPress(greeting))} delayLongPress={350}
      accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [ui.card, styles.greeting, onPress && pressed && styles.pressed]}>
      <GradeFrame userId={greeting.author.userId} size={32}>
        {greeting.author.profileImage ? <Image source={{ uri: greeting.author.profileImage }} style={styles.greetingAvatar} /> : (
          <View style={[styles.greetingAvatar, styles.essayPlaceholder]}><Text style={styles.initial}>{greeting.author.nickname.charAt(0)}</Text></View>
        )}
      </GradeFrame>
      <View style={{ flex: 1 }}>
        <View style={styles.rowMeta}>
          <Text style={styles.greetingName} numberOfLines={1}>{greeting.author.nickname}</Text>
          {showTime && <Text style={ui.meta}>{clockTime(greeting.createdAt)}</Text>}
        </View>
        <MentionText text={greeting.content} mentions={greeting.mentions ?? []} style={styles.greetingText} onOpenUser={onOpenUser} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { backgroundColor: T.cardStrong },
  essay: { overflow: 'hidden', borderRadius: 22 },
  essayImage: { width: '100%' },
  essayWater: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  essayLabel: { position: 'absolute', top: 10, left: 12, fontFamily: 'SUIT-Bold', fontSize: 11, letterSpacing: 0.5, color: 'rgba(255,255,255,0.75)' },
  essayPlaceholder: { backgroundColor: T.cardStrong, alignItems: 'center', justifyContent: 'center' },
  essayText: { padding: 14, gap: 6 },
  essayTitle: { fontFamily: 'SUIT-Bold', fontSize: 15, lineHeight: 20, color: T.text, minHeight: 40 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  rowText: { flex: 1, gap: 5 },
  rowTitle: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text },
  rowMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  thumb: { width: 52, height: 52, borderRadius: 12 },
  // 한 줄에 같이 놓인 칸끼리 높이를 맞추고 작성자 줄은 맨 아래로
  cell: { flex: 1, padding: 14, gap: 6 },
  cellTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cellTitle: { flex: 1, fontFamily: 'SUIT-Bold', fontSize: 14, lineHeight: 19, color: T.text, minHeight: 38 },
  cellThumb: { width: 40, height: 40, borderRadius: 10 },
  cellBottom: { marginTop: 'auto', gap: 4 },
  promo: { overflow: 'hidden', justifyContent: 'flex-end', borderRadius: 22 },
  promoShade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(5,8,12,0.4)' },
  promoLabel: {
    position: 'absolute', top: 12, right: 12, fontFamily: 'SUIT-Bold', fontSize: 11, color: T.text,
    backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 11, paddingHorizontal: 9, paddingVertical: 4, overflow: 'hidden',
  },
  promoText: { padding: 18, gap: 2 },
  promoOrg: { fontFamily: 'SUIT-SemiBold', fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  promoTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  greetingAvatar: { width: 32, height: 32, borderRadius: 16 },
  greetingName: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text, flexShrink: 1 },
  initial: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.text },
  greetingText: { fontFamily: 'SUIT-Regular', fontSize: 14, lineHeight: 20, color: T.textSub, marginTop: 2 },
});
