import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ScrollViewInstance } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { NoticeHeader } from '@/features/notices/ui';
import { api, type AiCard, type AiCommunityDraft, type AiDraftSummary, type AiHistoryItem } from '@/services/api';

// AI 비서 대화 화면 (2026-12-02, 처음엔 admin만 → 같은 날 모든 회원). 대화는 이 화면에만 있고 닫으면 사라짐 (서버엔 30일 기록만)
type Msg =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; text: string; cards: AiCard[] };

const EXAMPLES = [
  '필리핀 투어 가려는데 1월 10일부터 20일까지 투어 찾아줘',
  '다음 주 토요일 오전 10시 딥스테이션 펀다이빙 일정 잡아줘',
  '이번 주 자유게시판 요약해줘',
  '출석인사 남겨줘, 오늘 첫 바다 다이빙 간다고',
  '버디 찾기는 어떻게 해?',
];
const STATUS_LABEL: Record<string, string> = { RECRUITING: '참여자 모집중', SEEKING_LEADER: '인솔자 모집중', CLOSED: '모집 마감' };

let nextId = 1;
const BOT_NAME = '먹보맨'; // 대화 상대 이름 · 프로필 사진 (얼굴만, 배경 투명)
const BOT_AVATAR = require('@/assets/images/mukboman.png');

export default function AiChatScreen() {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [online, setOnline] = useState<boolean | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    api.getAiStatus().then(res => { if (active) setOnline(res.online); }).catch(() => { if (active) setOnline(false); });
    return () => { active = false; };
  }, []));

  useEffect(() => {
    if (!pending) return;
    setElapsed(0);
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [pending]);

  const send = async (raw: string) => {
    const message = raw.trim();
    if (!message || pending) return;
    // 서버에 넘기는 앞 대화: 최근 6개 (카드는 빼고 글만)
    const history: AiHistoryItem[] = messages.slice(-6).map(m => ({ role: m.role, content: m.text }));
    setMessages(prev => [...prev, { id: nextId++, role: 'user', text: message }]);
    setText('');
    setPending(true);
    try {
      const res = await api.askAi(message, history);
      setMessages(prev => [...prev, { id: nextId++, role: 'assistant', text: res.reply, cards: res.cards ?? [] }]);
      if (res.status === 'OFFLINE') setOnline(false);
      else if (res.status === 'OK') setOnline(true);
    } catch (e: any) {
      setMessages(prev => [...prev, { id: nextId++, role: 'assistant', text: e?.message || '답을 받지 못했어요. 다시 물어봐 주세요.', cards: [] }]);
    } finally {
      setPending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <NoticeHeader title="도와주세요 AI 먹보맨" />
      {online === false && <Text style={styles.offline}>AI 비서가 잠시 쉬는 중이에요. 물어보면 다시 연결해 볼게요.</Text>}
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled" onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
        {messages.length === 0 && (
          <View style={styles.intro}>
            <Text style={styles.introTitle}>앱 사용법 · 투어 · 일정 · 커뮤니티를 물어보세요</Text>
            <Text style={styles.introBody}>일정 · 글 · 댓글은 카드로 먼저 보여 드리고, 버튼을 눌러야 저장돼요.</Text>
            {EXAMPLES.map(example => (
              <Pressable key={example} onPress={() => send(example)} style={({ pressed }) => [styles.example, pressed && { opacity: 0.7 }]}>
                <Text style={styles.exampleText}>{example}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {messages.map(m => m.role === 'user'
          ? <View key={m.id} style={[styles.bubble, styles.mine]}><Text style={styles.mineText}>{m.text}</Text></View>
          : (
            <View key={m.id} style={styles.botRow}>
              <Image source={BOT_AVATAR} style={styles.botAvatar} accessibilityIgnoresInvertColors />
              <View style={styles.answer}>
                <Text style={styles.botName}>{BOT_NAME}</Text>
                <View style={[styles.bubble, styles.theirs]}><Text style={styles.theirsText}>{m.text}</Text></View>
                {m.cards.map((card, i) => <CardView key={i} card={card} onPick={send} disabled={pending} />)}
              </View>
            </View>
          ))}
        {pending && (
          <View style={styles.botRow}>
            <Image source={BOT_AVATAR} style={styles.botAvatar} accessibilityIgnoresInvertColors />
            <View style={styles.answer}>
              <Text style={styles.botName}>{BOT_NAME}</Text>
              <View style={[styles.bubble, styles.theirs, styles.thinking]}>
                <ActivityIndicator color="white" size="small" />
                <Text style={styles.theirsText}>{elapsed < 4 ? '생각하는 중…' : `찾는 중… ${elapsed}초`}</Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="무엇이든 물어보세요" placeholderTextColor={T.placeholder}
          multiline maxLength={500} editable={!pending} />
        <Pressable accessibilityRole="button" accessibilityLabel="보내기" disabled={pending || !text.trim()} onPress={() => send(text)}
          style={({ pressed }) => [styles.sendButton, (pending || !text.trim()) && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
          <Ionicons name="arrow-up" size={20} color={T.onMain} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function CardView({ card, onPick, disabled }: { card: AiCard; onPick: (text: string) => void; disabled: boolean }) {
  const router = useRouter();
  switch (card.type) {
    case 'tours':
      return <View style={styles.cardList}>{card.items.map(t => (
        <Pressable key={t.id} onPress={() => router.push({ pathname: '/tour-detail', params: { id: String(t.id) } })} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
          {t.coverUrl ? <Image source={{ uri: t.coverUrl }} style={styles.cover} /> : <View style={[styles.cover, styles.coverEmpty]}><Ionicons name="airplane" size={18} color="rgba(255,255,255,0.5)" /></View>}
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle} numberOfLines={1}>{t.name}{t.place ? ` · ${t.place}` : ''}</Text>
            <Text style={styles.rowSub} numberOfLines={1}>{t.startDate.slice(5).replace('-', '/')} ~ {t.endDate.slice(5).replace('-', '/')} · {t.count}/{t.capacity}명 · {STATUS_LABEL[t.status] ?? t.status}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.4)" />
        </Pressable>
      ))}</View>;
    case 'schedules':
      return <View style={styles.cardList}>{card.items.map(s => (
        <Pressable key={s.id} onPress={() => router.push({ pathname: '/schedule-detail', params: { id: String(s.id) } })} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle} numberOfLines={1}>{s.title}</Text>
            <Text style={styles.rowSub} numberOfLines={1}>{s.date.slice(5).replace('-', '/')} {s.time} · {s.categoryName}{s.place ? ` · ${s.place}` : ''}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.4)" />
        </Pressable>
      ))}</View>;
    case 'people':
      return <View style={styles.chips}>{card.items.map(p => (
        <Pressable key={p.id} disabled={disabled} onPress={() => onPick(`${p.nickname}${p.name && p.name !== p.nickname ? `(${p.name})` : ''}, 회원 id ${p.id}로 할게`)}
          style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}>
          <Text style={styles.chipText}>{p.nickname}{p.name && p.name !== p.nickname ? ` · ${p.name}` : ''}{p.isTemporary ? ' · 임시' : ''}</Text>
        </Pressable>
      ))}</View>;
    case 'pools':
      return <View style={styles.chips}>{card.items.map(p => (
        <Pressable key={p.id} disabled={disabled} onPress={() => onPick(`${p.name}, 장소 id ${p.id}로 할게`)} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}>
          <Text style={styles.chipText}>{p.name}{p.region ? ` · ${p.region}` : ''}</Text>
        </Pressable>
      ))}</View>;
    case 'draft':
      return <DraftCard draftId={card.draftId} summary={card.summary} editParams={card.editParams} />;
    case 'posts':
      return <View style={styles.cardList}>{card.items.map(p => (
        <Pressable key={p.id} onPress={() => router.push({ pathname: '/community-post', params: { id: String(p.id) } })} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle} numberOfLines={1}>{p.title}</Text>
            <Text style={styles.rowSub} numberOfLines={1}>{p.boardLabel} · {p.author} · {p.createdAt.slice(5).replace('-', '/')} · ♥ {p.likeCount} · 댓글 {p.commentCount}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.4)" />
        </Pressable>
      ))}</View>;
    case 'greetings':
      return (
        <Pressable onPress={() => router.push({ pathname: '/community-greetings', params: { date: card.date } })} style={({ pressed }) => [styles.cardList, pressed && { opacity: 0.8 }]}>
          {card.items.slice(0, 8).map((g, i) => (
            <View key={i} style={styles.row}>
              <Text style={[styles.rowTitle, { width: 80 }]} numberOfLines={1}>{g.author}</Text>
              <Text style={[styles.rowSub, { flex: 1, marginTop: 0 }]} numberOfLines={1}>{g.content}</Text>
            </View>
          ))}
          <Text style={styles.more}>{card.items.length > 8 ? `외 ${card.items.length - 8}개 · ` : ''}출석인사 보기 ›</Text>
        </Pressable>
      );
    case 'community_draft':
      return <CommunityDraftCard draftId={card.draftId} summary={card.summary} />;
    case 'guide':
      // 안내한 기능의 화면으로 바로 가는 버튼 (화면 경로가 없는 안내는 버튼 없음)
      return card.items.some(g => g.route) ? <View style={styles.chips}>{card.items.filter(g => g.route).map(g => (
        <Pressable key={g.id} onPress={() => { try { router.push(g.route as never); } catch {} }} style={({ pressed }) => [styles.chip, styles.guideChip, pressed && { opacity: 0.7 }]}>
          <Ionicons name="open-outline" size={14} color="white" />
          <Text style={styles.chipText}>{g.title}</Text>
        </Pressable>
      ))}</View> : null;
    default:
      return null;
  }
}

const DRAFT_TITLES: Record<AiCommunityDraft['kind'], string> = { GREETING: '출석인사', FREE_POST: '자유게시판 글', COMMENT: '댓글' };

function CommunityDraftCard({ draftId, summary }: { draftId: number; summary: AiCommunityDraft }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ postId?: number; date?: string } | null>(null);

  const commit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await api.commitAiDraft(draftId);
      setDone({ postId: res.postId, date: res.date });
    } catch (e: any) {
      if (!e?._handled) Alert.alert('올리지 못했어요', e?.message ?? '잠시 후 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };
  const open = () => {
    if (summary.kind === 'GREETING') router.push({ pathname: '/community-greetings', params: done?.date ? { date: done.date } : {} });
    else if (done?.postId) router.push({ pathname: '/community-post', params: { id: String(done.postId) } });
  };

  return (
    <View style={styles.draft}>
      <Text style={styles.draftKind}>{DRAFT_TITLES[summary.kind]}{summary.kind === 'COMMENT' && summary.replyTo ? ` · ${summary.replyTo}님에게 답글` : ''}</Text>
      {summary.kind === 'COMMENT' && <Text style={styles.draftLine} numberOfLines={1}>글: {summary.postTitle}</Text>}
      {summary.kind === 'FREE_POST' && <Text style={styles.draftTitle}>{summary.title}</Text>}
      <Text style={styles.draftBody}>{summary.content}</Text>
      {summary.kind === 'FREE_POST' && summary.tags.length > 0 && <Text style={styles.draftTags}>{summary.tags.map(t => `#${t}`).join(' ')}</Text>}
      {summary.mentions.length > 0 && <Text style={styles.draftLine}>태그 {summary.mentions.map(m => `@${m}`).join(' ')} (알림이 가요)</Text>}
      {done ? (
        <Pressable onPress={open} style={({ pressed }) => [styles.btn, styles.done, pressed && { opacity: 0.8 }]}>
          <Text style={styles.btnText}>올렸어요 · 보러 가기</Text>
        </Pressable>
      ) : (
        <View style={styles.btns}>
          <Pressable disabled={saving} onPress={commit} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}>
            {saving ? <ActivityIndicator color={T.onMain} /> : <Text style={styles.btnText}>올리기</Text>}
          </Pressable>
          {summary.kind === 'FREE_POST' && (
            <Pressable disabled={saving} onPress={() => router.push({ pathname: '/community-free-write', params: { aiDraft: JSON.stringify({ title: summary.title, content: summary.content, tags: summary.tags }) } })}
              style={({ pressed }) => [styles.btn, styles.ghost, pressed && { opacity: 0.8 }]}>
              <Text style={[styles.btnText, styles.ghostText]}>고쳐서 쓰기</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

function DraftCard({ draftId, summary, editParams }: { draftId: number; summary: AiDraftSummary; editParams: unknown }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [scheduleId, setScheduleId] = useState<number | null>(null);
  const weekday = '일월화수목금토'[new Date(`${summary.date}T00:00:00`).getDay()];

  const commit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await api.commitAiDraft(draftId);
      setScheduleId(res.scheduleId ?? null);
    } catch (e: any) {
      if (!e?._handled) Alert.alert('만들지 못했어요', e?.message ?? '잠시 후 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.draft}>
      <Text style={styles.draftTitle}>{summary.categoryLabel} · {summary.place}</Text>
      <Text style={styles.draftLine}>{summary.date} ({weekday}) {summary.time}</Text>
      {summary.title !== `${summary.categoryLabel} · ${summary.place}` && <Text style={styles.draftLine}>제목 {summary.title}</Text>}
      <Text style={styles.draftLine}>참여자 {summary.participants.length ? summary.participants.join(' · ') : '없음'}</Text>
      <Text style={styles.draftLine}>공개 {summary.visibility === 'public' ? '모두' : '나만'}{summary.participants.length ? ' (참여자에게 초대 알림)' : ''}</Text>
      {summary.maxParticipants != null && <Text style={styles.draftLine}>최대 {summary.maxParticipants}명 · 참가비 {summary.fee ? `${summary.fee.toLocaleString()}원` : '무료'}</Text>}
      {scheduleId ? (
        <Pressable onPress={() => router.push({ pathname: '/schedule-detail', params: { id: String(scheduleId) } })} style={({ pressed }) => [styles.btn, styles.done, pressed && { opacity: 0.8 }]}>
          <Text style={styles.btnText}>만들었어요 · 일정 보기</Text>
        </Pressable>
      ) : (
        <View style={styles.btns}>
          <Pressable disabled={saving} onPress={commit} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]}>
            {saving ? <ActivityIndicator color={T.onMain} /> : <Text style={styles.btnText}>만들기</Text>}
          </Pressable>
          <Pressable disabled={saving} onPress={() => router.push({ pathname: '/schedule-add', params: { date: summary.date, aiDraft: JSON.stringify(editParams) } })}
            style={({ pressed }) => [styles.btn, styles.ghost, pressed && { opacity: 0.8 }]}>
            <Text style={[styles.btnText, styles.ghostText]}>고쳐서 만들기</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const T = Colors.tide;
const SUB = T.textSub;

// TIDE 리스킨 (2026-12-16): 검은 바탕 · 글래스 말풍선 · 메인(청록) 보내기 · 초안 카드는 글래스
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: T.bg },
  offline: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.warnText, textAlign: 'center', paddingHorizontal: 24, paddingBottom: 8 },
  list: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  intro: { gap: 10, paddingVertical: 12 },
  introTitle: { fontFamily: 'SUIT-Bold', fontSize: 22, letterSpacing: -0.3, color: 'white' },
  introBody: { fontFamily: 'SUIT-Regular', fontSize: 14, color: SUB, marginBottom: 6 },
  example: { borderRadius: 22, borderWidth: 1, borderColor: T.glassBorder, backgroundColor: T.glass, paddingHorizontal: 16, paddingVertical: 13 },
  exampleText: { fontFamily: 'SUIT-Regular', fontSize: 14, color: 'white' },
  bubble: { maxWidth: '85%', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  mine: { alignSelf: 'flex-end', backgroundColor: T.main },
  mineText: { fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 22, color: T.onMain },
  theirs: { alignSelf: 'flex-start', backgroundColor: T.cardStrong, borderWidth: 1, borderColor: T.cardBorder },
  theirsText: { fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 22, color: 'white' },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  answer: { flex: 1, gap: 8 },
  botRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  botAvatar: { width: 36, height: 36, marginTop: 2 },
  botName: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: SUB, marginBottom: -4, marginLeft: 4 },
  cardList: { borderRadius: 20, backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: T.divider },
  cover: { width: 44, height: 44, borderRadius: 12 },
  coverEmpty: { backgroundColor: T.glass, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: 'SUIT-SemiBold', fontSize: 14, color: 'white' },
  rowSub: { fontFamily: 'SUIT-Regular', fontSize: 12, color: SUB, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 18, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, paddingHorizontal: 14, paddingVertical: 8 },
  guideChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { fontFamily: 'SUIT-Regular', fontSize: 14, color: 'white' },
  draft: { borderRadius: 22, backgroundColor: T.cardStrong, borderWidth: 1, borderColor: T.cardBorder, padding: 18, gap: 4 },
  draftTitle: { fontFamily: 'SUIT-Bold', fontSize: 17, color: 'white', marginBottom: 4 },
  draftKind: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.main, marginBottom: 2 },
  draftBody: { fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 23, color: 'white', marginVertical: 4 },
  draftTags: { fontFamily: 'SUIT-Regular', fontSize: 14, color: T.electricText },
  more: { fontFamily: 'SUIT-Regular', fontSize: 13, color: SUB, textAlign: 'right', paddingHorizontal: 12, paddingVertical: 10 },
  draftLine: { fontFamily: 'SUIT-Regular', fontSize: 14, lineHeight: 21, color: SUB },
  btns: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { flex: 1, minHeight: 46, borderRadius: 23, backgroundColor: T.main, alignItems: 'center', justifyContent: 'center' },
  done: { flex: 0, marginTop: 12 },
  ghost: { backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  ghostText: { color: 'white' },
  btnText: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.onMain },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: T.divider },
  input: { flex: 1, maxHeight: 110, minHeight: 44, borderRadius: 22, backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: 'SUIT-Regular', fontSize: 15, color: 'white' },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: T.main, alignItems: 'center', justifyContent: 'center' },
});
