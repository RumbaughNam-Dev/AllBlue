import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { Ionicons } from '@expo/vector-icons';
import Spinner from '@/components/Spinner';
import { api } from '@/services/api';
import GlassCircle from '@/components/GlassCircle';
import { TideButton } from '@/components/tide';
import StripBackSlot from '@/components/StripBackSlot';


const T = Colors.tide;

type Inquiry = {
  id: number;
  title: string;
  content: string;
  status: 'PENDING' | 'ANSWERED';
  createdAt: string;
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export default function InquiryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      api.getInquiries()
        .then((res) => setInquiries(res.inquiries ?? []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, [])
  );

  const renderItem = ({ item }: { item: Inquiry }) => (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: T.cardStrong }]}
      onPress={() => router.push({ pathname: '/inquiry-detail', params: { id: String(item.id) } })}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.statusBadge, item.status === 'ANSWERED' ? styles.statusAnswered : styles.statusPending]}>
          <Text style={[styles.statusText, item.status === 'ANSWERED' ? styles.statusTextAnswered : styles.statusTextPending]}>
            {item.status === 'ANSWERED' ? '답변완료' : '답변대기'}
          </Text>
        </View>
        <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
      </View>
      <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.content} numberOfLines={1}>{item.content}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <StripBackSlot size={40}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle size={40} fallbackStyle={styles.backCircle}>
              <Ionicons name="chevron-back" size={20} color="white" />
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>문의하기</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : (
        <FlatList
          data={inquiries}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          ListEmptyComponent={
            <View style={styles.emptyArea}>
              <Text style={styles.emptyText}>문의 내역이 없습니다.</Text>
            </View>
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <View style={styles.bottomArea}>
        <TideButton label="문의하기" variant="main" size="lg" onPress={() => router.push('/inquiry-write')} />
      </View>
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
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 80 },
  card: {
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder,
    borderRadius: 18, padding: 16, marginBottom: 10,
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 8,
  },
  statusBadge: { paddingHorizontal: 9, height: 22, borderRadius: 11, justifyContent: 'center' },
  statusPending: { backgroundColor: T.warnSoft },
  statusAnswered: { backgroundColor: T.mainSoft },
  statusText: { fontFamily: 'SUIT-Bold', fontSize: 11 },
  statusTextPending: { color: T.warnText },
  statusTextAnswered: { color: T.main },
  date: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute },
  title: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text, marginBottom: 4 },
  content: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textMute },
  emptyArea: { alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textMute },
  bottomArea: { paddingHorizontal: 20, paddingVertical: 12 },
});
