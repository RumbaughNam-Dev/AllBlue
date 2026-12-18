import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';

const T = Colors.tide;

// 친구 탭 맨 위 '내 개인 기록' 카드 (TIDE 시안, 2026-12-18): 지금은 카드만. AIDA 자격 · PB · 대회 기록과 랭킹은 다음에 구현
export default function MyRecordCard({ me }: { me: { nickname?: string; profileImage?: string | null } | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  const image = me?.profileImage && failed !== me.profileImage ? me.profileImage : null;
  const open = () => Alert.alert('내 개인 기록', 'AIDA 자격 · PB · 대회 기록과 랭킹은 준비 중이에요.');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="내 개인 기록, 준비 중" onPress={open}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={styles.avatar}>
        {image ? <Image source={{ uri: image }} style={styles.image} onError={() => setFailed(image)} />
          : <Text style={styles.initial}>{me?.nickname?.charAt(0) ?? '나'}</Text>}
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>내 개인 기록</Text>
        <Text style={styles.sub} numberOfLines={1}>AIDA 자격 · PB · 대회 기록과 랭킹</Text>
      </View>
      <View style={styles.openButton}>
        <Text style={styles.openText}>열기</Text>
        <Ionicons name="chevron-forward" size={13} color="white" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingVertical: 16, paddingHorizontal: 16,
    borderRadius: 22, backgroundColor: 'rgba(94,63,241,0.28)', borderWidth: 1, borderColor: 'rgba(169,155,255,0.45)',
  },
  avatar: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: T.electric },
  image: { width: '100%', height: '100%' },
  initial: { fontFamily: 'SUIT-Bold', fontSize: 18, color: 'white' },
  texts: { flex: 1, minWidth: 0 },
  title: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text },
  sub: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textSub, marginTop: 3 },
  openButton: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: T.electric },
  openText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: 'white' },
});
