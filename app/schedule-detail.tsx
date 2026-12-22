import TemporaryUserLinkModal from '@/components/TemporaryUserLinkModal';
import PopupBackdrop from '@/components/PopupBackdrop';
import ProfileLink from '@/components/ProfileLink';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Alert, ActivityIndicator, Modal, Platform, Linking, AppState, DeviceEventEmitter,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from 'expo-router';
import { useAppRouter, useScreenParams, useIsPaneRoot, usePaneBackground } from '@/features/split/SplitPane';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { useLatestRequest } from '@/hooks/useLatestRequest';
import { api, ScheduleDetail, type ScheduleParticipant } from '@/services/api';
import Spinner from '@/components/Spinner';
import ProfileAvatar from '@/components/ProfileAvatar';
import MarqueeText from '@/components/MarqueeText';
import { useAuth } from '@/contexts/AuthContext';
import { hasInstructorAccess } from '@/utils/userRole';
import { groupProfileCertifications } from '@/utils/profileCertifications';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import { NOTE_CATEGORIES, STUDENT_NOTES_CHANGED, type StudentNotesChanged } from '@/features/schedule/studentNotes';
import TrainingInviteSheet from '@/features/schedule/TrainingInviteSheet';
import LinksPopup from '@/components/LinksPopup';
import BottomSheet from '@/components/BottomSheet';
import { formatWon } from '@/utils/format';
import { TideButton, TideCard, TideTag } from '@/components/tide';

// TIDE 리스킨 (2026-12-16): 큰 제목 영역 + 글래스 카드. 버튼 위계 — 참가 신청 · 수락/승인은 main,
// URL 복사 · 서명하기 · 참가자 추가 · 디브리핑은 electric, 거절 · 요청 지우기 · 삭제는 warn, 나머지는 glass
const T = Colors.tide;

const STUDENT_CATEGORIES = ['EXPERIENCE', 'CERTIFICATION', 'LECTURE'];
const DOCUMENT_CATEGORIES = ['EXPERIENCE', 'CERTIFICATION', 'TRAINING'];
const FORM_BASE_URL = 'https://rumbaugh.co.kr/form';
const CATEGORIES_MAP: Record<string, string> = {
  EXPERIENCE: '체험교육', CERTIFICATION: '자격증 과정', LECTURE: '특강',
  TRAINING: '트레이닝', FUN_DIVE: '펀다이빙', ETC: '다이빙 외',
};

export default function ScheduleDetailScreen() {
  const paneBg = usePaneBackground();
  const { user } = useAuth();
  const isQualifiedInstructor = hasInstructorAccess(user?.level);
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const isPaneRoot = useIsPaneRoot();
  const { id, filter = 'mine', sourceLabel } = useScreenParams<{ id: string; filter?: string; sourceLabel?: string }>();
  const scheduleSource = filter === 'training' ? '트레이닝'
    : filter === 'instructor' ? '강사 공개 일정'
    : filter === 'closeFriend' ? '친한친구 일정'
    : filter.startsWith('group_') ? (sourceLabel ?? '그룹 일정') : '내 일정';
  const request = useLatestRequest();
  const [schedule, setSchedule] = useState<ScheduleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [invitationBusy, setInvitationBusy] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [deleteScopeVisible, setDeleteScopeVisible] = useState(false); // 반복 일정 삭제: 이 일정만 / 이후 모두
  const [linkVisible, setLinkVisible] = useState(false);
  const [linkSource, setLinkSource] = useState<{ id: number; nickname: string } | null>(null);
  const [unlinkBusy, setUnlinkBusy] = useState(false);
  // 캘린더 '트레이닝': 참가 신청 · 승인/거절 · 참가자 추가 요청 · 정원이 찼을 때 '추가 참가 문의'(만든 사람 프로필 링크)
  const [trainingBusy, setTrainingBusy] = useState(false);
  const [inviteVisible, setInviteVisible] = useState(false);
  const [contactVisible, setContactVisible] = useState(false);

  const fetchDetail = useCallback((showLoading = true) => {
    if (!id || !user) return;
    const isCurrent = request.start();
    if (showLoading) { setLoading(true); setSchedule(null); }
    api.getScheduleDetail(Number(id), filter)
      .then((res) => { if (isCurrent()) setSchedule(res.schedule); })
      .catch((e) => {
        if (isCurrent()) setSchedule(null);
        if (isCurrent() && !e._handled) Alert.alert('오류', '일정을 불러올 수 없습니다.');
      })
      .finally(() => { if (isCurrent()) { setLoading(false); setRefreshing(false); } });
  }, [id, filter, request, user?.id]);

  const initialLoad = useRef(true);

  useEffect(() => { fetchDetail(); return () => request.invalidate(); }, [fetchDetail, request]);

  // 강사간 수강생 정보 공유에서 글을 쓰거나 지우면 카드의 숫자를 바로 맞춤 (펼친 화면 오른쪽 칸은 돌아와도 다시 불러오지 않음)
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(STUDENT_NOTES_CHANGED, ({ studentId, total }: StudentNotesChanged) => {
      const target = (p: ScheduleParticipant) => !p.isGuest && p.id === studentId && typeof p.instructorNoteCount === 'number';
      setSchedule(prev => (!prev?.participants.some(p => target(p) && p.instructorNoteCount !== total) ? prev : {
        ...prev, participants: prev.participants.map(p => (target(p) ? { ...p, instructorNoteCount: total } : p)),
      }));
    });
    return () => sub.remove();
  }, []);

  // Undo a link made on this schedule: show what goes back first, and explain when it can't.
  const handleUnlink = async (auditId: number) => {
    if (unlinkBusy) return;
    setUnlinkBusy(true);
    try {
      const preview = await api.previewTemporaryUnlink(Number(id), auditId);
      if (!preview.canUnlink) {
        Alert.alert('연결 해제할 수 없어요', `연결한 뒤 ${preview.blockers.join(', ')}이(가) 바뀌어서 되돌릴 수 없어요.`);
        return;
      }
      const c = preview.counts;
      const parts = [`일정 ${c.schedules}개`, c.forms && `서류 ${c.forms}건`, c.debriefings && `디브리핑 ${c.debriefings}건`,
        c.courses && `과정 ${c.courses}개`, c.achievements && `성취도 ${c.achievements}건`].filter(Boolean).join(', ');
      Alert.alert('연결 해제',
        `${preview.target.nickname}님에게 옮겼던 기록(${parts})을 미사용자 '${preview.source.nickname}'에게 되돌릴게요. 계속할까요?`,
        [
          { text: '취소', style: 'cancel' },
          { text: '해제', style: 'destructive', onPress: async () => {
            try {
              await api.unlinkTemporaryUser(Number(id), auditId);
              fetchDetail(false);
            } catch (e: any) {
              Alert.alert('연결 해제', e?.message || '연결을 해제하지 못했어요. 잠시 후 다시 시도해주세요.');
            }
          } },
        ]);
    } catch (e: any) {
      Alert.alert('연결 해제', e?.message || '연결 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.');
    } finally {
      setUnlinkBusy(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (initialLoad.current) {
        initialLoad.current = false;
      } else {
        fetchDetail(false);
      }
      // External browsers do not blur the navigation route. Refresh when the
      // app resumes, including returns that do not submit or change a document.
      let appState = AppState.currentState;
      const subscription = AppState.addEventListener('change', (nextState) => {
        const resumed = appState !== 'active' && nextState === 'active';
        appState = nextState;
        if (resumed) fetchDetail(false);
      });
      return () => {
        subscription.remove();
        request.invalidate();
      };
    }, [fetchDetail, request])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDetail(false);
  };

  const participantLabel = schedule
    ? (STUDENT_CATEGORIES.includes(schedule.categoryCode) ? '교육생' : '참석자')
    : '참석자';

  const creatorCertifications = groupProfileCertifications(schedule?.creator?.certifications ?? []).flatMap(group => group.labels);

  const isOwner = schedule?.isOwner ?? false;
  const myParticipantId = schedule?.myParticipantId;

  const handleDelete = () => {
    setMenuVisible(false);
    // 반복 일정이면 먼저 범위를 고름 (웹에서도 버튼이 다 보이게 시트로)
    if (schedule?.series && schedule.series.remaining > 1) { setTimeout(() => setDeleteScopeVisible(true), 300); return; }
    confirmDelete('this');
  };

  const confirmDelete = (scope: 'this' | 'following') => {
    const count = scope === 'following' ? schedule?.series?.remaining ?? 1 : 1;
    Alert.alert('일정 삭제', count > 1 ? `이 일정과 이후 반복 일정 ${count}개를 모두 삭제하시겠습니까?` : '이 일정을 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제', style: 'destructive',
        onPress: async () => {
          try {
            const res = await api.deleteSchedule(Number(id), scope);
            if (res?.success === false) throw { message: res.message };
            Alert.alert('알림', '일정이 삭제되었습니다.', [
              { text: '확인', onPress: () => router.back() },
            ]);
          } catch (e: any) {
            if (!e._handled) Alert.alert('삭제 실패', e.message ?? '잠시 후 다시 시도해주세요.');
          }
        },
      },
    ]);
  };

  const handleInvitation = async (participantId: number, action: 'accept' | 'reject' | 'remove' | 'resend', token?: string | null) => {
    if (invitationBusy) return;
    setInvitationBusy(true);
    try {
      if (action === 'accept' || action === 'reject') {
        if (!token) return;
        await api.respondToSchedule(Number(id), action, token);
      } else await api.manageScheduleInvitation(Number(id), participantId, action);
      if (action === 'reject') router.back();
      else fetchDetail(false);
    } catch (e: any) {
      if (!e._handled) Alert.alert('요청 처리 실패', e.message ?? '다시 시도해주세요.');
    } finally { setInvitationBusy(false); }
  };

  const training = schedule?.training ?? null;
  const runTraining = async (task: () => Promise<unknown>, failTitle: string) => {
    if (trainingBusy) return;
    setTrainingBusy(true);
    try { await task(); fetchDetail(false); }
    catch (e: any) {
      if (!e._handled) Alert.alert(failTitle, e.message ?? '잠시 후 다시 시도해주세요.');
      fetchDetail(false);
    } finally { setTrainingBusy(false); }
  };
  const applyTraining = () => {
    if (!schedule || !training) return;
    Alert.alert('참가 신청', `${schedule.title}\n참가 비용 ${formatWon(training.participationFee)}\n\n참가를 신청할까요? 만든 사람이 승인하면 참가가 확정돼요.`, [
      { text: '취소', style: 'cancel' },
      { text: '신청할게요', onPress: () => runTraining(() => api.applyTraining(schedule.id), '신청 실패') },
    ]);
  };
  const cancelTraining = () => {
    if (!schedule) return;
    Alert.alert('신청 취소', '참가 신청을 취소할까요?', [
      { text: '아니요', style: 'cancel' },
      { text: '취소할게요', style: 'destructive', onPress: () => runTraining(() => api.cancelTrainingApplication(schedule.id), '취소 실패') },
    ]);
  };
  const decideTraining = (participantId: number, action: 'accept' | 'deny') => {
    if (!schedule) return;
    if (action === 'accept') return runTraining(() => api.decideTrainingApplication(schedule.id, participantId, action), '요청 처리 실패');
    Alert.alert('신청 거절', '이 참가 신청을 거절할까요?', [
      { text: '취소', style: 'cancel' },
      { text: '거절', style: 'destructive', onPress: () => runTraining(() => api.decideTrainingApplication(schedule.id, participantId, action), '요청 처리 실패') },
    ]);
  };
  const openContact = () => {
    if (!training?.contactLinks.length) {
      Alert.alert('추가 참가 문의', '만든 사람이 프로필에 연락 링크를 등록하지 않았어요.');
      return;
    }
    setContactVisible(true);
  };
  // 남이 만든 트레이닝의 아래쪽 버튼: 참가 신청 · 신청 취소 · 추가 참가 문의(정원 마감) · 지난 트레이닝 · 참가 불가
  const trainingAction = !training || isOwner ? null
    : training.myStatus === 'applied' ? { label: '신청 취소', onPress: cancelTraining, secondary: true }
    : training.myStatus === 'denied' ? { label: '참가 불가', disabled: true }
    : training.myStatus === 'accepted' || training.myStatus === 'pending' ? null
    : training.canApply ? { label: '참가 신청', onPress: applyTraining }
    : training.started ? { label: '지난 트레이닝', disabled: true }
    : training.isFull ? { label: '추가 참가 문의', onPress: openContact }
    : null;

  const openFormUrl = async (url: string) => {
    try {
      if (Platform.OS === 'ios') {
        // SFSafariViewController의 상단 제스처 영역이 웹 페이지 버튼 터치를 방해하므로
        // iOS에서는 시스템 사파리로 열기 (복귀 시 AppState로 새로고침)
        await Linking.openURL(url);
      } else {
        // Android resolves this promise when the browser opens, not on return.
        await WebBrowser.openBrowserAsync(url);
      }
    } catch {
      Alert.alert('문서 열기 실패', '브라우저를 열지 못했습니다. 다시 시도해주세요.');
    }
  };

  const openDocument = (uuid?: string, participantId?: number) => {
    if (!uuid) {
      Alert.alert('알림', '서류가 등록되지 않았습니다.');
      return;
    }
    if (!isOwner && myParticipantId !== participantId) {
      Alert.alert('알림', '내 일정 또는 내 문서만 조회할 수 있어요.');
      return;
    }
    void openFormUrl(`${FORM_BASE_URL}/?id=${uuid}&from=instructor`);
  };

  const copyScheduleUrl = async () => {
    setMenuVisible(false);
    if (!schedule) return;
    try {
      await Clipboard.setStringAsync(`https://rumbaugh.co.kr/allblue/schedule.html?id=${encodeURIComponent(String(schedule.id))}`);
      Alert.alert('알림', '일정 URL이 복사되었습니다.');
    } catch {
      Alert.alert('복사 실패', '일정 URL을 복사하지 못했습니다. 다시 시도해주세요.');
    }
  };

  const copyFormUrl = async (uuid?: string, participantId?: number) => {
    if (!uuid) return;
    if (!isOwner && myParticipantId !== participantId) {
      Alert.alert('알림', '내 일정 또는 내 문서만 조회할 수 있어요.');
      return;
    }
    const url = `${FORM_BASE_URL}/?id=${uuid}`;
    await Clipboard.setStringAsync(url);
    Alert.alert('알림', 'URL이 복사되었습니다.');
  };

  return (
    <View style={[styles.container, paneBg, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        {/* First screen in the unfolded right pane: nothing to go back to */}
        {isPaneRoot ? <View style={styles.backButton} /> : (
          <StripBackSlot size={40}>
            <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
              <GlassCircle size={40}>
                <Ionicons name="chevron-back" size={20} color={T.text} />
              </GlassCircle>
            </Pressable>
          </StripBackSlot>
        )}
        {/* TIDE: 제목은 아래 큰 제목에만 (위 머리줄은 비움) */}
        <View style={styles.headerTitle} />
        <Pressable
          onPress={() => setMenuVisible(!menuVisible)}
          style={({ pressed }) => [styles.menuButton, pressed && { opacity: 0.6 }]}
        >
          <GlassCircle size={40}>
            <View style={styles.menuLines}>
              <View style={styles.hamburgerLine} />
              <View style={styles.hamburgerLine} />
              <View style={styles.hamburgerLine} />
            </View>
          </GlassCircle>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : schedule ? (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* 큰 제목 영역 */}
          <View style={styles.hero}>
            <View style={styles.heroTags}>
              <TideTag label={schedule.categoryName} tone={schedule.categoryCode === 'CERTIFICATION' ? 'electric' : 'neutral'} />
              {training && <TideTag label={training.isFull ? '모집 마감' : '트레이닝'} tone={training.isFull ? 'warn' : 'main'} />}
            </View>
            <Text style={styles.heroTitle}>{schedule.title}</Text>
          </View>

          {/* Creator */}
          {schedule.creator && (
            <>
              <View style={[styles.sectionRow, { minHeight: 28 }]}>
                <Text style={styles.sectionLabel}>만든 사람</Text>
              </View>
              <View style={styles.participantCard}>
                <View style={styles.participantHeader}>
                  <ProfileLink userId={schedule.creator.userId} label={schedule.creator.nickname}><ProfileAvatar userId={schedule.creator.userId} profileImage={schedule.creator.profileImage} nickname={schedule.creator.nickname} level={schedule.creator.badgeLevel ?? schedule.creator.level} /></ProfileLink>
                  <View style={styles.participantInfo}>
                    <ProfileLink userId={schedule.creator.userId} label={schedule.creator.nickname} style={styles.participantNameRow}>
                      <Text style={styles.participantName}>
                        {schedule.creator.nickname}{schedule.creator.name && schedule.creator.name !== schedule.creator.nickname ? ` (${schedule.creator.name})` : ''}
                      </Text>
                    </ProfileLink>
                    {creatorCertifications.length
                      ? <MarqueeText text={creatorCertifications.join(', ')} style={styles.participantMetaText} />
                      : <Text style={styles.participantMetaText}>보유 자격증 없음</Text>}
                  </View>
                </View>
              </View>
            </>
          )}

          {/* Info rows */}
          <TideCard style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>일정 구분</Text>
              <Text style={styles.infoValue}>{schedule.training && !isOwner && (filter === 'mine' || filter === 'notification') ? '트레이닝' : scheduleSource}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>장소</Text>
              <Text style={styles.infoValue}>{schedule.poolName || schedule.customLocation || '-'}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>일정 분류</Text>
              <Text style={styles.infoValue}>{schedule.categoryName}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>일시</Text>
              <Text style={styles.infoValue}>
                {(() => {
                  const d = new Date(schedule.scheduleDate + 'T00:00:00');
                  return `${d.getFullYear()}년 ${String(d.getMonth() + 1).padStart(2, '0')}월 ${String(d.getDate()).padStart(2, '0')}일 ${String(schedule.startHour).padStart(2, '0')}시 ${String(schedule.startMinute).padStart(2, '0')}분`;
                })()}
              </Text>
            </View>
            {schedule.series && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>반복</Text>
                <Text style={styles.infoValue}>
                  {(() => {
                    const [, m, d] = schedule.series.endDate.split('-').map(Number);
                    return `${schedule.series.label} · ${m}월 ${d}일까지 (${schedule.series.index}/${schedule.series.total}번째)`;
                  })()}
                </Text>
              </View>
            )}
            {training && (
              <>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>참가 비용</Text>
                  <Text style={styles.infoValue}>{formatWon(training.participationFee)}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>최대 인원</Text>
                  <Text style={styles.infoValue}>
                    {training.maxParticipants}명 (참가 {training.acceptedCount}명{training.isFull ? ' · 모집 마감' : ''})
                  </Text>
                </View>
              </>
            )}
          </TideCard>

          {/* Participants */}
          <View style={[styles.sectionRow, styles.sectionGap]}>
            <Text style={styles.sectionLabel}>{participantLabel}</Text>
            <View style={styles.sectionActions}>
              {training && isOwner && (
                <TideButton label="참가자 추가" variant="electric" size="sm" onPress={() => setInviteVisible(true)}
                  icon={<Ionicons name="person-add-outline" size={14} color={T.onElectric} />} />
              )}
              <Pressable onPress={handleRefresh} disabled={refreshing} style={({ pressed }) => [styles.refreshButton, pressed && { opacity: 0.5 }]}>
                <Ionicons name="refresh" size={16} color={T.text} style={refreshing && { opacity: 0.3 }} />
              </Pressable>
            </View>
          </View>
          {schedule.participants.length === 0 ? (
            <Text style={styles.emptyText}>{participantLabel}가 없습니다</Text>
          ) : (
            schedule.participants.map((p) => {
              const isMe = !p.isGuest && myParticipantId === p.id;
              const showCopyUrl = isOwner && !isMe;
              const showSignButton = isMe && !isOwner;
              const category = p.categoryCode ?? schedule.categoryCode;
              const accepted = !p.invitationStatus || p.invitationStatus === 'accepted';
              const showDocuments = accepted && DOCUMENT_CATEGORIES.includes(category);
              const showLogs = accepted && STUDENT_CATEGORIES.includes(category);

              const openFormForSign = (uuid?: string) => {
                if (!uuid) return;
                void openFormUrl(`${FORM_BASE_URL}/?id=${uuid}`);
              };

              return (
              <View key={`${p.isGuest ? 'g' : 'u'}_${p.id}`} style={styles.participantCard}>
                <View style={styles.participantHeader}>
                  <ProfileLink userId={p.isGuest || (p.isTemporary && !isOwner) ? null : p.userId} label={p.nickname}><ProfileAvatar userId={p.isGuest || p.isTemporary ? null : p.userId} profileImage={p.isGuest ? null : p.profileImage} nickname={p.nickname} level={p.badgeLevel ?? p.level} /></ProfileLink>
                  <View style={styles.participantInfo}>
                    <ProfileLink userId={p.isGuest || (p.isTemporary && !isOwner) ? null : p.userId} label={p.nickname} style={styles.participantNameRow}>
                      <Text style={styles.participantName}>
                        {p.nickname}{p.isTemporary ? ' · 임시 사용자' : ''}{p.name && p.name !== p.nickname ? ` (${p.name})` : ''}
                      </Text>
                    </ProfileLink>
                    <Text style={styles.participantMetaText}>
                      {CATEGORIES_MAP[category] ?? category}
                    </Text>
                  </View>
                </View>
                {p.participantLicenses && p.participantLicenses.length > 0 && (
                  <View style={styles.licenseList}>
                    {p.participantLicenses.map((license, index) => (
                      <View key={`${license.nameKo}_${index}`} style={styles.licenseRow}>
                        <View style={styles.licenseDot} />
                        <Text style={styles.licenseText}>{license.nameKo}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {p.canLinkTemporary && <Pressable accessibilityRole="button" onPress={() => { setLinkSource({ id: p.id, nickname: p.nickname }); setLinkVisible(true); }}
                  style={({ pressed }) => [styles.glassAction, pressed && { backgroundColor: T.glassPressed }]}>
                  <Text style={styles.glassActionText}>가입 사용자로 연결</Text>
                </Pressable>}
                {p.temporaryLink && <Pressable accessibilityRole="button" disabled={unlinkBusy} onPress={() => handleUnlink(p.temporaryLink!.auditId)}
                  style={({ pressed }) => [styles.glassAction, (pressed || unlinkBusy) && { opacity: 0.6 }]}>
                  <Text style={styles.glassActionText}>연결 해제 (미사용자 '{p.temporaryLink.sourceName}'로 되돌리기)</Text>
                </Pressable>}
                {p.invitationStatus === 'pending' && (isOwner || isMe) && (
                  <View style={[styles.cardSection, styles.invitationSection]}>
                    <Text style={styles.invitationStatus}>{training
                      ? (isOwner ? '추가 요청을 보냈어요!' : '추가 요청을 받았어요. 승낙하시겠어요?')
                      : (isOwner ? '일정등록 요청을 보냈어요!' : '일정 등록 요청')}</Text>
                    {isMe && !isOwner && <View style={styles.invitationActions}>
                      {(['accept', 'reject'] as const).map(action => (
                        <TideButton key={action} size="md" disabled={invitationBusy} style={styles.flex1}
                          variant={action === 'accept' ? 'main' : 'warn'}
                          onPress={() => handleInvitation(p.id, action, p.invitationToken)}
                          label={action === 'accept' ? (training ? '승낙' : '수락') : (training ? '거부' : '거절')} />
                      ))}
                    </View>}
                  </View>
                )}
                {/* 트레이닝 참가 신청: 만든 사람은 승인/거절 (초대 수락 버튼과 같은 모양), 신청한 본인은 기다리는 중 */}
                {p.invitationStatus === 'applied' && (isOwner || isMe) && (
                  <View style={[styles.cardSection, styles.invitationSection]}>
                    <Text style={styles.invitationStatus}>{isOwner ? '참가 신청이 왔어요!' : '참가 신청을 보냈어요. 승인을 기다리고 있어요.'}</Text>
                    {isOwner && <View style={styles.invitationActions}>
                      {(['accept', 'deny'] as const).map(action => (
                        <TideButton key={action} size="md" disabled={trainingBusy} style={styles.flex1}
                          variant={action === 'accept' ? 'main' : 'warn'}
                          onPress={() => decideTraining(p.id, action)}
                          label={action === 'accept' ? '신청 승인' : '신청 거절'} />
                      ))}
                    </View>}
                  </View>
                )}
                {p.invitationStatus === 'rejected' && isOwner && (
                  <View style={[styles.cardSection, styles.invitationSection]}>
                    <Text style={[styles.invitationStatus, { color: T.warnText }]}>{training ? '추가 요청을 거부했어요. 😢' : '일정등록 요청을 거부했어요. 😢'}</Text>
                    <View style={styles.invitationActions}>
                    {(['remove', 'resend'] as const).map(action => (
                      <TideButton key={action} size="md" disabled={invitationBusy} style={styles.flex1}
                        variant={action === 'remove' ? 'warn' : 'electric'}
                        onPress={() => handleInvitation(p.id, action)}
                        label={action === 'remove' ? '요청 지우기' : '다시 요청하기'} />
                    ))}
                    </View>
                  </View>
                )}
                {showDocuments && (isOwner || isMe) && (<View style={styles.cardSection}>
                <View style={styles.docRow}>
                  <Text style={styles.docLabel}>면책동의서</Text>
                  <View style={styles.docActions}>
                    {p.waiverSigned ? (
                      <Pressable onPress={() => openDocument(p.waiverUuid, p.id)}>
                        <TideTag label="완료" tone="main" style={styles.docTag} />
                      </Pressable>
                    ) : (
                      <>
                        <TideTag label="미제출" tone="warn" style={styles.docTag} />
                        {p.waiverUuid && !p.waiverReused && showCopyUrl && (
                          <TideButton label="URL 복사" variant="electric" size="sm" onPress={() => copyFormUrl(p.waiverUuid, p.id)} />
                        )}
                        {p.waiverUuid && !p.waiverReused && showSignButton && (
                          <TideButton label="서명하기" variant="electric" size="sm" onPress={() => openFormForSign(p.waiverUuid)} />
                        )}
                      </>
                    )}
                  </View>
                </View>
                <View style={styles.docRow}>
                  <Text style={styles.docLabel}>의료진술서</Text>
                  <View style={styles.docActions}>
                    {p.medicalSigned ? (
                      <Pressable onPress={() => openDocument(p.medicalUuid, p.id)}>
                        <TideTag label="완료" tone="main" style={styles.docTag} />
                      </Pressable>
                    ) : (
                      <>
                        <TideTag label="미제출" tone="warn" style={styles.docTag} />
                        {p.medicalUuid && !p.medicalReused && showCopyUrl && (
                          <TideButton label="URL 복사" variant="electric" size="sm" onPress={() => copyFormUrl(p.medicalUuid, p.id)} />
                        )}
                        {p.medicalUuid && !p.medicalReused && showSignButton && (
                          <TideButton label="서명하기" variant="electric" size="sm" onPress={() => openFormForSign(p.medicalUuid)} />
                        )}
                      </>
                    )}
                  </View>
                </View>
                </View>)}
                {/* 라이센스 정보 / 디브리핑 버튼 */}
                {(() => {
                  const isOwnLog = !!user?.id && p.userId === user.id;
                  const showLicense = isOwnLog || ((showLogs || (accepted && category === 'TRAINING' && isOwner)) && !p.isGuest && isQualifiedInstructor && p.canViewDivingLog === true);
                  const showDebriefing = accepted && (showLogs || category === 'TRAINING') && !p.isGuest && isOwner && !isOwnLog && isQualifiedInstructor && p.canWriteDebriefing === true;
                  if (!showLicense && !showDebriefing) return null;
                  return (
                    <View style={styles.actionRow}>
                      {showLicense && (
                        <Pressable
                          onPress={() => {
                            if (p.isGuest) {
                              Alert.alert('알림', '앱 사용자가 아닙니다.');
                              return;
                            }
                            router.push({
                              pathname: '/achievement',
                              params: {
                                participantId: String(p.id),
                                profileUserId: p.isGuest ? undefined : p.userId ?? undefined,
                                participantName: p.name ? `${p.nickname} (${p.name})` : p.nickname,
                                participantLevel: p.level != null ? String(p.badgeLevel ?? p.level) : '',
                              },
                            });
                          }}
                          style={({ pressed }) => [styles.actionButton, pressed && { backgroundColor: T.glassPressed }]}
                        >
                          <Text style={styles.actionButtonText}>다이빙 로그</Text>
                        </Pressable>
                      )}
                      {showDebriefing && (
                        <Pressable
                          onPress={() => {
                            router.push({
                              pathname: '/debriefing',
                              params: {
                                scheduleId: String(schedule!.id),
                                participantId: String(p.id),
                                profileUserId: p.isGuest ? undefined : p.userId ?? undefined,
                                participantName: p.name ? `${p.nickname} (${p.name})` : p.nickname,
                                isGuest: p.isGuest ? '1' : '0',
                                participantCategory: category,
                              },
                            });
                          }}
                          style={({ pressed }) => [styles.actionButton, styles.actionButtonElectric, pressed && { backgroundColor: T.electricPressed }]}
                        >
                          <Text style={[styles.actionButtonText, styles.actionButtonTextElectric]}>디브리핑</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })()}
                {/* 강사간 수강생 정보 공유: 일정을 만든 강사에게만, 수락한 체험교육 · 자격증 과정 · 트레이닝 수강생(앱 사용자) 카드에.
                    수강생에게는 보이지 않음. 글 수(instructorNoteCount)는 서버가 권한을 확인한 카드에만 옴 */}
                {isOwner && isQualifiedInstructor && accepted && NOTE_CATEGORIES.includes(category) && !p.isGuest && !p.isTemporary
                  && p.userId !== user?.id && typeof p.instructorNoteCount === 'number' && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`강사간 수강생 정보 공유${p.instructorNoteCount ? `, 글 ${p.instructorNoteCount}개` : ''}`}
                    onPress={() => router.push({
                      pathname: '/student-notes',
                      params: {
                        studentId: String(p.id),
                        scheduleId: String(schedule!.id),
                        profileUserId: p.userId ?? undefined,
                        studentName: p.name && p.name !== p.nickname ? `${p.nickname} (${p.name})` : p.nickname,
                        scheduleTitle: schedule!.title,
                        scheduleDate: schedule!.scheduleDate,
                        categoryName: CATEGORIES_MAP[category] ?? category,
                        // 자격증 과정이면 이 일정에서 연결한 과정 이름 (서버도 같은 값을 글에 복사해 둠)
                        licenseNames: JSON.stringify(category === 'CERTIFICATION'
                          ? (p.participantLicenses ?? []).map(l => l.nameKo || l.code).filter(Boolean) : []),
                      },
                    })}
                    style={({ pressed }) => [styles.noteButton, pressed && { opacity: 0.6 }]}
                  >
                    <Ionicons name="lock-closed" size={13} color={T.electricText} />
                    <Text style={styles.noteButtonText}>강사간 수강생 정보 공유</Text>
                    {p.instructorNoteCount > 0 && (
                      <View style={styles.noteCount}><Text style={styles.noteCountText}>{p.instructorNoteCount}</Text></View>
                    )}
                  </Pressable>
                )}
              </View>
              );
            })
          )}
        </ScrollView>
      ) : (
        <View style={styles.loadingArea}>
          <Text style={styles.emptyText}>일정 정보를 찾을 수 없습니다</Text>
        </View>
      )}

      {trainingAction && !loading && (
        <View style={styles.trainingBar}>
          <TideButton label={trainingAction.label} onPress={trainingAction.onPress} disabled={trainingAction.disabled || trainingBusy}
            variant={trainingAction.secondary ? 'glass' : trainingAction.onPress === openContact ? 'electric' : 'main'} />
        </View>
      )}

      {training && isOwner && schedule && (
        <TrainingInviteSheet visible={inviteVisible} scheduleId={schedule.id}
          excludeUserIds={[...(schedule.creator ? [schedule.creator.userId] : []), ...schedule.participants
            .filter(p => p.userId && ['accepted', 'pending', 'applied'].includes(p.invitationStatus ?? 'accepted')).map(p => p.userId!)]}
          onClose={() => setInviteVisible(false)} onInvited={() => { setInviteVisible(false); fetchDetail(false); }} />
      )}
      {schedule?.series && (
        <BottomSheet visible={deleteScopeVisible} onClose={() => setDeleteScopeVisible(false)} title="반복 일정 삭제" fitContent
          items={[
            { label: '이 일정만', value: 'this' },
            { label: `이 일정과 이후 일정 모두 (${schedule.series.remaining}개)`, value: 'following' },
          ]}
          onSelect={(v) => { setDeleteScopeVisible(false); setTimeout(() => confirmDelete(v), 350); }} />
      )}
      <LinksPopup visible={contactVisible} links={training?.contactLinks ?? []} onClose={() => setContactVisible(false)}
        onOpen={(url) => { Linking.openURL(url).catch(() => Alert.alert('링크를 열 수 없어요', url)); }} />

      <TemporaryUserLinkModal visible={linkVisible} scheduleId={Number(id)} source={linkSource}
        onClose={() => setLinkVisible(false)} onLinked={() => { setLinkVisible(false); fetchDetail(false); }} />

      {/* Dropdown Menu */}
      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuVisible(false)}>
          <PopupBackdrop />
          <View style={[styles.menuDropdown, { top: Platform.OS === 'ios' ? insets.top + 52 : 52, right: 20 + insets.right }]}>
            <Pressable
              disabled={!schedule}
              style={({ pressed }) => [styles.menuItem, !schedule && { opacity: 0.4 }, pressed && { backgroundColor: T.glassPressed }]}
              onPress={copyScheduleUrl}
            >
              <Ionicons name="copy-outline" size={20} color={T.text} accessible={false} />
              <Text style={styles.menuItemText}>일정 URL 복사</Text>
            </Pressable>
            <View style={styles.menuDivider} />
            <Pressable
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: T.glassPressed }]}
              onPress={() => {
                setMenuVisible(false);
                if (!isOwner) {
                  Alert.alert('알림', '내 일정만 수정할 수 있습니다.');
                  return;
                }
                if (schedule) {
                  router.push({ pathname: '/schedule-add', params: { id: String(schedule.id), date: schedule.scheduleDate } });
                }
              }}
            >
              <Ionicons name="create-outline" size={20} color={T.text} accessible={false} />
              <Text style={styles.menuItemText}>수정</Text>
            </Pressable>
            <View style={styles.menuDivider} />
            <Pressable
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: T.glassPressed }]}
              onPress={() => {
                setMenuVisible(false);
                if (!isOwner) {
                  Alert.alert('알림', '내 일정만 삭제할 수 있습니다.');
                  return;
                }
                handleDelete();
              }}
            >
              <Ionicons name="trash-outline" size={20} color={T.warnText} accessible={false} />
              <Text style={[styles.menuItemText, styles.menuItemDelete]}>삭제</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
    height: 52,
    paddingHorizontal: 20,
  },
  backButton: { width: 40, height: 40 },
  headerTitle: {
    flex: 1, fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text, textAlign: 'center', marginHorizontal: 8,
  },
  menuButton: {
    width: 40, height: 40,
  },
  menuLines: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  hamburgerLine: {
    width: 16, height: 2, borderRadius: 1, backgroundColor: T.text,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  menuDropdown: {
    position: 'absolute', right: 20,
    backgroundColor: T.sheet,
    borderRadius: 22, borderWidth: 1, borderColor: T.cardBorder, minWidth: 160,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 20, paddingVertical: 14,
  },
  menuItemText: {
    fontFamily: 'SUIT-SemiBold', fontSize: 15, color: T.text,
  },
  menuItemDelete: {
    color: T.warnText,
  },
  menuDivider: {
    height: 1, backgroundColor: T.divider,
  },
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },

  // 큰 제목 영역
  hero: { marginBottom: 28 },
  heroTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  heroTitle: { fontFamily: 'SUIT-Bold', fontSize: 28, lineHeight: 38, letterSpacing: -0.5, color: T.text },

  infoSection: { gap: 14, marginTop: 16 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start' },
  infoLabel: {
    fontFamily: 'SUIT-SemiBold', fontSize: 13, lineHeight: 21, color: T.textMute,
    width: 64, marginRight: 14,
  },
  infoValue: {
    fontFamily: 'SUIT-Regular', fontSize: 15, lineHeight: 21, color: T.text,
    flex: 1,
  },
  sectionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionGap: { marginTop: 32 },
  sectionLabel: {
    fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text,
  },
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trainingBar: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 10 },
  refreshButton: {
    width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  emptyText: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textMute,
    textAlign: 'center', paddingVertical: 20,
  },
  participantCard: {
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18,
    marginBottom: 10, paddingHorizontal: 16, paddingVertical: 14,
  },
  participantHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  participantInfo: { flex: 1, minWidth: 0, minHeight: 40, justifyContent: 'center', gap: 2 },
  participantNameRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  participantName: {
    fontFamily: 'SUIT-Bold', fontSize: 15, lineHeight: 20, color: T.text, flexShrink: 1,
  },
  cardSection: {
    marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: T.divider,
  },
  invitationSection: { gap: 10 },
  invitationStatus: {
    fontFamily: 'SUIT-SemiBold', fontSize: 13, lineHeight: 20, color: T.warnText,
  },
  invitationActions: { flexDirection: 'row', gap: 8 },
  flex1: { flex: 1 },
  glassAction: {
    minHeight: 44, marginTop: 10, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 22, justifyContent: 'center',
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  glassActionText: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text, textAlign: 'center' },
  actionRow: {
    flexDirection: 'row', gap: 8, marginTop: 12,
  },
  // 다이빙 로그(일반) · 디브리핑(보조 행동) 캡슐
  actionButton: {
    flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  actionButtonElectric: { backgroundColor: T.electric, borderColor: T.electric },
  actionButtonText: {
    fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text,
  },
  actionButtonTextElectric: { color: T.onElectric },
  noteButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8,
    backgroundColor: T.electricSoft, borderRadius: 20, height: 40,
  },
  noteButtonText: {
    fontFamily: 'SUIT-Bold', fontSize: 13, color: T.electricText,
  },
  noteCount: {
    minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9,
    backgroundColor: T.electric, alignItems: 'center', justifyContent: 'center',
  },
  noteCountText: {
    fontFamily: 'SUIT-Bold', fontSize: 11, color: T.onElectric,
  },
  participantMetaText: {
    fontFamily: 'SUIT-Regular', fontSize: 12, lineHeight: 18, color: T.textMute,
  },
  licenseList: { gap: 4, marginLeft: 52, marginTop: 8 },
  licenseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  licenseDot: { width: 3, height: 3, borderRadius: 2, marginTop: 8, backgroundColor: T.textMute },
  licenseText: {
    flex: 1, minWidth: 0, fontFamily: 'SUIT-Regular', fontSize: 12, lineHeight: 19, color: T.textSub,
  },
  docRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 42, paddingVertical: 4,
  },
  docLabel: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textSub,
  },
  docActions: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  docTag: { alignSelf: 'center', height: 24, borderRadius: 12, paddingHorizontal: 10 },
});
