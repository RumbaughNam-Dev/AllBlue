import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, Pressable, Alert,
  KeyboardAvoidingView, ScrollView, Platform, ActivityIndicator, Image,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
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

export default function OrganizationRegisterScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { name: prefillName } = useLocalSearchParams<{ name?: string }>();
  const [name, setName] = useState(prefillName ?? '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const uploads = useUploadProgress();
  const [pickingLogo, setPickingLogo] = useState(false);

  const pickLogo = async () => {
    setPickingLogo(true);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    setPickingLogo(false);
    if (!result.canceled && result.assets[0]) {
      setLogoUri(result.assets[0].uri);
    }
  };

  const formatPhone = (t: string) => {
    const d = t.replace(/\D/g, '');
    if (d.length <= 3) return d;
    if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
    return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7, 11)}`;
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert('알림', '단체명을 입력해주세요.');
      return;
    }

    try {
      setSaving(true);
      const data = {
        name: name.trim(),
        phone: phone.replace(/\D/g, '') || undefined,
        address: address.trim() || undefined,
        logoUri: logoUri || undefined,
      };
      // 로고가 있으면 진행 막대를 보여 주며 올림
      if (logoUri) await uploads.run([{ label: '단체 로고', uri: logoUri }], (_file, onProgress) => api.createOrganization(data, onProgress));
      else await api.createOrganization(data);
      Alert.alert('알림', '단체 등록요청이 완료되었습니다.', [
        { text: '확인', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('오류', e.message ?? '등록요청에 실패했습니다.');
    } finally {
      setSaving(false);
    }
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
        <Text style={styles.headerTitle}>단체 등록요청</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          {/* Logo */}
          <Text style={styles.label}>단체 로고</Text>
          <Pressable onPress={pickLogo} disabled={pickingLogo} style={({ pressed }) => [styles.logoBox, pressed && { opacity: 0.7 }]}>
            {pickingLogo ? (
              <ActivityIndicator size="small" color={T.textSub} />
            ) : logoUri ? (
              <Image source={{ uri: logoUri }} style={styles.logoImage} />
            ) : (
              <Text style={styles.logoPlaceholder}>로고 선택</Text>
            )}
          </Pressable>

          {/* Name */}
          <Text style={styles.label}>단체명 *</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="단체명을 입력해주세요"
            placeholderTextColor={T.placeholder}
          />

          {/* Phone */}
          <Text style={styles.label}>전화번호</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={(t) => setPhone(formatPhone(t))}
            placeholder="010-0000-0000"
            placeholderTextColor={T.placeholder}
            keyboardType="phone-pad"
            maxLength={13}
          />

          {/* Address */}
          <Text style={styles.label}>주소</Text>
          <TextInput
            style={styles.input}
            value={address}
            onChangeText={setAddress}
            placeholder="주소를 입력해주세요"
            placeholderTextColor={T.placeholder}
          />
        </ScrollView>

        <View style={styles.bottomArea}>
          <TideButton label="등록요청" variant="main" onPress={handleSubmit} busy={saving} />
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
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 20 },
  label: {
    fontFamily: 'SUIT-SemiBold', fontSize: 14, color: T.text,
    marginTop: 24, marginBottom: 8, marginLeft: 4,
  },
  input: {
    fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text,
    backgroundColor: T.input, height: 52, borderRadius: 26,
    paddingHorizontal: 18,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  logoBox: {
    width: 80, height: 80, borderRadius: 22,
    backgroundColor: T.input,
    borderWidth: 1, borderColor: T.inputBorder,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  logoImage: { width: 80, height: 80 },
  logoPlaceholder: {
    fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute,
  },
  bottomArea: { paddingHorizontal: 20, paddingVertical: 12 },
});
