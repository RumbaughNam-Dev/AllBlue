import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Pressable, Alert,
  KeyboardAvoidingView, Platform, ActivityIndicator,
  ScrollView, Image, useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import Colors from '@/constants/Colors';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';
import { UploadProgressPopup, useUploadProgress } from '@/components/UploadProgress';
import GlassCircle from '@/components/GlassCircle';
import { TideButton } from '@/components/tide';
import StripBackSlot from '@/components/StripBackSlot';


const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const T = Colors.tide;

type Attachment = {
  uri: string;
  name: string;
  type: string;
  size?: number;
};

export default function InquiryWriteScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { height: windowHeight } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [saving, setSaving] = useState(false);
  const uploads = useUploadProgress();

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('권한 필요', '사진 라이브러리 접근 권한이 필요합니다.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || !result.assets || !result.assets[0]) return;

    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_FILE_SIZE) {
      Alert.alert('알림', '파일 크기는 10MB까지 가능합니다.');
      return;
    }
    const filename = asset.fileName || asset.uri.split('/').pop() || 'image.jpg';
    const ext = filename.split('.').pop()?.toLowerCase() || 'jpg';
    setAttachment({ uri: asset.uri, name: filename, type: `image/${ext}`, size: asset.fileSize });
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets || !result.assets[0]) return;

    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_FILE_SIZE) {
      Alert.alert('알림', '파일 크기는 10MB까지 가능합니다.');
      return;
    }
    setAttachment({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || 'application/octet-stream',
      size: asset.size,
    });
  };

  const removeAttachment = () => setAttachment(null);

  const showAttachMenu = () => {
    Alert.alert('파일 첨부', '첨부 방법을 선택해주세요.', [
      { text: '사진 선택', onPress: pickImage },
      { text: '파일 선택', onPress: pickDocument },
      { text: '취소', style: 'cancel' },
    ]);
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('알림', '제목을 입력해주세요.');
      return;
    }
    if (!content.trim()) {
      Alert.alert('알림', '내용을 입력해주세요.');
      return;
    }
    setSaving(true);
    try {
      const [t, c] = [title.trim(), content.trim()];
      // 첨부가 있으면 글과 함께 한 번에 올림 (진행 막대)
      if (attachment) {
        await uploads.run([{ label: attachment.name, uri: attachment.uri, kind: isImage(attachment.type) ? 'image' : 'file', mimeType: attachment.type }],
          (_file, onProgress) => api.createInquiry(t, c, attachment, onProgress));
      } else {
        await api.createInquiry(t, c);
      }
      Alert.alert('알림', '문의가 등록되었습니다.', [
        { text: '확인', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      if (!e._handled) Alert.alert('오류', '문의 등록에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const isImage = (type: string) => type.startsWith('image/');

  const formatSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  };

  const headerHeight = 52 + insets.top;
  const bottomHeight = 78 + insets.bottom;
  const availableHeight = windowHeight - headerHeight - bottomHeight;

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
        <Text style={styles.headerTitle}>문의 작성</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.scrollContent, { minHeight: availableHeight }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          bounces={false}
        >
          <Text style={styles.label}>제목</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="제목을 입력해주세요"
            placeholderTextColor={T.placeholder}
            maxLength={100}
          />

          <Text style={styles.label}>내용</Text>
          <TextInput
            style={[styles.textArea, { minHeight: 120 }]}
            value={content}
            onChangeText={setContent}
            placeholder="문의 내용을 입력해주세요"
            placeholderTextColor={T.placeholder}
            multiline
            textAlignVertical="top"
            maxLength={2000}
          />

          <View style={styles.attachSection}>
            <Text style={styles.label}>첨부파일</Text>

            {attachment ? (
              <View style={styles.attachItem}>
                {isImage(attachment.type) ? (
                  <Image source={{ uri: attachment.uri }} style={styles.attachThumb} />
                ) : (
                  <View style={styles.attachFileIcon}>
                    <Text style={styles.attachFileIconText}>F</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.attachName} numberOfLines={1}>{attachment.name}</Text>
                  {attachment.size ? <Text style={styles.attachSize}>{formatSize(attachment.size)}</Text> : null}
                </View>
                <Pressable
                  onPress={removeAttachment}
                  style={({ pressed }) => [styles.attachRemove, pressed && { opacity: 0.6 }]}
                >
                  <Text style={styles.attachRemoveText}>X</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={({ pressed }) => [styles.attachButton, pressed && { opacity: 0.7 }]}
                onPress={showAttachMenu}
              >
                <Text style={styles.attachButtonIcon}>+</Text>
                <Text style={styles.attachButtonText}>사진 또는 파일 첨부 (최대 10MB)</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>

        <View style={styles.bottomArea}>
          <TideButton label="등록" variant="main" size="lg" onPress={handleSubmit} busy={saving} />
        </View>
      </KeyboardAvoidingView>
      <UploadProgressPopup {...uploads.popup} />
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
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  label: {
    fontFamily: 'SUIT-SemiBold', fontSize: 14, color: T.textSub,
    marginBottom: 8, marginTop: 12,
  },
  input: {
    fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text,
    backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  textArea: {
    fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text,
    backgroundColor: T.input, borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 16,
    borderWidth: 1, borderColor: T.inputBorder,
    flex: 1,
  },
  attachSection: { marginTop: 16 },
  attachButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'transparent', borderRadius: 26, minHeight: 52,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', borderStyle: 'dashed',
    paddingVertical: 14, gap: 8,
  },
  attachButtonIcon: {
    fontFamily: 'SUIT-Bold', fontSize: 20, color: T.textMute,
  },
  attachButtonText: {
    fontFamily: 'SUIT-SemiBold', fontSize: 14, color: T.textMute,
  },
  attachItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18,
    paddingHorizontal: 12, paddingVertical: 10, gap: 10,
  },
  attachThumb: { width: 44, height: 44, borderRadius: 12 },
  attachFileIcon: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: T.glass,
    alignItems: 'center', justifyContent: 'center',
  },
  attachFileIconText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.textMute },
  attachName: {
    fontFamily: 'SUIT-Regular', fontSize: 13, color: T.text,
  },
  attachSize: {
    fontFamily: 'SUIT-Regular', fontSize: 11, color: T.textMute, marginTop: 2,
  },
  attachRemove: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: T.glass,
    alignItems: 'center', justifyContent: 'center',
  },
  attachRemoveText: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.textSub },
  bottomArea: { paddingHorizontal: 20, paddingVertical: 12 },
});
