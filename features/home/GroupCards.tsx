import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, type CloseFriend } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { useAppRouter } from '@/features/split/SplitPane';
import { TideCard } from '@/components/tide';

const T = Colors.tide;
const MAX_GROUPS = 3; // 홈에는 그룹 3개까지 (더 많으면 친구 탭에서)
const MAX_MEMBERS = 6; // 한 줄 6칸, 넘치면 마지막 칸이 '+N'
const DOT_COLORS = ['#2C6E8F', '#5E3FF1', '#0E8F86', '#8F4A7A', '#7A6A2C'];

type GroupCard = { id: number; name: string; memberCount: number; members: CloseFriend[] };

// 홈 맨 아래 그룹 카드 (시안 '물 NUDIVERS' 카드, 2026-12-18): 친구 탭에서 만든 내 그룹마다 한 장.
//   그룹 이름 + 멤버 동그라미(프로필 사진, 없으면 첫 글자)와 닉네임. 멤버를 누르면 프로필,
//   오른쪽 위 캡슐을 누르면 친구 탭의 그 그룹으로. 그룹이 없거나 멤버가 없는 그룹은 카드 없음.
export default function GroupCards() {
  const [groups, setGroups] = useState<GroupCard[]>([]);
  const { user } = useAuth();
  const orderKey = user?.id ? `friend-group-order:${user.id}` : undefined; // 친구 탭 '순서 편집'과 같은 순서

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      try {
        const [res, saved] = await Promise.all([api.getFriendGroups(), orderKey ? AsyncStorage.getItem(orderKey).catch(() => null) : null]);
        let order: number[] = [];
        try { const ids = JSON.parse(saved ?? '[]'); if (Array.isArray(ids)) order = ids; } catch {}
        const rank = (id: number) => { const i = order.indexOf(id); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
        const list = [...(res.groups ?? [])].sort((a, b) => rank(a.id) - rank(b.id)).filter((g) => g.memberCount > 0).slice(0, MAX_GROUPS);
        const cards = await Promise.all(list.map(async (g) => {
          try {
            const members = (await api.getFriendGroupMembers(g.id)).members ?? [];
            return { ...g, memberCount: Math.max(g.memberCount, members.length), members };
          } catch {
            return null;
          }
        }));
        if (active) setGroups(cards.filter((c): c is GroupCard => !!c && c.members.length > 0));
      } catch {
        // 못 불러오면 이전 카드 그대로 (처음이면 카드 없음)
      }
    })();
    return () => { active = false; };
  }, [orderKey]));

  if (!groups.length) return null;
  return <>{groups.map((g) => <GroupCardView key={g.id} group={g} />)}</>;
}

function GroupCardView({ group }: { group: GroupCard }) {
  const appRouter = useAppRouter();
  const overflow = group.memberCount > MAX_MEMBERS;
  const shown = group.members.slice(0, overflow ? MAX_MEMBERS - 1 : MAX_MEMBERS);
  const openGroup = () => router.navigate({ pathname: '/c', params: { group: String(group.id) } });
  return (
    <TideCard style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>{group.name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${group.name} 그룹 멤버 ${group.memberCount}명, 친구 탭에서 보기`}
          onPress={openGroup} hitSlop={6}
          style={({ pressed }) => [styles.more, pressed && { backgroundColor: T.glassPressed }]}>
          <Text style={styles.moreText}>멤버 {group.memberCount}명</Text>
          <Ionicons name="chevron-forward" size={13} color={T.text} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {shown.map((m, i) => (
          <Pressable key={m.userId} accessibilityRole="button" accessibilityLabel={`${m.nickname} 프로필`}
            onPress={() => appRouter.push({ pathname: '/profile-view', params: { userId: m.userId } })}
            style={({ pressed }) => [styles.member, pressed && { opacity: 0.6 }]}>
            <MemberDot member={m} index={i} />
            <Text style={styles.name} numberOfLines={1}>{m.nickname}</Text>
          </Pressable>
        ))}
        {overflow && (
          <Pressable accessibilityRole="button" accessibilityLabel={`그 밖의 멤버 ${group.memberCount - shown.length}명`} onPress={openGroup}
            style={({ pressed }) => [styles.member, pressed && { opacity: 0.6 }]}>
            <View style={[styles.dot, styles.moreDot]}>
              <Text style={styles.moreDotText}>+{group.memberCount - shown.length}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>더 보기</Text>
          </Pressable>
        )}
      </View>
    </TideCard>
  );
}

function MemberDot({ member, index }: { member: CloseFriend; index: number }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = member.profileImage && failedImage !== member.profileImage ? member.profileImage : null;
  return (
    <View style={[styles.dot, { backgroundColor: DOT_COLORS[index % DOT_COLORS.length] }]}>
      {image ? (
        <Image source={{ uri: image }} style={styles.dotImage} onError={() => setFailedImage(image)} />
      ) : (
        <Text style={styles.dotText}>{member.nickname.charAt(0)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 10, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text },
  more: {
    flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 12, height: 32, borderRadius: 16,
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  moreText: { fontFamily: 'SUIT-SemiBold', fontSize: 12, color: T.text },
  row: { flexDirection: 'row', marginTop: 14 },
  member: { width: `${100 / MAX_MEMBERS}%`, alignItems: 'center' },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  dotImage: { width: 44, height: 44 },
  dotText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: 'white' },
  moreDot: { backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  moreDotText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.text },
  name: { fontFamily: 'SUIT-Regular', fontSize: 11, color: T.textSub, marginTop: 6, maxWidth: '92%' },
});
