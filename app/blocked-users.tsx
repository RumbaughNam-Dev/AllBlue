import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import LevelBadge from '@/components/LevelBadge';
import Spinner from '@/components/Spinner';
import { api } from '@/services/api';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import { Ionicons } from '@expo/vector-icons';

const T = Colors.tide;

type BlockedUser = {
  userId: string;
  nickname: string;
  name?: string;
  level?: string | number | null; badgeLevel?: string | number | null;
  memo?: string;
  phone?: string;
  email?: string;
};

function maskPhone(p?: string): string {
  if (!p) return '';
  const d = p.replace(/\D/g, '');
  if (d.length === 11) return `${d.slice(0, 3)}-****-${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-***-${d.slice(6)}`;
  return p;
}

function maskEmail(e?: string): string {
  if (!e) return '';
  const [local, domain] = e.split('@');
  if (!domain) return e;
  const masked = local.length <= 2 ? local : local.slice(0, 2) + '***';
  return `${masked}@${domain}`;
}

export default function BlockedUsersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [users, setUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = () => {
    api.getBlockedUsers()
      .then((res) => setUsers(res.users ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleUnblock = (user: BlockedUser) => {
    Alert.alert('차단 해제', `${user.nickname}님의 차단을 해제할까요?`, [
      { text: '취소' },
      { text: '해제', onPress: async () => {
        try {
          await api.unblockUser(user.userId);
          setUsers((prev) => prev.filter((u) => u.userId !== user.userId));
        } catch {
          Alert.alert('오류', '차단 해제에 실패했습니다.');
        }
      }},
    ]);
  };

  const getSubText = (user: BlockedUser): string => {
    if (user.memo) return user.memo;
    if (user.phone) return maskPhone(user.phone);
    if (user.email) return maskEmail(user.email);
    return '';
  };

  const renderItem = ({ item }: { item: BlockedUser }) => (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: T.cardStrong }]}
      onPress={() => handleUnblock(item)}
    >
      <View style={styles.cardInfo}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>
            {item.nickname}{item.name ? ` (${item.name})` : ''}
          </Text>
          <LevelBadge level={item.badgeLevel ?? item.level} size={18} />
        </View>
        {getSubText(item) ? (
          <Text style={styles.sub} numberOfLines={1}>{getSubText(item)}</Text>
        ) : null}
      </View>
      <View style={styles.unblockPill}>
        <Text style={styles.unblockText}>해제</Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <StripBackSlot size={40}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle size={40}>
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>차단 관리</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.userId}
          renderItem={renderItem}
          ListEmptyComponent={
            <View style={styles.emptyArea}>
              <Text style={styles.emptyText}>차단한 유저가 없습니다.</Text>
            </View>
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    height: 52, paddingHorizontal: 20,
  },
  backButton: { width: 40, height: 40 },
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder,
    borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 10,
  },
  cardInfo: { flex: 1 },
  nameRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4,
  },
  name: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text },
  sub: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub },
  unblockPill: {
    height: 34, paddingHorizontal: 14, borderRadius: 17, marginLeft: 12,
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
    alignItems: 'center', justifyContent: 'center',
  },
  unblockText: {
    fontFamily: 'SUIT-Bold', fontSize: 13, color: T.text,
  },
  emptyArea: { alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute },
});
