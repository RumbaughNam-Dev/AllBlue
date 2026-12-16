import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, Image, ActivityIndicator, Linking, Alert, Platform, Share, TextInput, DeviceEventEmitter,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { api, TourDetail } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import BottomSheet from '@/components/BottomSheet';
import CertificateImageViewer from '@/components/CertificateImageViewer';
import GlassCircle from '@/components/GlassCircle';
import ProfileAvatar from '@/components/ProfileAvatar';
import StripBackSlot from '@/components/StripBackSlot';
import { useIsPaneRoot, useScreenParams, usePaneBackground } from '@/features/split/SplitPane';
import { useLatestRequest } from '@/hooks/useLatestRequest';
import { Badge, StatusBadge, TourEmpty } from './TourCards';
import { AFTER_SHEET_MS, CYAN, LAVENDER, STYLE_LABEL, formatFee, formatStay, formatTourPeriod, shareContent } from './ui';
import { changedLabels, EditPayload, withEdit } from './edit';
import { regionName, useTourRegions } from './useTourRegions';
import { confirmApprove, sendRevision } from './requests';
import ReviewNotePopup from './ReviewNotePopup';
import TourReportPopup, { ReportReason } from './TourReportPopup';
import { Buttons, Popup } from './Popup';
import { profileHref, TOURS_CHANGED, useTourRouter } from './nav';
import { TOUR_FORM_LIMITS } from './tourForm';

const SIDE = 20;
const T = Colors.tide;

// 6장 투어 상세: 맨 위 등록자(인솔자가 있으면 인솔 강사), 투어 정보(모집현황은 인원 수만, 누가 참여했는지는 안 보임) · 사진, 하단 고정 버튼
// (참여 신청 · 신청 취소 · 참여 취소 · 제안하기 · 문의하기 · 등록자의 신청 관리 / 받은 제안 · admin 승인)
export default function TourDetailScreen() {
  const paneBg = usePaneBackground();
  const { id, inSheet } = useScreenParams<{ id: string; inSheet?: string }>();
  const router = useTourRouter();
  const isPaneRoot = useIsPaneRoot();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [detail, setDetail] = useState<TourDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'error'>('loading');
  const [viewing, setViewing] = useState<string | null>(null);
  const [linkSheet, setLinkSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [revising, setRevising] = useState(false);
  const { continents, countries } = useTourRegions();
  const request = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = request.start();
    if (!quiet) setState('loading');
    try {
      const data = await api.getTour(Number(id));
      if (!isCurrent()) return;
      setDetail(data);
      setState('ready');
    } catch (e: any) {
      // 승인 전 · 보완 요청 중 · 만료 · 삭제 · 차단한 사람의 투어 (21장)
      if (isCurrent()) setState(e?.status === 404 ? 'gone' : quiet ? 'ready' : 'error');
    }
  }, [id, request]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(TOURS_CHANGED, () => { void load(true); });
    return () => sub.remove();
  }, [load]);
  const changed = () => DeviceEventEmitter.emit(TOURS_CHANGED);

  const openLink = (url: string) => Linking.openURL(url).catch(() => Alert.alert('링크를 열 수 없어요', url));

  // '⋯': 공유하기 · 신고하기 (내 투어에서는 공유하기만)
  const canShare = !!detail?.tour.shareUrl;
  const canReport = !!detail?.viewer.canReport;
  const onMenu = (action: 'share' | 'report') => {
    // 메뉴 시트가 다 닫힌 뒤에 열어야 iOS에서 다음 창이 뜸
    if (action === 'share') setTimeout(() => void shareTour(), AFTER_SHEET_MS);
    else setTimeout(() => setReporting(true), AFTER_SHEET_MS);
  };
  const shareTour = async () => {
    if (!detail?.tour.shareUrl) return;
    try { await Share.share(shareContent(detail.tour, detail.tour.shareUrl, Platform.OS)); } catch { /* 사용자가 닫음 */ }
  };
  const submitReport = async (reason: ReportReason, memo: string) => {
    if (!detail) return;
    try {
      await api.reportTour(detail.tour.id, reason, memo);
      setReporting(false);
      Alert.alert('신고가 접수됐어요', '확인 후 조치할게요.');
    } catch (e: any) {
      if (e?.code === 'ALREADY') { setReporting(false); Alert.alert('알림', '이미 신고한 투어예요.'); return; }
      if (!e?._handled) Alert.alert('알림', e?.message ?? '신고하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  // 버튼 동작 공통: 잠그고 → 요청 → 다시 불러옴 (홈 · 목록도 새로)
  const act = async (run: () => Promise<unknown>, done?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await run();
      if (done) Alert.alert('알림', done);
      changed();
    } catch (e: any) {
      if (!e?._handled) Alert.alert('알림', e?.message ?? '처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
      void load(true);
    } finally {
      setBusy(false);
    }
  };
  const apply = async (message: string) => {
    if (!detail) return;
    await act(() => api.applyTour(detail.tour.id, message), `${detail.registrant.nickname}님이 수락하면 참여가 확정돼요.`);
    setApplying(false);
  };
  const cancelApply = () => Alert.alert('신청을 취소할까요?', undefined, [
    { text: '닫기', style: 'cancel' },
    { text: '신청 취소', style: 'destructive', onPress: () => void act(() => api.cancelTourApplication(detail!.tour.id)) },
  ]);
  const leave = () => Alert.alert('참여를 취소할까요?', '인원이 모자라면 다시 참여자를 모집해요. 등록자에게 알려요.', [
    { text: '닫기', style: 'cancel' },
    { text: '참여 취소', style: 'destructive', onPress: () => void act(() => api.leaveTour(detail!.tour.id)) },
  ]);

  // 17장: admin이 심사 중인 투어를 열면 하단에서 승인 · 보완 요청, 처리 후 목록으로 돌아감
  const approve = async () => {
    const pending = detail?.tour.pendingRequest;
    if (!pending || processing) return;
    setProcessing(true);
    const done = await confirmApprove(pending.id, detail.tour.name, pending.type);
    setProcessing(false);
    if (done) { changed(); router.back(); }
  };
  const revise = async (note: string) => {
    const pending = detail?.tour.pendingRequest;
    if (!pending) return;
    if (await sendRevision(pending.id, note)) { setRevising(false); changed(); router.back(); }
  };

  const header = (
    <View style={styles.header}>
      {isPaneRoot ? <View style={styles.headerSide} /> : (
        <StripBackSlot size={40}>
          <Pressable accessibilityRole="button" accessibilityLabel="뒤로" onPress={() => router.back()} style={({ pressed }) => [styles.headerSide, pressed && { opacity: 0.6 }]}>
            <GlassCircle fallbackStyle={styles.backCircle}><Ionicons name="chevron-back" size={20} color={T.text} /></GlassCircle>
          </Pressable>
        </StripBackSlot>
      )}
      <Text style={styles.headerTitle}>투어 상세</Text>
      {canShare || canReport ? (
        <Pressable accessibilityRole="button" accessibilityLabel="더보기" hitSlop={8} onPress={() => setMenu(true)} style={({ pressed }) => [styles.headerSide, styles.more, pressed && { opacity: 0.6 }]}>
          <Ionicons name="ellipsis-horizontal" size={20} color={T.text} />
        </Pressable>
      ) : <View style={styles.headerSide} />}
    </View>
  );
  const top = inSheet && Platform.OS === 'ios' ? 10 : insets.top;

  if (state !== 'ready' || !detail) {
    return (
      <View style={[styles.container, paneBg, { paddingTop: top }]}>
        {header}
        {state === 'loading' ? (
          <View style={styles.center}><ActivityIndicator size="large" color={T.textMute} /></View>
        ) : state === 'gone' ? (
          <View style={styles.center}>
            <TourEmpty message="볼 수 없는 투어예요" />
            <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)/tour')} style={({ pressed }) => [styles.homeButton, pressed && { opacity: 0.7 }]}>
              <Text style={styles.homeButtonText}>투어 홈으로</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => void load()} style={styles.center}>
            <Text style={styles.errorText}>투어를 불러오지 못했어요. 눌러서 다시 시도해 주세요.</Text>
          </Pressable>
        )}
      </View>
    );
  }

  // admin이 수정 요청을 심사하면 공개 중인 내용 위에 수정본을 얹어 보여줌
  const reviewingEdit = detail.tour.pendingRequest?.type === 'UPDATE' && detail.tour.editRequest ? detail.tour.editRequest : null;
  const shown = reviewingEdit
    ? withEdit(detail, reviewingEdit.payload as EditPayload, code => regionName([...continents, ...countries], code))
    : detail;
  const { tour, registrant, leader, links, viewer } = shown;
  // 문의하기: 링크가 하나면 바로 열고, 여러 개면 고르는 시트 (admin이 수정 요청을 심사할 땐 수정본의 링크)
  const inquire = () => {
    if (!links.length) return;
    if (links.length === 1) void openLink(links[0].url);
    else setLinkSheet(true);
  };
  const left = tour.capacity - tour.count;
  const person = leader ?? registrant;
  const open = ['RECRUITING', 'SEEKING_LEADER'].includes(tour.status);
  const photoTitle = leader ? '소개 이미지' : '사진';
  const openProfile = (userId: string) => router.push(profileHref(userId, user?.id));
  const goApplications = () => router.push({ pathname: '/tour-applications', params: { id: String(tour.id) } });
  const goProposals = () => router.push({ pathname: '/tour-proposals', params: { id: String(tour.id) } });

  // 하단 버튼 (상황마다 하나 또는 둘)
  const buttons: { label: string; kind: 'main' | 'sub' | 'danger'; onPress: () => void }[] = [];
  if (tour.isRegistrant) {
    if (tour.status === 'RECRUITING') buttons.push({ label: `참여 신청 ${tour.pendingApplications}`, kind: 'main', onPress: goApplications });
    if (tour.status === 'SEEKING_LEADER') buttons.push({ label: `받은 제안 ${tour.proposalCount}`, kind: 'main', onPress: goProposals });
    if (tour.canEdit && ['PENDING', 'REVISION'].includes(tour.status)) {
      buttons.push({ label: tour.status === 'REVISION' ? '보완 후 재요청' : '수정', kind: 'main', onPress: () => router.push({ pathname: '/tour-register', params: { id: String(tour.id) } }) });
    }
  } else {
    if (viewer.canApply) buttons.push({ label: '참여 신청', kind: 'main', onPress: () => setApplying(true) });
    if (viewer.application?.status === 'PENDING') buttons.push({ label: '신청 취소', kind: 'sub', onPress: cancelApply });
    if (viewer.canLeave) buttons.push({ label: '참여 취소', kind: 'danger', onPress: leave });
    if (viewer.canPropose) buttons.push({ label: '제안하기', kind: 'main', onPress: () => router.push({ pathname: '/tour-propose', params: { id: String(tour.id) } }) });
    if (viewer.proposal) buttons.push({ label: '내 제안 보기', kind: 'sub', onPress: () => router.push({ pathname: '/tour-proposal', params: { id: String(viewer.proposal!.id) } }) });
  }
  // 인솔자가 있는 투어는 '문의하기' (인솔 강사 본인 제외)
  if (leader && !tour.isLeader && links.length) buttons.push({ label: '문의하기', kind: buttons.length ? 'sub' : 'main', onPress: inquire });
  const status = viewer.application?.status === 'PENDING' ? '신청 중이에요. 등록자가 수락하면 참여가 확정돼요.'
    : viewer.application?.status === 'ACCEPTED' ? (tour.status === 'CLOSED' ? '참여가 확정됐어요. 참여 취소는 인솔 강사님께 직접 연락해 주세요.' : '참여가 확정됐어요.')
    : viewer.application?.status === 'REJECTED' ? '이번엔 함께하지 못하게 됐어요.'
    : viewer.application?.status === 'CLOSED' ? '자리가 다 차서 신청이 마감됐어요.'
    : null;

  return (
    <View style={[styles.container, paneBg, { paddingTop: top }]}>
      {header}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {reviewingEdit ? (
          <View style={[styles.notice, styles.noticeEdit]}>
            <Text style={styles.noticeText}>등록자가 보낸 수정본이에요. 승인 전까지는 이전 내용이 공개돼요.{'\n'}바뀐 항목: {changedLabels(reviewingEdit.changedFields)}</Text>
          </View>
        ) : null}
        {!tour.isPublic && ['PENDING', 'REVISION'].includes(tour.status) ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{tour.isRegistrant ? '공개 전 미리보기예요. 다른 사람에게는 아직 보이지 않아요.' : '공개 전 투어예요 (관리자 확인용).'}</Text>
          </View>
        ) : null}
        {tour.reviewNote ? (
          <View style={[styles.notice, styles.noticeRevision]}>
            <Text style={styles.noticeTitle}>관리자 보완 요청</Text>
            <Text style={styles.noticeBody}>{tour.reviewNote}</Text>
          </View>
        ) : null}

        {/* 맨 위: 인솔자가 있으면 인솔 강사, 없으면 등록자. 사진을 누르면 프로필 */}
        <Pressable accessibilityRole="link" accessibilityLabel={`${person.nickname} 프로필 보기`} onPress={() => openProfile(person.userId)}
          style={({ pressed }) => [styles.person, pressed && { opacity: 0.7 }]}>
          <ProfileAvatar userId={person.userId} profileImage={person.profileImage} nickname={person.nickname} level={person.badgeLevel} />
          <View style={styles.personBody}>
            <Text style={styles.personName} numberOfLines={1}>{person.nickname}{person.name ? ` (${person.name})` : ''}</Text>
            <Text style={styles.personMeta} numberOfLines={1}>
              {(leader ? [...leader.licenses.slice(0, 1).map(l => `${l}`), `투어 ${leader.ledCount}`] : ['등록자', ...registrant.licenses.slice(0, 1)]).join('  ·  ')}
            </Text>
          </View>
          {!leader && tour.status !== 'CLOSED' ? <Badge label="인솔자 구함" color={T.electricSoft} text={LAVENDER} /> : null}
        </Pressable>

        <View style={styles.titleRow}>
          <Text style={styles.title}>{tour.name}</Text>
          <StatusBadge status={tour.status} />
        </View>
        <View style={styles.info}>
          <InfoRow label="지역" value={`${tour.continentName} › ${tour.countryName}${tour.place ? ` › ${tour.place}` : ''}`} />
          <InfoRow label="기간" value={`${formatTourPeriod(tour.startDate, tour.endDate)} (${formatStay(tour.startDate, tour.endDate)})`} />
          <InfoRow label="형태" value={STYLE_LABEL[tour.tourStyle]} />
          {/* 모집 막대는 모집현황 바로 밑 (참가비가 있으면 막대 아래에 구분선) */}
          <View style={leader ? styles.infoDivider : undefined}>
            <InfoRow label="모집현황" value={tour.status === 'SEEKING_LEADER' ? `${tour.count}명 모임` : `${tour.count} / ${tour.capacity}명${left > 0 ? `  ·  ${left}자리 남음` : ''}`}
              accent last />
            {tour.status === 'RECRUITING' ? (
              <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.min(100, (tour.count / tour.capacity) * 100)}%` }]} /></View>
            ) : null}
          </View>
          {leader ? <InfoRow label="참가비" value={tour.fee !== null ? formatFee(tour.fee) : '강사에게 문의'} last /> : null}
        </View>

        {tour.status === 'SEEKING_LEADER' && !tour.isRegistrant ? (
          <View style={styles.box}>
            <Text style={styles.boxText}>받은 제안 {tour.proposalCount}개{'\n'}제안 내용은 등록자만 볼 수 있어요.</Text>
          </View>
        ) : null}
        {tour.status === 'RECRUITING' && !leader ? (
          <View style={styles.box}>
            <Text style={styles.boxText}>인원이 다 모이면 강사님들께 인솔 제안을 요청해요.{'\n'}제안은 등록자가 보고 골라요.</Text>
          </View>
        ) : null}
        {tour.status === 'SEEKING_LEADER' ? <Text style={styles.guide}>출발일까지 제안이 승낙되지 않으면 만료돼요.</Text> : null}

        {tour.included.length > 0 ? <ItemSection title="포함 사항" mark="✓" items={tour.included} /> : null}
        {tour.excluded.length > 0 ? <ItemSection title="불포함 사항" mark="✕" items={tour.excluded} /> : null}

        {/* 참여자로 등록은 사진이 선택이라 없으면 칸째 빠짐 */}
        {tour.images.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>{photoTitle} {tour.images.length}</Text>
            <View style={styles.images}>
              {/* 대표 사진부터 */}
              {[...tour.images.slice(tour.coverIndex), ...tour.images.slice(0, tour.coverIndex)].map((uri, index) => (
                <Pressable key={uri} accessibilityRole="imagebutton" accessibilityLabel={`${photoTitle} ${index + 1} 크게 보기`} onPress={() => setViewing(uri)}>
                  <FittedImage uri={uri} />
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>

      {tour.pendingRequest ? (
        <View style={[styles.bottomArea, styles.row, { paddingBottom: insets.bottom + 12 }]}>
          {/* 심사할 때도 등록한 문의 링크를 열어 볼 수 있게 (상세의 '문의하기'와 같은 동작) */}
          {links.length ? (
            <Pressable accessibilityRole="button" onPress={inquire} style={({ pressed }) => [styles.sub, pressed && { opacity: 0.7 }]}>
              <Text style={styles.subText}>문의하기</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" disabled={processing} onPress={() => setRevising(true)} style={({ pressed }) => [styles.reject, pressed && { opacity: 0.7 }]}>
            <Text style={styles.rejectText}>보완 요청</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={processing} onPress={approve} style={({ pressed }) => [styles.approve, pressed && { opacity: 0.8 }]}>
            <Text style={styles.approveText}>승인</Text>
          </Pressable>
        </View>
      ) : buttons.length || status ? (
        <View style={[styles.bottomArea, { paddingBottom: insets.bottom + 12 }]}>
          {status ? <Text style={styles.status}>{status}</Text> : null}
          {buttons.length ? (
            <View style={styles.row}>
              {buttons.map(b => (
                <Pressable key={b.label} accessibilityRole="button" disabled={busy} onPress={b.onPress}
                  style={({ pressed }) => [b.kind === 'main' ? styles.main : b.kind === 'danger' ? styles.danger : styles.sub, pressed && { opacity: 0.85 }, busy && { opacity: 0.5 }]}>
                  <Text style={b.kind === 'main' ? styles.mainText : b.kind === 'danger' ? styles.dangerText : styles.subText}>{b.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <BottomSheet visible={menu} onClose={() => setMenu(false)} title={tour.name} fitContent onSelect={onMenu}
        items={[...(canShare ? [{ label: '공유하기', value: 'share' }] : []), ...(canReport ? [{ label: '신고하기', value: 'report' }] : [])]} />
      <ReviewNotePopup visible={revising} title="보완 요청" subtitle={`'${tour.name}'에서 보완할 점을 적어 주세요.\n등록자의 내 투어 카드에 그대로 보여요.`}
        onClose={() => setRevising(false)} onSubmit={revise} />
      <TourReportPopup visible={reporting} onClose={() => setReporting(false)} onSubmit={submitReport} />
      <ApplyPopup visible={applying} registrant={registrant.nickname} onClose={() => setApplying(false)} onSubmit={apply} />
      {viewing ? <CertificateImageViewer imageUrl={viewing} onClose={() => setViewing(null)} /> : null}
      <BottomSheet visible={linkSheet} onClose={() => setLinkSheet(false)} title="문의하기" fitContent onSelect={url => void openLink(url)}
        items={links.map(link => ({ label: link.name, value: link.url, linkUrl: link.url }))} />
    </View>
  );
}

// 6장 참여 신청: 한마디(선택 · 100자)와 함께 → 등록자에게 알림
function ApplyPopup({ visible, registrant, onClose, onSubmit }: { visible: boolean; registrant: string; onClose: () => void; onSubmit: (message: string) => Promise<void> }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setMessage(''); setBusy(false); } }, [visible]);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try { await onSubmit(message.trim()); } finally { setBusy(false); }
  };
  return (
    <Popup visible={visible} title="참여 신청" onClose={onClose}>
      <Text style={styles.popupSub}>등록자 {registrant}님이 수락하면 참여가 확정돼요.</Text>
      <TextInput style={styles.popupInput} value={message} onChangeText={setMessage} multiline maxLength={TOUR_FORM_LIMITS.applyMessageMax}
        placeholder="한마디 (선택) 예) 처음 해외 다이빙이에요! 잘 부탁드려요." placeholderTextColor={T.placeholder} accessibilityLabel="한마디" />
      <Text style={styles.popupNote}>내 프로필(자격증 · 다이빙 기록)이 등록자에게 보여요.  {message.trim().length}/{TOUR_FORM_LIMITS.applyMessageMax}</Text>
      <Buttons confirm="신청하기" onCancel={onClose} onConfirm={submit} busy={busy} />
    </Popup>
  );
}

function InfoRow({ label, value, last, accent }: { label: string; value: string; last?: boolean; accent?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && styles.infoDivider]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, accent && { color: CYAN }]}>{value}</Text>
    </View>
  );
}

function ItemSection({ title, mark, items }: { title: string; mark: string; items: string[] }) {
  return (
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      {items.map((item, index) => (
        <View key={`${index}-${item}`} style={styles.item}>
          <Text style={[styles.itemMark, mark === '✕' && styles.itemMarkOff]}>{mark}</Text>
          <Text style={styles.itemText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

// 폭을 가득 채우고 원래 비율 그대로 (잘림 없음)
function FittedImage({ uri }: { uri: string }) {
  const [aspect, setAspect] = useState(4 / 3);
  useEffect(() => {
    let alive = true;
    Image.getSize(uri, (w, h) => { if (alive && w && h) setAspect(w / h); }, () => {});
    return () => { alive = false; };
  }, [uri]);
  return <Image source={{ uri }} style={[styles.image, { aspectRatio: aspect }]} resizeMode="contain" />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 56, paddingHorizontal: SIDE },
  headerSide: { width: 40, height: 40 },
  backCircle: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: T.glassBorder, backgroundColor: T.glass, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  more: { alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  errorText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute, textAlign: 'center' },
  homeButton: { marginTop: 20, paddingHorizontal: 24, height: 48, justifyContent: 'center', borderRadius: 24, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  homeButtonText: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text },
  scroll: { paddingHorizontal: SIDE, paddingTop: 4, paddingBottom: 32 },
  notice: { padding: 16, borderRadius: 20, backgroundColor: T.electricSoft, borderWidth: 1, borderColor: 'rgba(94,63,241,0.4)', marginBottom: 12, gap: 4 },
  noticeEdit: { backgroundColor: T.mainSoft, borderColor: 'rgba(0,214,201,0.35)' },
  noticeRevision: { backgroundColor: T.warnSoft, borderColor: T.warnBorder },
  noticeText: { fontFamily: 'SUIT-SemiBold', fontSize: 13, lineHeight: 19, color: T.text },
  noticeTitle: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.warnText },
  noticeBody: { fontFamily: 'SUIT-Regular', fontSize: 14, lineHeight: 20, color: T.text },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 22, backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder },
  personBody: { flex: 1, gap: 3 },
  personName: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text },
  personMeta: { fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 28, marginBottom: 14 },
  title: { flex: 1, fontFamily: 'SUIT-Bold', fontSize: 26, lineHeight: 34, letterSpacing: -0.5, color: T.text },
  info: { borderRadius: 22, backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, paddingHorizontal: 18, paddingBottom: 2 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  infoDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: T.divider },
  infoLabel: { width: 64, fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textMute },
  infoValue: { flex: 1, fontFamily: 'SUIT-SemiBold', fontSize: 15, color: T.text },
  bar: { height: 4, borderRadius: 2, backgroundColor: T.glass, marginBottom: 14, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2, backgroundColor: T.main },
  sectionTitle: { fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text, marginTop: 28, marginBottom: 12 },
  box: { marginTop: 12, padding: 16, borderRadius: 20, backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder },
  boxText: { fontFamily: 'SUIT-Regular', fontSize: 13, lineHeight: 20, color: T.textSub },
  guide: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute, marginTop: 10 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  itemMark: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.main, width: 14, textAlign: 'center' },
  itemMarkOff: { color: T.warnText },
  itemText: { flex: 1, fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textSub },
  images: { gap: 10 },
  image: { width: '100%', borderRadius: 22, backgroundColor: T.card },
  bottomArea: { paddingHorizontal: SIDE, paddingTop: 10, gap: 10, backgroundColor: T.bg },
  row: { flexDirection: 'row', gap: 10 },
  status: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.textSub, textAlign: 'center' },
  main: { flex: 1.4, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: T.main },
  mainText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.onMain },
  sub: { flex: 1, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  subText: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text },
  danger: { flex: 1, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: T.warnSoft, borderWidth: 1, borderColor: T.warnBorder },
  dangerText: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.warnText },
  reject: { flex: 1, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: T.warnSoft, borderWidth: 1, borderColor: T.warnBorder },
  rejectText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.warnText },
  approve: { flex: 1.4, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: T.main },
  approveText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.onMain },
  popupSub: { fontFamily: 'SUIT-Regular', fontSize: 13, lineHeight: 19, color: T.textSub, textAlign: 'center', marginTop: 6, marginBottom: 14 },
  popupInput: {
    minHeight: 96, maxHeight: 160, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 20, textAlignVertical: 'top', fontFamily: 'SUIT-Regular', fontSize: 15,
    color: T.text, backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder,
  },
  popupNote: { marginTop: 8, fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute },
});
