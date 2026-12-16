import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import Colors from '@/constants/Colors';
import Spinner from '@/components/Spinner';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import { api, AgentTokenInfo } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { buildAgentPrompt, clearAgentToken, loadAgentToken, saveAgentToken, StoredAgentToken } from '@/features/agent/agentPrompt';

// 메뉴 > AI 에이전트 연동 (2026-12-15)
//   ready: 이 기기에 쓸 수 있는 토큰이 있음 → 프롬프트 복사
//   none: 쓸 수 있는 토큰이 없음 → 토큰 발급
//   elsewhere: 다른 기기 등에서 발급한 토큰만 있음 (서버엔 해시뿐이라 원문을 다시 못 봄) → 새로 발급(이전 것 폐기)
type State =
  | { kind: 'loading' }
  | { kind: 'ready'; token: StoredAgentToken }
  | { kind: 'none' }
  | { kind: 'elsewhere'; active: AgentTokenInfo[] }
  | { kind: 'error'; message: string };

// 날짜가 아니면(예: 서버가 {}로 보낸 옛 응답) null
const validIso = (v: unknown): string | null => (typeof v === 'string' && !Number.isNaN(new Date(v).getTime()) ? v : null);

// 만료일을 읽을 수 없으면 쓸 수 있는 것으로 둔다 — 만료 · 폐기는 서버가 어차피 거절한다
const isActive = (t: AgentTokenInfo, now: number) => {
  if (t.revokedAt) return false;
  const exp = validIso(t.expiresAt);
  return !exp || new Date(exp).getTime() > now;
};

const kstDay = (iso: string) => {
  if (!validIso(iso)) return '';
  const d = new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}년 ${String(d.getUTCMonth() + 1).padStart(2, '0')}월 ${String(d.getUTCDate()).padStart(2, '0')}일`;
};
const NINETY_DAYS = 90 * 24 * 60 * 60 * 1000;

export default function AgentLinkScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const userKey = user?.id ? String(user.id) : '';
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userKey) return;
    setState({ kind: 'loading' });
    try {
      const [res, local] = await Promise.all([api.listAgentTokens(), loadAgentToken(userKey)]);
      const active = (res.items ?? []).filter(t => isActive(t, Date.now()));
      const server = local ? active.find(t => t.id === local.id) : undefined;
      if (local && server) {
        const expiresAt = validIso(server.expiresAt) ?? validIso(local.expiresAt) ?? '';
        const token = { ...local, expiresAt };
        if (expiresAt !== local.expiresAt) await saveAgentToken(userKey, token);
        setState({ kind: 'ready', token });
        return;
      }
      if (local) await clearAgentToken(userKey); // 만료 · 폐기된 토큰은 지움
      setState(active.length ? { kind: 'elsewhere', active } : { kind: 'none' });
    } catch (e: any) {
      setState({ kind: 'error', message: e?.message ?? '정보를 불러오지 못했어요.' });
    }
  }, [userKey]);

  useEffect(() => { load(); }, [load]);

  const issue = async (revoke: AgentTokenInfo[]) => {
    if (busy) return;
    setBusy(true);
    try {
      for (const t of revoke) await api.revokeAgentToken(t.id);
      const res = await api.issueAgentToken('AI 에이전트');
      const stored = { id: res.id, token: res.token, expiresAt: validIso(res.expiresAt) ?? new Date(Date.now() + NINETY_DAYS).toISOString() };
      await saveAgentToken(userKey, stored);
      setState({ kind: 'ready', token: stored });
    } catch (e: any) {
      Alert.alert('토큰 발급', e?.message ?? '토큰을 발급하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const onIssue = () => {
    if (state.kind !== 'elsewhere') return issue([]);
    Alert.alert('새 토큰 발급', '이전에 발급한 토큰은 더 이상 쓸 수 없게 돼요. 그 토큰을 쓰던 AI 에이전트에는 새 프롬프트를 다시 전달해 주세요.', [
      { text: '취소', style: 'cancel' },
      { text: '새로 발급', onPress: () => issue(state.active) },
    ]);
  };

  const onCopy = async () => {
    if (state.kind !== 'ready') return;
    try {
      await Clipboard.setStringAsync(buildAgentPrompt(state.token.expiresAt));
    } catch {
      Alert.alert('복사하지 못했어요', '잠시 후 다시 시도해 주세요.');
      return;
    }
    Alert.alert('복사했어요', '연동할 AI 에이전트 대화창에 붙여넣기 해 주세요.\n에이전트가 토큰을 달라고 하면 2번 [토큰 복사하기]를 눌러 주세요.');
  };

  // 토큰만 복사 — 에이전트가 만들어 준 입력 칸에 넣을 때
  const onCopyKey = async () => {
    if (state.kind !== 'ready') return;
    try {
      await Clipboard.setStringAsync(state.token.token);
    } catch {
      Alert.alert('복사하지 못했어요', '잠시 후 다시 시도해 주세요.');
      return;
    }
    Alert.alert('토큰을 복사했어요', 'AI 에이전트가 보여 준 입력 칸에 붙여넣기 해 주세요.\n다른 사람에게는 절대로 보내지 마세요.');
  };

  const renderBody = () => {
    switch (state.kind) {
      case 'loading':
        return <View style={styles.center}><Spinner /></View>;
      case 'error':
        return (
          <View style={styles.card}>
            <Text style={styles.title}>정보를 불러오지 못했어요</Text>
            <Text style={styles.body}>{state.message}</Text>
            <PrimaryButton label="다시 시도" onPress={load} />
          </View>
        );
      case 'ready': {
        const expiry = kstDay(state.token.expiresAt);
        return (
          <View style={styles.card}>
            <Text style={styles.title}>토큰이 발급되었네요.</Text>
            <Text style={styles.body}>아래 순서대로 진행해 주세요.</Text>

            <View style={styles.step}>
              <View style={styles.stepRow}>
                <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
                <Text style={styles.stepText}>
                  아래 "프롬프트 복사하기" 버튼을 눌러서 연동하려는 AI 에이전트에게 알려 주세요.
                </Text>
              </View>
              <PrimaryButton label="프롬프트 복사하기" onPress={onCopy} />
            </View>

            <View style={styles.step}>
              <View style={styles.stepRow}>
                <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
                <Text style={styles.stepText}>
                  프롬프트를 AI 에이전트에게 전해 주고 나면 토큰을 요구할 텐데, 아래 "토큰 복사하기" 버튼을 눌러서 AI 에이전트에게 전해 주세요.
                </Text>
              </View>
              <PrimaryButton label="토큰 복사하기" onPress={onCopyKey} />
            </View>

            <View style={styles.notes}>
              {expiry ? <Text style={styles.note}>{`•  토큰 만료일: ${expiry}`}</Text> : null}
              <Text style={styles.warn}>
                {'•  발급 받은 토큰은 타인에게 '}<Text style={styles.warnStrong}>절대로</Text>{' 건네주지 마세요.'}
              </Text>
            </View>
          </View>
        );
      }
      case 'none':
        return (
          <View style={styles.card}>
            <Text style={styles.title}>먼저 토큰을 발급해야 해요.</Text>
            <Text style={styles.body}>토큰이 있어야 AI 에이전트가 내 일정 · 투어 · 커뮤니티 정보를 볼 수 있어요. 토큰은 90일 동안 쓸 수 있어요.</Text>
            <PrimaryButton label="토큰 발급하기" onPress={onIssue} busy={busy} />
          </View>
        );
      case 'elsewhere':
        return (
          <View style={styles.card}>
            <Text style={styles.title}>먼저 토큰을 발급해야 해요.</Text>
            <Text style={styles.body}>
              다른 곳에서 발급한 토큰이 있지만, 보안을 위해 토큰 내용은 발급한 기기에서만 볼 수 있어요. 이 기기에서 새로 발급하면 바로 프롬프트를 복사할 수 있어요.
            </Text>
            <PrimaryButton label="토큰 발급하기" onPress={onIssue} busy={busy} />
          </View>
        );
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <StripBackSlot size={36}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle fallbackStyle={styles.backCircle}>
              <Text style={styles.backArrow}>{'<'}</Text>
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>AI 에이전트 연동</Text>
        <View style={{ width: 36 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>{renderBody()}</ScrollView>
    </View>
  );
}

function PrimaryButton({ label, onPress, busy = false }: { label: string; onPress: () => void; busy?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.button, (pressed || busy) && { opacity: 0.7 }]}
    >
      {busy ? <Spinner size={20} color={Colors.brand.white} /> : <Text style={styles.buttonText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.brand.primary },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    height: 52, paddingHorizontal: 20,
  },
  backButton: { width: 36, height: 36 },
  backCircle: {
    width: 36, height: 36, borderRadius: 18,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center', justifyContent: 'center',
  },
  backArrow: { fontFamily: 'SUIT-Bold', fontSize: 16, color: Colors.brand.white, marginRight: 1 },
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: Colors.brand.white },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  center: { paddingTop: 80, alignItems: 'center' },
  card: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 16, padding: 20 },
  title: { fontFamily: 'SUIT-Bold', fontSize: 18, color: Colors.brand.white, marginBottom: 10 },
  body: { fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 23, color: 'rgba(255,255,255,0.8)' },
  button: {
    marginTop: 20, height: 50, borderRadius: 12, backgroundColor: Colors.brand.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  buttonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: Colors.brand.white },
  step: { marginTop: 22 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start' },
  stepNum: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.brand.accent,
    alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1,
  },
  stepNumText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: Colors.brand.white },
  stepText: { flex: 1, fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 23, color: 'rgba(255,255,255,0.85)' },
  notes: { marginTop: 24, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.2)' },
  note: { fontFamily: 'SUIT-Regular', fontSize: 14, lineHeight: 22, color: 'rgba(255,255,255,0.75)' },
  warn: { fontFamily: 'SUIT-Regular', fontSize: 14, lineHeight: 22, color: 'rgba(255,255,255,0.75)', marginTop: 4 },
  warnStrong: { fontFamily: 'SUIT-Bold', fontSize: 15, color: '#FF4D4F' },
});
