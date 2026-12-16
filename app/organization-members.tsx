import ProfileLink from '@/components/ProfileLink';
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Alert, Image, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { api, PendingMember } from '@/services/api';
import Spinner from '@/components/Spinner';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import GradeFrame from '@/features/grade/GradeFrame';
import { Ionicons } from '@expo/vector-icons';
import { TideButton } from '@/components/tide';

const T = Colors.tide;

export default function OrganizationMembersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [members, setMembers] = useState<PendingMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getPendingMembers()
      .then((res) => setMembers(res.members ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const maskPhone = (p?: string) => {
    if (!p) return '';
    const d = p.replace(/\D/g, '');
    if (d.length === 11) return `${d.slice(0, 3)}-****-${d.slice(7)}`;
    if (d.length === 10) return `${d.slice(0, 3)}-***-${d.slice(6)}`;
    return p;
  };

  const handleApprove = (member: PendingMember) => {
    Alert.alert('승인', `${member.nickname}님의 소속 등록을 승인하시겠습니까?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '승인', onPress: async () => {
          try {
            await api.approveMember(member.userId);
            setMembers((prev) => prev.filter((m) => m.userId !== member.userId));
          } catch {
            Alert.alert('오류', '승인 처리에 실패했습니다.');
          }
        },
      },
    ]);
  };

  const handleReject = (member: PendingMember) => {
    Alert.alert('반려', `${member.nickname}님의 소속 등록을 반려하시겠습니까?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '반려', style: 'destructive', onPress: async () => {
          try {
            await api.rejectMember(member.userId);
            setMembers((prev) => prev.filter((m) => m.userId !== member.userId));
          } catch {
            Alert.alert('오류', '반려 처리에 실패했습니다.');
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === 'ios' ? 10 : insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <StripBackSlot size={40}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle size={40}>
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>소속 등록요청 처리</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : members.length === 0 ? (
        <View style={styles.loadingArea}>
          <Text style={styles.emptyText}>소속 등록요청이 없습니다.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {members.map((member) => (
            <View key={member.userId} style={styles.card}>
              <View style={styles.cardTop}>
                <ProfileLink userId={member.userId} label={member.nickname}><GradeFrame userId={member.userId} size={44}>{member.profileImage ? (
                  <Image source={{ uri: member.profileImage }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarEmpty]}>
                    <Text style={styles.avatarText}>{member.nickname?.charAt(0) ?? '?'}</Text>
                  </View>
                )}</GradeFrame></ProfileLink>
                <View style={{ flex: 1 }}>
                  <ProfileLink userId={member.userId} label={member.nickname}><Text style={styles.memberName}>
                    {member.nickname}{member.name ? ` (${member.name})` : ''}
                  </Text></ProfileLink>
                  {member.phone && (
                    <Text style={styles.memberPhone}>{maskPhone(member.phone)}</Text>
                  )}
                </View>
              </View>
              <View style={styles.cardActions}>
                <TideButton label="반려" variant="warn" size="md" style={styles.flex1} onPress={() => handleReject(member)} />
                <TideButton label="승인" variant="main" size="md" style={styles.flex1} onPress={() => handleApprove(member)} />
              </View>
            </View>
          ))}
        </ScrollView>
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
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  card: {
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 22,
    padding: 18, marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', gap: 14, marginBottom: 16, alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  avatarEmpty: {
    backgroundColor: T.cardStrong,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.textSub },
  memberName: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text },
  memberPhone: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub, marginTop: 2 },
  cardActions: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
});
