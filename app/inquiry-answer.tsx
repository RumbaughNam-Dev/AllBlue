import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Pressable, Alert,
  KeyboardAvoidingView, Platform, ActivityIndicator,
  ScrollView, Linking, Keyboard,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import Spinner from '@/components/Spinner';
import { api } from '@/services/api';
import GlassBackground, { glassClear } from '@/components/GlassBackground';
import { TideButton } from '@/components/tide';
import { Ionicons } from '@expo/vector-icons';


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

export default function InquiryAnswerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [inquiry, setInquiry] = useState<InquiryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [answer, setAnswer] = useState('');
  const [saving, setSaving] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.getInquiryDetail(Number(id))
      .then((res) => {
        setInquiry(res.inquiry);
        if (res.inquiry.answer) setAnswer(res.inquiry.answer);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async () => {
    if (!answer.trim()) {
      Alert.alert('알림', '답변을 입력해주세요.');
      return;
    }
    setSaving(true);
    try {
      await api.answerInquiry(Number(id), answer.trim());
      Alert.alert('알림', '답변이 저장되었습니다.', [
        { text: '확인', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      if (!e._handled) Alert.alert('오류', '답변 저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    if (!inquiry?.attachment) return;
    try {
      await Linking.openURL(inquiry.attachment.fileUrl);
    } catch {
      Alert.alert('오류', '파일을 열 수 없습니다.');
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar style="light" />
        <View style={styles.loadingArea}><Spinner /></View>
      </View>
    );
  }

  if (!inquiry) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <View style={{ width: 40 }} />
          <Text style={styles.headerTitle}>답변하기</Text>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.closeButton, glassClear, pressed && { opacity: 0.6 }]}>
            <GlassBackground radius={20} interactive />
            <View style={styles.closeCircle}>
              <Ionicons name="close" size={20} color="white" />
            </View>
          </Pressable>
        </View>
        <View style={styles.loadingArea}>
          <Text style={styles.emptyText}>문의를 찾을 수 없습니다.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <View style={{ width: 40 }} />
        <Text style={styles.headerTitle}>답변하기</Text>
        <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.closeButton, glassClear, pressed && { opacity: 0.6 }]}>
          <GlassBackground radius={20} interactive />
          <View style={styles.closeCircle}>
            <Ionicons name="close" size={20} color="white" />
          </View>
        </Pressable>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          bounces={false}
        >
          {/* 상단 50%: 답변 입력 */}
          <View style={styles.topHalf}>
            <Text style={styles.sectionLabel}>답변 내용</Text>
            <TextInput
              style={styles.answerInput}
              value={answer}
              onChangeText={setAnswer}
              placeholder="답변을 입력해주세요"
              placeholderTextColor={T.placeholder}
              multiline
              textAlignVertical="top"
              maxLength={5000}
            />
          </View>

          {/* 문의 내용 보기 토글 */}
          <View style={styles.toggleRow}>
            <Pressable
              onPress={() => setShowOriginal(!showOriginal)}
              style={({ pressed }) => [pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.toggleText}>
                {showOriginal ? '문의 내용 닫기' : '문의 내용 보기'}
                {' '}{showOriginal ? '▲' : '▼'}
              </Text>
            </Pressable>
            <Text style={styles.dateText}>{formatDateTime(inquiry.createdAt)}</Text>
          </View>

          {/* 하단 50%: 문의 원문 */}
          {showOriginal && (
            <View style={styles.bottomHalf}>
              <Text style={styles.originalTitle}>{inquiry.title}</Text>
              <View style={styles.divider} />
              <Text style={styles.originalContent}>{inquiry.content}</Text>

              {inquiry.attachment && (
                <Pressable
                  style={({ pressed }) => [styles.fileDownload, pressed && { backgroundColor: T.cardStrong }]}
                  onPress={handleDownload}
                >
                  <View style={styles.fileIcon}>
                    <Text style={styles.fileIconText}>
                      {inquiry.attachment.mimeType.startsWith('image/') ? 'IMG' : 'F'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fileName} numberOfLines={1}>{inquiry.attachment.fileName}</Text>
                    <Text style={styles.fileSize}>{formatSize(inquiry.attachment.fileSize)}</Text>
                  </View>
                  <Text style={styles.downloadText}>다운로드</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>

        {/* 하단 버튼 */}
        <View style={styles.bottomArea}>
          <TideButton label="답변 저장" variant="main" size="lg" onPress={handleSave} busy={saving} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    height: 52, paddingHorizontal: 20, marginTop: 20,
  },
  closeButton: { width: 40, height: 40, borderRadius: 20 },
  closeCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: glassClear ? 'transparent' : T.glass, borderWidth: 1, borderColor: glassClear ? 'transparent' : T.glassBorder,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute },

  topHalf: { flex: 1, paddingHorizontal: 20, paddingTop: 8 },
  sectionLabel: {
    fontFamily: 'SUIT-SemiBold', fontSize: 14, color: T.textSub,
    marginBottom: 8,
  },
  answerInput: {
    flex: 1,
    fontFamily: 'SUIT-Regular', fontSize: 15, color: T.text,
    backgroundColor: T.input, borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 16,
    borderWidth: 1, borderColor: T.inputBorder,
  },

  toggleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: T.divider,
  },
  toggleText: {
    fontFamily: 'SUIT-Bold', fontSize: 14, color: T.electricText,
  },
  dateText: {
    fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute,
  },

  bottomHalf: {
    flex: 1, paddingHorizontal: 20,
    borderTopWidth: 1, borderTopColor: T.divider,
    paddingTop: 12,
  },
  originalTitle: {
    fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text,
    marginBottom: 4,
  },
  divider: { height: 1, backgroundColor: T.divider, marginVertical: 10 },
  originalContent: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textSub,
    lineHeight: 22,
  },
  fileDownload: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 12, gap: 10,
    marginTop: 12,
  },
  fileIcon: {
    width: 36, height: 36, borderRadius: 12,
    backgroundColor: T.glass,
    alignItems: 'center', justifyContent: 'center',
  },
  fileIconText: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.textMute },
  fileName: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.text },
  fileSize: { fontFamily: 'SUIT-Regular', fontSize: 11, color: T.textMute, marginTop: 2 },
  downloadText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.electricText },

  bottomArea: { paddingHorizontal: 20, paddingVertical: 12 },
});
