import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import PopupBackdrop from '@/components/PopupBackdrop';
import { TideButton } from '@/components/tide';

const T = Colors.tide;

// 투어 팝업 공통 틀: 가운데 시트 판 + 제목 (바깥을 누르면 닫힘)
export function Popup({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  // 아이폰 듀오: 오른쪽 여백(카메라 · 상태 표시)을 빼고 그림 (일반 폰은 좌우 안전 영역이 0)
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <PopupBackdrop />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="닫기" />
      <KeyboardAvoidingView style={[styles.center, { paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none">
        <View style={styles.panel}>
          <Text style={styles.title}>{title}</Text>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// 취소 = 글래스 캡슐, 확인 = 메인 캡슐 (나란히 반씩)
export function Buttons({ confirm, onCancel, onConfirm, busy, disabled }: { confirm: string; onCancel: () => void; onConfirm: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <View style={styles.buttons}>
      <TideButton label="취소" variant="glass" onPress={onCancel} style={styles.flex} />
      <TideButton label={confirm} variant="main" onPress={onConfirm} busy={busy} disabled={disabled} style={styles.flex} />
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
  flex: { flex: 1 },
});
