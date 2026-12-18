import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, Alert, LayoutAnimation } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { api, type CloseFriend } from '@/services/api';
import { useAppRouter } from '@/features/split/SplitPane';
import LevelBadge from '@/components/LevelBadge';
import type { FriendGroup } from './useFriends';

const T = Colors.tide;
const DOT_COLORS = ['#2C6E8F', '#5E3FF1', '#0E8F86', '#8F4A7A', '#7A6A2C'];

type Me = { userId?: string; nickname?: string; profileImage?: string | null; level?: string | number | null };
type Person = { userId: string; nickname: string; name?: string | null; profileImage?: string | null; level?: string | number | null; isMe?: boolean };

const byName = (a: { nickname: string }, b: { nickname: string }) => a.nickname.localeCompare(b.nickname, 'ko');

// 친구 탭 '그룹' (TIDE 시안 친구 화면, 2026-12-18 사용자):
//   접힌 줄 = 그룹 이름 + 오른쪽에 만든 사람(나) · 가나다순 멤버 2명 사진 + '+N'. 누르면 펼쳐서 시안처럼 3칸 카드.
//   그룹이 하나면 처음부터 펼침, 둘 이상이면 접힘. 순서는 '순서 편집'으로 바꾸고 이 기기에 저장 (친한친구 고정 순서와 같은 방식).
//   그룹 이름을 길게 누르면 이름 수정 · 삭제, 멤버 카드를 길게 누르면 그룹에서 빼기.
export default function FriendGroups({ groups, me, focusGroupId, onAdd, onRename, onChanged }: {
  groups: FriendGroup[];
  me: Me;
  focusGroupId?: { id: number } | null; // 홈 그룹 카드에서 열면 그 그룹을 펼침
  onAdd: () => void;
  onRename: (group: FriendGroup) => void;
  onChanged: () => void;
}) {
  const orderKey = me.userId ? `friend-group-order:${me.userId}` : undefined;
  const [order, setOrder] = useState<number[]>([]);
  const [members, setMembers] = useState<Record<number, CloseFriend[]>>({});
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (!orderKey) return;
    AsyncStorage.getItem(orderKey).then((saved) => {
      try { const ids = JSON.parse(saved ?? '[]'); if (Array.isArray(ids)) setOrder(ids.filter((n) => Number.isSafeInteger(n))); } catch {}
    }).catch(() => {});
  }, [orderKey]);

  // 저장한 순서대로, 새 그룹은 뒤에
  const sorted = useMemo(() => {
    const rank = (id: number) => { const i = order.indexOf(id); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
    return [...groups].sort((a, b) => rank(a.id) - rank(b.id));
  }, [groups, order]);

  // 그룹 목록이 바뀔 때마다 멤버를 새로 (접힌 줄에도 사진이 필요)
  const groupKey = groups.map((g) => `${g.id}:${g.memberCount}`).join(',');
  useEffect(() => {
    let active = true;
    Promise.all(groups.map(async (g) => {
      try { return [g.id, (await api.getFriendGroupMembers(g.id)).members ?? []] as const; } catch { return null; }
    })).then((rows) => {
      if (!active) return;
      setMembers((prev) => {
        const next: Record<number, CloseFriend[]> = {};
        for (const g of groups) next[g.id] = prev[g.id] ?? [];
        for (const row of rows) if (row) next[row[0]] = row[1];
        return next;
      });
    });
    return () => { active = false; };
  }, [groupKey]);

  // 처음 그룹을 받았을 때: 하나면 펼침
  useEffect(() => {
    if (initialized.current || groups.length === 0) return;
    initialized.current = true;
    if (groups.length === 1) setExpanded(new Set([groups[0].id]));
  }, [groups]);

  useEffect(() => {
    if (focusGroupId) setExpanded((prev) => new Set(prev).add(focusGroupId.id));
  }, [focusGroupId]);

  const toggle = (id: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const move = (index: number, direction: -1 | 1) => {
    const ids = sorted.map((g) => g.id);
    const to = index + direction;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOrder(ids);
    if (orderKey) AsyncStorage.setItem(orderKey, JSON.stringify(ids)).catch(() => Alert.alert('저장 실패', '그룹 순서를 저장하지 못했습니다.'));
  };

  const groupMenu = (g: FriendGroup) => {
    Alert.alert(g.name, '', [
      { text: '그룹이름 수정', onPress: () => onRename(g) },
      { text: '그룹 삭제', style: 'destructive', onPress: () => {
        Alert.alert('확인', `"${g.name}" 그룹을 삭제할까요?`, [
          { text: '취소' },
          { text: '삭제', style: 'destructive', onPress: async () => {
            try { await api.deleteFriendGroup(g.id); onChanged(); } catch { Alert.alert('오류', '그룹 삭제에 실패했습니다.'); }
          } },
        ]);
      } },
      { text: '취소', style: 'cancel' },
    ]);
  };

  const removeMember = (g: FriendGroup, m: Person) => {
    Alert.alert(m.nickname, `"${g.name}" 그룹에서 뺄까요?`, [
      { text: '취소' },
      { text: '빼기', style: 'destructive', onPress: async () => {
        try {
          await api.removeFromFriendGroup(g.id, m.userId);
          setMembers((prev) => ({ ...prev, [g.id]: (prev[g.id] ?? []).filter((x) => x.userId !== m.userId) }));
          onChanged();
        } catch { Alert.alert('오류', '그룹에서 빼지 못했습니다.'); }
      } },
    ]);
  };

  const meAsPerson: Person = { userId: me.userId ?? 'me', nickname: me.nickname ?? '나', profileImage: me.profileImage, level: me.level, isMe: true };

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">그룹</Text>
        {sorted.length > 1 && (
          <Pressable accessibilityRole="button" onPress={() => setEditing((v) => !v)} hitSlop={6}
            style={({ pressed }) => [styles.headerButton, editing && styles.headerButtonOn, pressed && { opacity: 0.7 }]}>
            <Text style={[styles.headerButtonText, editing && { color: T.onMain }]}>{editing ? '완료' : '순서 편집'}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="그룹 추가" onPress={onAdd} hitSlop={6}
          style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.6 }]}>
          <Ionicons name="add" size={18} color={T.text} />
        </Pressable>
      </View>

      {sorted.length === 0 ? (
        <Text style={styles.empty}>그룹을 만들어 자주 함께하는 사람들을 모아 보세요.{'\n'}친구를 눌러 '내 그룹에 추가'로 넣을 수 있어요.</Text>
      ) : sorted.map((g, index) => {
        const list = [...(members[g.id] ?? [])].sort(byName);
        const people: Person[] = [meAsPerson, ...list];
        const open = expanded.has(g.id) && !editing;
        const rest = people.length - 3;
        return (
          <View key={g.id} style={[styles.group, open && styles.groupOpen]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
              accessibilityLabel={`${g.name} 그룹, ${people.length}명, ${open ? '접기' : '펼치기'}`}
              onPress={() => (editing ? undefined : toggle(g.id))} onLongPress={() => !editing && groupMenu(g)}
              style={({ pressed }) => [styles.row, pressed && !editing && { opacity: 0.7 }]}>
              <Text style={styles.groupName} numberOfLines={1}>{g.name}</Text>
              {editing ? (
                <View style={styles.moveButtons}>
                  <MoveButton icon="chevron-up" label={`${g.name} 위로`} disabled={index === 0} onPress={() => move(index, -1)} />
                  <MoveButton icon="chevron-down" label={`${g.name} 아래로`} disabled={index === sorted.length - 1} onPress={() => move(index, 1)} />
                </View>
              ) : (
                <>
                  <View style={styles.stack}>
                    {people.slice(0, 3).map((p, i) => <Dot key={p.userId} person={p} index={i} size={28} overlap={i > 0} />)}
                  </View>
                  {rest > 0 && <Text style={styles.rest}>+{rest}</Text>}
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={T.textMute} />
                </>
              )}
            </Pressable>
            {open && (
              <View style={styles.grid}>
                {people.map((p, i) => (
                  <MemberCard key={p.userId} person={p} index={i} group={g} onRemove={removeMember} />
                ))}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function MemberCard({ person: p, index, group, onRemove }: { person: Person; index: number; group: FriendGroup; onRemove: (g: FriendGroup, p: Person) => void }) {
  const router = useAppRouter();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={p.isMe ? '내 프로필' : `${p.nickname} 프로필`}
      onPress={() => (p.isMe ? router.push('/profile' as never) : router.push({ pathname: '/profile-view', params: { userId: p.userId } }))}
      onLongPress={p.isMe ? undefined : () => onRemove(group, p)}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: T.glassPressed }]}>
      <Dot person={p} index={index} size={56} />
      <Text style={styles.cardName} numberOfLines={1}>{p.nickname}</Text>
      <Text style={styles.cardSub} numberOfLines={1}>{p.isMe ? '그룹 만든 사람' : p.name && p.name !== p.nickname ? p.name : '멤버'}</Text>
      {p.level != null && p.level !== '' && <View style={styles.cardLevel}><LevelBadge level={p.level} size={16} /></View>}
    </Pressable>
  );
}

function Dot({ person, index, size, overlap = false }: { person: Person; index: number; size: number; overlap?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  const image = person.profileImage && failed !== person.profileImage ? person.profileImage : null;
  return (
    <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: DOT_COLORS[index % DOT_COLORS.length] },
      overlap && { marginLeft: -size * 0.3 }, size < 40 && styles.dotRing]}>
      {image ? (
        <Image source={{ uri: image }} style={{ width: '100%', height: '100%' }} onError={() => setFailed(image)} />
      ) : (
        <Text style={[styles.dotText, { fontSize: size * 0.38 }]}>{person.nickname.charAt(0)}</Text>
      )}
    </View>
  );
}

function MoveButton({ icon, label, disabled, onPress }: { icon: 'chevron-up' | 'chevron-down'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.move, disabled && { opacity: 0.3 }, pressed && { backgroundColor: T.glassPressed }]}>
      <Ionicons name={icon} size={18} color={T.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 22 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  title: { flex: 1, fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  headerButton: { height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  headerButtonOn: { backgroundColor: T.main, borderColor: T.main },
  headerButtonText: { fontFamily: 'SUIT-SemiBold', fontSize: 12, color: T.text },
  addButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.25)' },
  empty: { fontFamily: 'SUIT-Regular', fontSize: 13, lineHeight: 20, color: T.textMute, paddingVertical: 8 },
  group: { backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 20, marginBottom: 10, overflow: 'hidden' },
  groupOpen: { paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 58 },
  groupName: { flex: 1, fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text },
  stack: { flexDirection: 'row' },
  rest: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.textSub, minWidth: 26 },
  moveButtons: { flexDirection: 'row', gap: 6 },
  move: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 8 },
  card: {
    width: '31.5%', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: T.cardBorder,
  },
  cardName: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text, marginTop: 10, maxWidth: '100%' },
  cardSub: { fontFamily: 'SUIT-Regular', fontSize: 11, color: T.textSub, marginTop: 3, maxWidth: '100%' },
  cardLevel: { marginTop: 6 },
  dot: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  dotRing: { borderWidth: 2, borderColor: '#0B1016' },
  dotText: { fontFamily: 'SUIT-Bold', color: 'white' },
});
