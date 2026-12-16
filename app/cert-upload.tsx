import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, Image, Alert,
  Platform, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import Colors from '@/constants/Colors';
import { api } from '@/services/api';
import { UploadProgressPopup, useUploadProgress } from '@/components/UploadProgress';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import { Ionicons } from '@expo/vector-icons';
import { TideButton } from '@/components/tide';

const T = Colors.tide;

export default function CertUploadScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const uploads = useUploadProgress();
  const [rejectReason, setRejectReason] = useState<string | null>(null);

  React.useEffect(() => {
    api.getLastCertReject()
      .then((res) => {
        if (res.rejected) setRejectReason(res.reason ?? '사유 없음');
      })
      .catch(() => {});
  }, []);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('권한 필요', '사진 라이브러리 접근 권한이 필요합니다.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handleSubmit = async () => {
    if (!imageUri) {
      Alert.alert('알림', '자격증 사진을 선택해주세요.');
      return;
    }

    Alert.alert(
      '자격증 인증 요청',
      '업로드한 사진으로 자격증 인증을 요청합니다.\n진행하시겠어요?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '요청',
          onPress: async () => {
            try {
              setUploading(true);
              await uploads.run([{ label: '자격증 사진', uri: imageUri }], (file, onProgress) => api.uploadCertImage(file.uri, onProgress));
              Alert.alert(
                '요청 완료',
                '자격증 인증 요청이 접수되었습니다.\n관리자 확인 후 레벨이 변경됩니다.',
                [{ text: '확인', onPress: () => router.back() }],
              );
            } catch (e: any) {
              if (!e._handled) {
                Alert.alert('요청 실패', e.message ?? '잠시 후 다시 시도해주세요.');
              }
            } finally {
              setUploading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === 'ios' ? 10 : insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <StripBackSlot size={40}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle size={40}>
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>자격증 등록 요청</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* 제목과 아래 버튼 사이만 스크롤 */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Reject Notice */}
        {rejectReason && (
          <View style={styles.rejectBanner}>
            <View style={styles.rejectIcon}>
              <Ionicons name="alert" size={14} color={T.bg} />
            </View>
            <Text style={styles.rejectText}>
              지난 자격증 등록 요청 건은 <Text style={styles.rejectReason}>{rejectReason}</Text> 사유로 거절되었습니다.
            </Text>
          </View>
        )}

        {/* Title & Description */}
        <Text style={styles.title}>자격증 사진 업로드</Text>
        <Text style={styles.description}>QR코드가 잘 보이도록 업로드 해 주세요.</Text>

        {/* Image Area */}
        <Pressable onPress={pickImage} style={({ pressed }) => [styles.imageArea, pressed && { opacity: 0.8 }]}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="contain" />
          ) : (
            <View style={styles.placeholder}>
              <Ionicons name="add" size={36} color={T.textMute} />
              <Text style={styles.placeholderText}>사진 선택</Text>
            </View>
          )}
        </Pressable>

        {imageUri && (
          <Pressable onPress={pickImage} style={({ pressed }) => [pressed && { opacity: 0.6 }]}>
            <Text style={styles.changeText}>다른 사진 선택</Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.bottomArea}>
        <TideButton label="인증 요청" variant="main" onPress={handleSubmit} busy={uploading} disabled={!imageUri} />
      </View>
      <UploadProgressPopup {...uploads.popup} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: T.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: 20,
  },
  backButton: { width: 40, height: 40 },
  headerTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 18,
    color: T.text,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
  },
  rejectBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: T.warnSoft,
    borderWidth: 1,
    borderColor: T.warnBorder,
    borderRadius: 18,
    padding: 16,
    marginBottom: 24,
    gap: 10,
  },
  rejectIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: T.warnText,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  rejectText: {
    flex: 1,
    fontFamily: 'SUIT-Regular',
    fontSize: 13,
    color: T.warnText,
    lineHeight: 20,
  },
  rejectReason: {
    fontFamily: 'SUIT-Bold',
  },
  title: {
    fontFamily: 'SUIT-Bold',
    fontSize: 26,
    letterSpacing: -0.5,
    color: T.text,
    marginBottom: 8,
  },
  description: {
    fontFamily: 'SUIT-Regular',
    fontSize: 15,
    color: T.textSub,
    marginBottom: 28,
  },
  imageArea: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 22,
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderStyle: 'dashed',
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  placeholderText: {
    fontFamily: 'SUIT-Regular',
    fontSize: 14,
    color: T.textMute,
  },
  changeText: {
    fontFamily: 'SUIT-SemiBold',
    fontSize: 14,
    color: T.main,
    textAlign: 'center',
    marginTop: 16,
  },
  bottomArea: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'android' ? 12 : 0,
  },
});
