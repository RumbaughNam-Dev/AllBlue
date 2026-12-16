import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';

const T = Colors.tide;

export function NoticeHeader({ title }: { title?: string }) {
  const router = useRouter();
  return <View style={styles.header}>
    <StripBackSlot size={44}>
      <Pressable accessibilityLabel="뒤로가기" onPress={() => router.back()} style={styles.back} hitSlop={8}>
        <GlassCircle size={40} fallbackStyle={styles.backCircle}>
          <Ionicons name="chevron-back" size={20} color="white" />
        </GlassCircle>
      </Pressable>
    </StripBackSlot>
    <Text style={styles.headerTitle}>{title}</Text><View style={styles.back} />
  </View>;
}
export function NoticeError({ message, retry }: { message: string; retry?: () => void }) {
  return <View style={styles.empty}><Text style={styles.muted}>{message}</Text>
    {retry && <Pressable onPress={retry} style={({ pressed }) => [styles.button, pressed && { backgroundColor: T.glassPressed }]}><Text style={styles.buttonText}>다시 시도</Text></Pressable>}
  </View>;
}
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: T.bg },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  pinnedBadge: { flexShrink: 0, backgroundColor: T.electricSoft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  pinnedBadgeText: { fontFamily: 'SUIT-Bold', fontSize: 10, lineHeight: 14, color: T.electricText },
  title: { fontFamily: 'SUIT-Bold', fontSize: 26, lineHeight: 34, letterSpacing: -0.5, color: T.text },
  body: { fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 25, color: T.text },
  muted: { fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 25, color: T.textSub },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  // 일반 버튼: 글래스 캡슐
  button: { minHeight: 48, borderRadius: 24, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  buttonText: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text },
  mainButton: { minHeight: 54, borderRadius: 27, backgroundColor: T.main, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  mainButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.onMain },
  electricButton: { minHeight: 54, borderRadius: 27, backgroundColor: T.electric, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  electricButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.onElectric },
  warnButton: { minHeight: 54, borderRadius: 27, backgroundColor: T.warnSoft, borderWidth: 1, borderColor: T.warnBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  warnButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.warnText },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12 },
  input: { backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder, borderRadius: 26, minHeight: 52, color: T.text, paddingHorizontal: 20, paddingVertical: 14, fontFamily: 'SUIT-Regular', fontSize: 16, lineHeight: 24 },
  label: { color: T.textSub, fontFamily: 'SUIT-SemiBold', fontSize: 14, marginBottom: 8 },
  // 목록 행: 글래스 카드
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, paddingHorizontal: 16, borderRadius: 18, backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder },
});
