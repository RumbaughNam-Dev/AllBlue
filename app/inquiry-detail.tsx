import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  Image, useWindowDimensions, Linking, Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { Ionicons } from '@expo/vector-icons';
import Spinner from '@/components/Spinner';
import { api } from '@/services/api';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';

const T = Colors.tide;

type AttachmentInfo = {
  id: number;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
};

type InquiryDetail = {
  id: number;
  title: string;
  content: string;
  status: 'PENDING' | 'ANSWERED';
  answer?: string;
  answeredAt?: string;
  createdAt: string;
  attachment?: AttachmentInfo;
};

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

export default function InquiryDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [inquiry, setInquiry] = useState<InquiryDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    api.getInquiryDetail(Number(id))
      .then((res) => setInquiry(res.inquiry))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const isImageAttachment = inquiry?.attachment?.mimeType?.startsWith('image/');

  const handleDownload = async () => {
    if (!inquiry?.attachment) return;
    try {
      await Linking.openURL(inquiry.attachment.fileUrl);
    } catch {
      Alert.alert('오류', '파일을 열 수 없습니다.');
    }
  };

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
        <Text style={styles.headerTitle}>문의 상세</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : inquiry ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* 사진 첨부: 상단 큰 이미지 */}
          {inquiry.attachment && isImageAttachment && (
            <Image
              source={{ uri: inquiry.attachment.fileUrl }}
              style={[styles.heroImage, { width: screenWidth - insets.left - insets.right, height: (screenWidth - insets.left - insets.right) * 0.65 }]}
              resizeMode="cover"
            />
          )}

          <View style={styles.scrollContent}>
            {/* 상태 + 날짜 */}
            <View style={styles.metaRow}>
              <View style={[styles.statusBadge, inquiry.status === 'ANSWERED' ? styles.statusAnswered : styles.statusPending]}>
                <Text style={[styles.statusText, inquiry.status === 'ANSWERED' ? styles.statusTextAnswered : styles.statusTextPending]}>
                  {inquiry.status === 'ANSWERED' ? '답변완료' : '답변대기'}
                </Text>
              </View>
              <Text style={styles.date}>{formatDateTime(inquiry.createdAt)}</Text>
            </View>

            {/* 제목 */}
            <Text style={styles.title}>{inquiry.title}</Text>

            <View style={styles.divider} />

            {/* 내용 */}
            <Text style={styles.content}>{inquiry.content}</Text>

            {/* 파일 첨부: 다운로드 버튼 */}
            {inquiry.attachment && !isImageAttachment && (
              <Pressable
                style={({ pressed }) => [styles.fileDownload, pressed && { backgroundColor: T.cardStrong }]}
                onPress={handleDownload}
              >
                <View style={styles.fileIcon}>
                  <Text style={styles.fileIconText}>F</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fileName} numberOfLines={1}>{inquiry.attachment.fileName}</Text>
                  <Text style={styles.fileSize}>{formatSize(inquiry.attachment.fileSize)}</Text>
                </View>
                <Text style={styles.downloadText}>다운로드</Text>
              </Pressable>
            )}

            {/* 답변 */}
            {inquiry.status === 'ANSWERED' && inquiry.answer && (
              <>
                <View style={styles.divider} />
                <View style={styles.answerSection}>
                  <View style={styles.answerHeader}>
                    <Text style={styles.answerLabel}>답변</Text>
                    {inquiry.answeredAt && (
                      <Text style={styles.answerDate}>{formatDateTime(inquiry.answeredAt)}</Text>
                    )}
                  </View>
                  <Text style={styles.answerContent}>{inquiry.answer}</Text>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      ) : (
        <View style={styles.loadingArea}>
          <Text style={styles.emptyText}>문의를 찾을 수 없습니다.</Text>
        </View>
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
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute },
  heroImage: { backgroundColor: T.card },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  metaRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 12,
  },
  statusBadge: { paddingHorizontal: 9, height: 22, borderRadius: 11, justifyContent: 'center' },
  statusPending: { backgroundColor: T.warnSoft },
  statusAnswered: { backgroundColor: T.mainSoft },
  statusText: { fontFamily: 'SUIT-Bold', fontSize: 11 },
  statusTextPending: { color: T.warnText },
  statusTextAnswered: { color: T.main },
  date: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute },
  title: { fontFamily: 'SUIT-Bold', fontSize: 26, lineHeight: 34, letterSpacing: -0.5, color: T.text, marginBottom: 4 },
  divider: { height: 1, backgroundColor: T.divider, marginVertical: 20 },
  content: {
    fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textSub,
    lineHeight: 24,
  },
  fileDownload: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 12, gap: 10,
    marginTop: 16,
  },
  fileIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: T.glass,
    alignItems: 'center', justifyContent: 'center',
  },
  fileIconText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.textMute },
  fileName: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.text },
  fileSize: { fontFamily: 'SUIT-Regular', fontSize: 11, color: T.textMute, marginTop: 2 },
  downloadText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.electricText },
  answerSection: {},
  answerHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 10,
  },
  answerLabel: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.main },
  answerDate: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute },
  answerContent: {
    fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textSub,
    lineHeight: 24,
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder,
    borderRadius: 22, padding: 18, overflow: 'hidden',
  },
});
