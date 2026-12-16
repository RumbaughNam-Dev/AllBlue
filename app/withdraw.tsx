import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import { Ionicons } from '@expo/vector-icons';
import { TideButton } from '@/components/tide';

const T = Colors.tide;

export default function WithdrawScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { logout } = useAuth();
  const [processing, setProcessing] = useState(false);

  const handleWithdraw = () => {
    Alert.alert(
      '회원탈퇴',
      '그래도 탈퇴하시겠어요?\n탈퇴 후에는 되돌릴 수 없습니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '탈퇴',
          style: 'destructive',
          onPress: async () => {
            setProcessing(true);
            try {
              await api.withdrawAccount();
              await logout();
              router.replace('/login');
            } catch (e: any) {
              if (!e._handled) Alert.alert('오류', '회원탈퇴에 실패했습니다.');
            } finally {
              setProcessing(false);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <StripBackSlot size={40}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle size={40}>
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>회원탈퇴</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.warningIcon}>!</Text>
        <Text style={styles.mainText}>데이터 복구가 불가능합니다.</Text>
        <Text style={styles.subText}>
          회원탈퇴 시 계정 정보, 프로필, 문의 내역 등{'\n'}
          모든 데이터가 영구적으로 삭제되며{'\n'}
          복구가 불가능합니다.
        </Text>
      </View>

      <View style={styles.bottomArea}>
        <TideButton label="회원탈퇴" variant="warn" onPress={handleWithdraw} busy={processing} />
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
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  content: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 32,
  },
  warningIcon: {
    fontFamily: 'SUIT-Bold', fontSize: 32, color: T.warnText,
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: T.warnSoft,
    borderWidth: 1, borderColor: T.warnBorder,
    textAlign: 'center', lineHeight: 62,
    marginBottom: 24, overflow: 'hidden',
  },
  mainText: {
    fontFamily: 'SUIT-Bold', fontSize: 22, letterSpacing: -0.5, color: T.text,
    textAlign: 'center', marginBottom: 12,
  },
  subText: {
    fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textSub,
    textAlign: 'center', lineHeight: 23,
  },
  bottomArea: { paddingHorizontal: 20, paddingVertical: 12 },
});
