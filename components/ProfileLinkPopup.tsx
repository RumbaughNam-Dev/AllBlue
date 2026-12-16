import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import type { ProfileLink } from '@/services/api';
import PopupBackdrop from '@/components/PopupBackdrop';
import GlassBackground, { glassClear, PANEL_TINT } from '@/components/GlassBackground';
import { PROFILE_LINK_LIMITS, linkErrors, normalizeLinkUrl } from '@/utils/profileLinks';
import { TideButton } from '@/components/tide';

const T = Colors.tide;

const ERROR = T.warnText;

// 프로필 링크 추가: 링크 이름 + URL. 잘못된 주소면 칸 아래 빨간 글씨, '확인' 비활성.
// initial을 주면 고치기: 내용이 채워진 채 열리고 아래 '삭제'
export default function ProfileLinkPopup({ visible, initial, onClose, onAdd, onDelete }: {
  visible: boolean;
  initial?: ProfileLink | null;
  onClose: () => void;
  onAdd: (link: ProfileLink) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  useEffect(() => { if (visible) { setName(initial?.name ?? ''); setUrl(initial?.url ?? ''); } }, [visible, initial]);
  const errors = linkErrors(name, url);
  const normalized = normalizeLinkUrl(url);
  const ready = !!name.trim() && !!normalized && !errors.name;

  return (
    <Popup visible={visible} title={initial ? '링크 수정' : '링크 추가'} onClose={onClose}>
      <Text style={styles.label}>링크 이름</Text>
      <TextInput
        style={[styles.input, errors.name && styles.inputError]}
        value={name}
        onChangeText={setName}
        placeholder="예) 카카오톡 오픈채팅"
        placeholderTextColor={T.placeholder}
        maxLength={PROFILE_LINK_LIMITS.nameMax + 5}
        autoFocus={!initial}
        returnKeyType="next"
      />
      {errors.name && <Text style={styles.error}>{errors.name}</Text>}
      <Text style={styles.label}>URL</Text>
      <TextInput
        style={[styles.input, errors.url && styles.inputError]}
        value={url}
        onChangeText={setUrl}
        placeholder="https://open.kakao.com/..."
        placeholderTextColor={T.placeholder}
        maxLength={PROFILE_LINK_LIMITS.urlMax}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
      />
      {errors.url && <Text style={styles.error}>{errors.url}</Text>}
      <View style={styles.spacer} />
      <Buttons
        confirm="확인"
        onCancel={onClose}
        disabled={!ready}
        onConfirm={() => { if (ready) onAdd({ name: name.trim(), url: normalized as string }); }}
      />
      {initial && onDelete && (
        <Pressable accessibilityRole="button" onPress={onDelete} hitSlop={8} style={({ pressed }) => [styles.delete, pressed && { opacity: 0.6 }]}>
          <Text style={styles.deleteText}>삭제</Text>
        </Pressable>
      )}
    </Popup>
  );
}

// 가운데 팝업 (아이폰 듀오는 오른쪽 여백을 빼고 그림)
function Popup({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <PopupBackdrop />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="닫기" />
      <KeyboardAvoidingView style={[styles.center, { paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none">
        <View style={[styles.panel, glassClear]}>
          <GlassBackground radius={28} tintColor={PANEL_TINT} />
          <Text style={styles.title}>{title}</Text>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Buttons({ confirm, onCancel, onConfirm, busy, disabled }: { confirm: string; onCancel: () => void; onConfirm: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <View style={styles.buttons}>
      <TideButton label="취소" variant="glass" size="md" style={styles.flex1} onPress={onCancel} />
      <TideButton label={confirm} variant="main" size="md" style={styles.flex1} busy={busy} disabled={disabled} onPress={onConfirm} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  panel: {
    alignSelf: 'center', width: '100%', maxWidth: 400, borderRadius: 28, padding: 22,
    backgroundColor: T.sheet, borderWidth: 1, borderColor: T.cardBorder,
  },
  title: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 20 },
  flex1: { flex: 1 },
  label: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.textSub, marginTop: 16, marginBottom: 6, marginLeft: 4 },
  input: {
    fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text,
    backgroundColor: T.input, height: 52, borderRadius: 26,
    paddingHorizontal: 18,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  inputError: { borderColor: T.warn },
  error: { fontFamily: 'SUIT-SemiBold', fontSize: 12, color: ERROR, marginTop: 6, marginLeft: 4 },
  spacer: { height: 4 },
  delete: { alignSelf: 'center', marginTop: 14, paddingVertical: 4, paddingHorizontal: 12 },
  deleteText: { fontFamily: 'SUIT-SemiBold', fontSize: 14, color: ERROR },
});
