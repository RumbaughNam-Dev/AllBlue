import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Alert, Image, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { api, Organization } from '@/services/api';
import Spinner from '@/components/Spinner';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import { Ionicons } from '@expo/vector-icons';
import { TideButton } from '@/components/tide';

const T = Colors.tide;

export default function OrganizationManageScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = () => {
    api.getPendingOrganizations()
      .then((res) => setOrganizations(res.organizations ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const handleApprove = (org: Organization) => {
    Alert.alert('승인', `"${org.name}" 단체를 승인하시겠습니까?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '승인', onPress: async () => {
          try {
            await api.approveOrganization(org.id);
            setOrganizations((prev) => prev.filter((o) => o.id !== org.id));
          } catch {
            Alert.alert('오류', '승인 처리에 실패했습니다.');
          }
        },
      },
    ]);
  };

  const handleReject = (org: Organization) => {
    Alert.alert('반려', `"${org.name}" 단체를 반려하시겠습니까?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '반려', style: 'destructive', onPress: async () => {
          try {
            await api.rejectOrganization(org.id);
            setOrganizations((prev) => prev.filter((o) => o.id !== org.id));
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
        <Text style={styles.headerTitle}>단체 등록처리</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : organizations.length === 0 ? (
        <View style={styles.loadingArea}>
          <Text style={styles.emptyText}>등록요청된 단체가 없습니다.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {organizations.map((org) => (
            <View key={org.id} style={styles.card}>
              <View style={styles.cardTop}>
                {org.logo ? (
                  <Image source={{ uri: org.logo }} style={styles.logo} />
                ) : (
                  <View style={[styles.logo, styles.logoEmpty]}>
                    <Text style={styles.logoEmptyText}>로고</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.orgName}>{org.name}</Text>
                  <Text style={styles.orgSub}>대표: {org.representativeNickname ?? '-'}</Text>
                  {org.phone && <Text style={styles.orgSub}>{org.phone}</Text>}
                  {org.address && <Text style={styles.orgSub}>{org.address}</Text>}
                </View>
              </View>
              <View style={styles.cardActions}>
                <TideButton label="반려" variant="warn" size="md" style={styles.flex1} onPress={() => handleReject(org)} />
                <TideButton label="승인" variant="main" size="md" style={styles.flex1} onPress={() => handleApprove(org)} />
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
  emptyText: {
    fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute,
  },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  card: {
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 22,
    padding: 18, marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', gap: 14, marginBottom: 16 },
  logo: { width: 52, height: 52, borderRadius: 14, overflow: 'hidden' },
  logoEmpty: {
    backgroundColor: T.glass,
    alignItems: 'center', justifyContent: 'center',
  },
  logoEmptyText: { fontFamily: 'SUIT-Regular', fontSize: 10, color: T.textMute },
  orgName: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text, marginBottom: 4 },
  orgSub: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub, marginTop: 1 },
  cardActions: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
});
