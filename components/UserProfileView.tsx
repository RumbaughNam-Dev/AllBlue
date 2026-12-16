import { formatSta } from '@/utils/sta';
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { api, Profile, Organization, Certification } from '@/services/api';
import Spinner from '@/components/Spinner';
import LevelBadge from '@/components/LevelBadge';
import { useAuth } from '@/contexts/AuthContext';
import { hasInstructorAccess } from '@/utils/userRole';
import { groupProfileCertifications } from '@/utils/profileCertifications';
import GlassBackground, { glassClear } from '@/components/GlassBackground';
import GlassCircle from '@/components/GlassCircle';
import LinkChips from '@/components/LinkChips';
import ProfileTours from '@/features/tour/ProfileTours';
import { useUserGrade } from '@/features/grade/store';
import { gradeColor } from '@/features/grade/grade';
import GradePill from '@/features/grade/GradePill';
import StripBackSlot from '@/components/StripBackSlot';
import { hasStatusSideStrip } from '@/utils/tabBarLayout';
import { Ionicons } from '@expo/vector-icons';
import { TideButton } from '@/components/tide';
import { usePaneBackground } from '@/features/split/SplitPane';

const T = Colors.tide;

function formatRecord(val: number | null, unit?: string): string {
  if (val === null || val === undefined) return '--';
  return unit ? `${val}${unit}` : String(val);
}

export type ProfileLogParams = { participantId: string; profileUserId: string; participantName: string; participantLevel: string; modal: string };

type Props = { userId: string; onClose: () => void; onOpenLog?: (params: ProfileLogParams) => void };

export default function UserProfileView({ userId, onClose, onOpenLog }: Props) {
  const paneBg = usePaneBackground();
  const insets = useSafeAreaInsets();
  // 접은 아이폰 듀오: 전체 화면으로 열리고(내용은 여백을 피함, app/_layout) 닫기는 여백의 상태 표시 아래 (뒤로가기 자리)
  const { width: windowWidth } = useWindowDimensions();
  const strip = hasStatusSideStrip(insets.right, windowWidth, Platform.OS); // 접은 듀오만 (펼친 화면은 제자리)
  const closeButton = (
    <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="프로필 닫기" hitSlop={8}
      style={({ pressed }) => pressed && { opacity: 0.6 }}>
      <GlassCircle size={40}><Ionicons name="close" size={20} color={T.text} /></GlassCircle>
    </Pressable>
  );

  const { user: me } = useAuth();
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const certificationGroups = groupProfileCertifications(certifications);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userInfo, setUserInfo] = useState<{ id: number; isTemporary?: boolean; nickname: string; name?: string; profileImage?: string } | null>(null);
  const grade = useUserGrade(userInfo && !userInfo.isTemporary ? userId : null);
  const [isMyStudent, setIsMyStudent] = useState(false);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [links, setLinks] = useState<{ name: string; url: string }[]>([]);

  useEffect(() => {
    let active = true;
    setIsMyStudent(false);
    setUserInfo(null);
    setLoading(true); setError(false); setProfile(null); setCertifications([]); setOrganization(null); setLinks([]);
    if (!userId) { setLoading(false); setError(true); return; }
    api.getUserProfile(userId)
      .then((res) => {
        if (!active) return;
        setProfile(res.profile);
        setCertifications(res.certifications ?? []);
        setLinks(res.links ?? []);
        setUserInfo(res.user);
        setIsMyStudent(res.isMyStudent ?? false);
        if (res.user.organization && res.user.organization.status !== 'rejected') {
          setOrganization(res.user.organization);
        }
      })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, me?.id, retry]);


  return (
    <View style={[styles.container, paneBg, { paddingTop: Platform.OS === 'ios' ? 16 : insets.top + 16, paddingBottom: insets.bottom }]}>
      {strip && <View pointerEvents="box-none" style={styles.stripClose}><StripBackSlot size={40} collapse>{closeButton}</StripBackSlot></View>}
      <StatusBar style="light" />

      {loading || error ? (
        <View style={styles.loadingArea}>
          {!strip && <Pressable style={styles.loadingClose} onPress={onClose} accessibilityRole="button" accessibilityLabel="프로필 닫기"><GlassCircle size={40}><Ionicons name="close" size={20} color={T.text} /></GlassCircle></Pressable>}
          {loading ? <Spinner /> : <>
            <Text style={styles.bioText}>프로필을 불러오지 못했습니다.</Text>
            <TideButton label="다시 시도" variant="glass" size="sm" onPress={() => setRetry(value => value + 1)} />
          </>}
        </View>
      ) : (
        <>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Profile Header */}
          <View style={styles.profileRow}>
            {/* 활동 등급: 테두리 등급 색 + 오른쪽 위 '프린이 Lv 1' (2026-11-20), 임시 사용자는 없음 */}
            <View style={[styles.avatarWrap, grade && { borderColor: gradeColor(grade), borderWidth: 3, padding: 1 }]}>
              {grade ? <GradePill grade={grade} size={12} style={styles.gradePill} /> : null}
              {userInfo?.profileImage ? (
                <Image source={{ uri: userInfo.profileImage }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarText}>{userInfo?.nickname?.charAt(0) ?? '?'}</Text>
                </View>
              )}
            </View>
            <View style={styles.nameArea}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>
                  {userInfo?.nickname ?? '사용자'}{userInfo?.isTemporary ? ' · 임시 사용자' : ''}{userInfo?.name && userInfo.name !== userInfo.nickname ? ` (${userInfo.name})` : ''}
                </Text>
                <LevelBadge level={profile?.badgeLevel ?? profile?.level} />
              </View>
              {certificationGroups.length ? certificationGroups.map((group, index) => (
                <View key={`${group.association}-${index}`}>
                  {group.labels.map((label, i) => <Text key={i} numberOfLines={1} style={styles.role}>{label}</Text>)}
                </View>
              )) : <Text style={styles.role}>보유 자격증 없음</Text>}
            </View>
            {!strip && <Pressable
              style={({ pressed }) => [styles.closeButton, glassClear, pressed && { opacity: 0.6 }]}
              onPress={onClose} accessibilityRole="button" accessibilityLabel="프로필 닫기"
            >
              <GlassBackground radius={20} interactive />
              <Ionicons name="close" size={20} color={T.text} />
            </Pressable>}
          </View>

          {/* Organization */}
          {organization && (profile?.level === 5 || profile?.level === '5' || profile?.level === 'A') && (
            <View style={styles.orgSection}>
              <Text style={styles.orgLabel}>소속단체</Text>
              <Text style={styles.orgName}>{organization.name}</Text>
            </View>
          )}

          {/* Bio */}
          {profile?.description ? (
            <View style={styles.bioSection}>
              {profile.description.split('\n').map((line, i) => (
                <Text key={i} style={styles.bioText}>{line}</Text>
              ))}
            </View>
          ) : null}

          <LinkChips links={links} />

          <View style={styles.divider} />

          {/* Info */}
          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>발사이즈</Text>
              <Text style={styles.infoValue}>
                {profile?.shoesSize ?? '--'}{profile?.finSize ? ` / ${profile.finSize}` : ''}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Diving Records */}
          <View style={[styles.recordSection, styles.recordCard]}>
            <View style={styles.recordRow}>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>STA</Text>
                <Text style={styles.recordValue}>{formatSta(profile?.sta)}</Text>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>DYNB</Text>
                <Text style={styles.recordValue}>{formatRecord(profile?.dynb ?? null, 'm')}</Text>
              </View>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>DYN</Text>
                <Text style={styles.recordValue}>{formatRecord(profile?.dyn ?? null, 'm')}</Text>
              </View>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>DNF</Text>
                <Text style={styles.recordValue}>{formatRecord(profile?.dnf ?? null, 'm')}</Text>
              </View>
            </View>
            <View style={{ height: 6 }} />
            <View style={styles.recordRow}>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>FIM</Text>
                <Text style={styles.recordValue}>{formatRecord(profile?.fim ?? null, 'm')}</Text>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>CWTB</Text>
                <Text style={styles.recordValue}>{formatRecord(profile?.cwtb ?? null, 'm')}</Text>
              </View>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>CWT</Text>
                <Text style={styles.recordValue}>{formatRecord(profile?.cwt ?? null, 'm')}</Text>
              </View>
              <View style={styles.recordItem}>
                <Text style={styles.recordLabel}>CNF</Text>
                <Text style={styles.recordValue}>{formatRecord(profile?.cnf ?? null, 'm')}</Text>
              </View>
            </View>
          </View>

          <ProfileTours userId={userId} />
        </ScrollView>

        {onOpenLog && hasInstructorAccess(me?.level) && isMyStudent && userInfo && (
          <View style={styles.bottomArea}>
            <TideButton
              label="다이빙 로그"
              variant="main"
              onPress={() => onOpenLog({
                  participantId: String(userInfo.id),
                  profileUserId: userId,
                  participantName: userInfo.name ? `${userInfo.nickname} (${userInfo.name})` : userInfo.nickname,
                  participantLevel: profile?.level != null ? String(profile.badgeLevel ?? profile.level) : '',
                  modal: '1',
              })}
            />
          </View>
        )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  stripClose: { position: 'absolute', top: 0, left: 0, zIndex: 10 }, // 자리 기준점 (버튼은 StripBackSlot이 여백으로 옮김; 오른쪽 끝에 두면 화면 밖으로 재져서 안 그려짐)
  loadingClose: { position: 'absolute', top: 0, right: 20, padding: 10 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 }, // 위 12: 사진 오른쪽 위 등급 알약이 잘리지 않게
  profileRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 20 },
  gradePill: { position: 'absolute', top: -10, right: -18, zIndex: 1 },
  avatarWrap: {
    marginRight: 16, borderWidth: 2, borderColor: T.glassBorder,
    borderRadius: 42, padding: 2,
  },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  avatarPlaceholder: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: T.cardStrong,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontFamily: 'SUIT-Bold', fontSize: 32, color: T.text },
  nameArea: { flex: 1, justifyContent: 'center', height: 84 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  name: { fontFamily: 'SUIT-Bold', fontSize: 22, letterSpacing: -0.5, color: T.text },
  role: { fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textSub },
  closeButton: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  orgSection: { marginBottom: 16 },
  orgLabel: { fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.textMute, marginBottom: 4 },
  orgName: { fontFamily: 'SUIT-SemiBold', fontSize: 15, color: T.text },
  bioSection: { marginBottom: 20 },
  bioText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textSub, lineHeight: 24 },
  divider: { height: 1, backgroundColor: T.divider, marginVertical: 20 },
  infoSection: { gap: 10 },
  infoRow: { flexDirection: 'row', alignItems: 'center' },
  infoLabel: { fontFamily: 'SUIT-SemiBold', fontSize: 14, color: T.textMute, width: 80 },
  infoValue: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.text },
  recordSection: { gap: 10 },
  recordCard: { backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 22, padding: 18 },
  recordRow: { flexDirection: 'row' },
  recordItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  recordLabel: { fontFamily: 'SUIT-SemiBold', fontSize: 12, color: T.textMute, width: 46 },
  recordValue: { fontFamily: 'SUIT-Regular', fontSize: 17, color: T.text },
  bottomArea: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
});
