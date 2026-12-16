import { loadDebriefingPage } from '@/utils/debriefingPage';
import { achievementValueText, requirementLabel } from '@/utils/achievementValue';
import ProfileLink from '@/components/ProfileLink';
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, Pressable, ScrollView, FlatList, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { useAppRouter, useScreenParams, usePaneBackground } from '@/features/split/SplitPane';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { api, UserLicense, AchievementRequirement, DebriefingItem } from '@/services/api';
import Spinner from '@/components/Spinner';
import LevelBadge from '@/components/LevelBadge';
import { useAuth } from '@/contexts/AuthContext';
import GlassCircle from '@/components/GlassCircle';
import GlassBackground, { glassClear } from '@/components/GlassBackground';
import StripBackSlot from '@/components/StripBackSlot';
import { Ionicons } from '@expo/vector-icons';

const T = Colors.tide;

type Section = {
  group: AchievementRequirement;
  data: AchievementRequirement[];
};

const ASSOC_PRIORITY: Record<string, number> = {
  AIDA: 1, PADI: 2, PSA: 3, SSI: 4, CMAS: 5, SNSI: 6,
  RAID: 7, PFI: 8, FII: 9, AFIA: 10, UTA: 11, IANTD: 12,
};

const PAGE_SIZE = 10;
const MAX_RENDERED = 50;

function getLicenseSortKey(lic: UserLicense): string {
  const statusOrder = lic.status === 'IN_PROGRESS' ? '0' : '1';
  const assocCode = lic.license?.association?.code || '';
  const priority = String(ASSOC_PRIORITY[assocCode] ?? 99).padStart(2, '0');
  return `${statusOrder}_${priority}_${lic.licenseId}`;
}

function buildSections(requirements: AchievementRequirement[], allCompleted: boolean): Section[] {
  const result: Section[] = [];
  let currentSection: Section | null = null;
  for (const req of requirements) {
    if (req.reqType === 'GROUP') {
      currentSection = { group: req, data: [] };
      result.push(currentSection);
    } else if (currentSection) {
      const item = allCompleted ? { ...req, isCompleted: true } : req;
      currentSection.data.push(item);
    } else {
      currentSection = {
        group: { id: 0, name: '', nameKo: '', reqGroup: 'PERFORMANCE', reqType: 'GROUP', code: null, unit: '', minValue: null, displayValue: null, isOptional: false, isCompleted: false, completedAt: null, completedBy: null, completedByMe: false },
        data: [allCompleted ? { ...req, isCompleted: true } : req],
      };
      result.push(currentSection);
    }
  }
  return result;
}

function formatDebriefingDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export default function AchievementScreen() {
  const paneBg = usePaneBackground();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const { user } = useAuth();
  const { participantId, profileUserId, participantName, participantLevel, modal } = useScreenParams<{
    participantId: string;
    profileUserId?: string;
    participantName: string;
    participantLevel?: string;
    modal?: string;
  }>();
  const isModal = modal === '1';
  // Android modals cover the status bar; iOS sheets already sit below it.
  const topPadding = isModal ? 16 + (Platform.OS === 'android' ? insets.top : 0) : insets.top;

  const [licenses, setLicenses] = useState<UserLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Debriefing pagination
  const [debriefings, setDebriefings] = useState<DebriefingItem[]>([]);
  const [debriefingPage, setDebriefingPage] = useState(1);
  const [debriefingHasMore, setDebriefingHasMore] = useState(true);
  const [debriefingLoading, setDebriefingLoading] = useState(false);

  const fetchData = () => {
    if (!participantId) return;
    api.getUserAchievements(Number(participantId))
      .then((res) => setLicenses(res.licenses ?? []))
      .catch((e) => {
        if (!e._handled) Alert.alert('오류', '라이센스 정보를 불러올 수 없습니다.');
      })
      .finally(() => setLoading(false));
  };

  const fetchDebriefings = useCallback((page: number) => {
    if (!participantId || debriefingLoading) return;
    setDebriefingLoading(true);
    loadDebriefingPage((nextPage) => api.getDebriefings(Number(participantId), nextPage, PAGE_SIZE), page)
      .then((res) => {
        setDebriefings((prev) => {
          const merged = page === 1 ? res.debriefings : [...prev, ...res.debriefings];
          // 상단 오래된 데이터 제거
          if (merged.length > MAX_RENDERED) {
            return merged.slice(merged.length - MAX_RENDERED);
          }
          return merged;
        });
        setDebriefingHasMore(res.hasMore);
        setDebriefingPage(res.page);
      })
      .catch(() => {})
      .finally(() => setDebriefingLoading(false));
  }, [participantId, debriefingLoading]);

  useEffect(() => { fetchData(); }, [participantId]);
  useEffect(() => { if (participantId) fetchDebriefings(1); }, [participantId]);

  const sortedLicenses = useMemo(
    () => [...licenses]
      .filter((lic) => lic.status !== 'COMPLETED')
      .sort((a, b) => getLicenseSortKey(a).localeCompare(getLicenseSortKey(b))),
    [licenses]
  );

  const isSectionCompleted = (section: Section): boolean => {
    return section.data.every((c) => c.isOptional || c.isCompleted);
  };

  const renderRequirement = (item: AchievementRequirement, grouped: boolean) => {
    const isMeasure = item.reqType === 'MEASURE';
    if (isMeasure) {
      return (
        <View key={item.id} style={[styles.measureRow, grouped && styles.groupedItem]}>
          <View style={styles.measureInfo}>
            <Text style={[styles.measureLabel, item.isCompleted && styles.completedText]}>{item.name}</Text>
            <Text style={styles.measureValue}>
              {item.measuredValue == null ? '미입력' : `${achievementValueText(item.measuredValue, item.unit)}${item.unit === 'SEC' ? '' : ' m'}`}
            </Text>
            {item.displayValue && (
              <Text style={[styles.measureValue, item.isCompleted && styles.completedText]}>{item.displayValue}</Text>
            )}
          </View>
          <View style={[styles.checkCircle, item.isCompleted ? styles.checkDone : styles.checkUndone]}>
            <Text style={[styles.checkMark, item.isCompleted ? styles.checkMarkDone : styles.checkMarkUndone]}>✓</Text>
          </View>
        </View>
      );
    }
    return (
      <View key={item.id} style={[styles.skillRow, grouped && styles.groupedItem]}>
        <Text style={[styles.skillName, item.isCompleted && styles.completedText]}>
          {requirementLabel(item)}
        </Text>
        <View style={[styles.checkCircle, item.isCompleted ? styles.checkDone : styles.checkUndone]}>
          <Text style={[styles.checkMark, item.isCompleted ? styles.checkMarkDone : styles.checkMarkUndone]}>✓</Text>
        </View>
      </View>
    );
  };

  const renderLicenseCard = (lic: UserLicense) => {
    const isExpanded = expandedId === lic.id;
    const isCompleted = lic.status === 'COMPLETED';
    const licenseName = lic.license?.nameKo || lic.license?.name || lic.licenseNameKo || lic.licenseName;
    const allSections = buildSections(lic.requirements, isCompleted);
    const sections = showCompleted
      ? allSections
      : allSections.map((s) => ({ ...s, data: s.data.filter((d) => !d.isCompleted) })).filter((s) => s.data.length > 0);

    return (
      <View key={lic.id} style={[styles.licenseCard, isExpanded && styles.licenseCardExpanded]}>
        <Pressable
          style={styles.licenseHeader}
          onPress={() => setExpandedId(isExpanded ? null : lic.id)}
        >
          <View style={styles.licenseHeaderLeft}>
            <Text style={styles.licenseName}>{licenseName}</Text>
            <View style={[styles.statusBadge, isCompleted ? styles.statusCompleted : styles.statusInProgress]}>
              <Text style={[styles.statusText, isCompleted ? styles.statusTextCompleted : styles.statusTextInProgress]}>
                {isCompleted ? '취득완료' : '진행중'}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-down" size={16} color={T.textMute} style={[styles.expandArrow, isExpanded && styles.expandArrowOpen]} />
        </Pressable>

        {isExpanded && (
          <ScrollView
            style={styles.licenseBody}
            contentContainerStyle={styles.licenseBodyContent}
            showsVerticalScrollIndicator={true}
          >
            {sections.map((section, idx) => {
              const done = isSectionCompleted(section);
              return (
                <View key={section.group.id || idx}>
                  {!!section.group.name && <View style={styles.groupRow}>
                    <Text style={styles.groupName}>{requirementLabel(section.group)}</Text>
                    <View style={[styles.checkCircle, done ? styles.checkDone : styles.checkUndone]}>
                      <Text style={[styles.checkMark, done ? styles.checkMarkDone : styles.checkMarkUndone]}>✓</Text>
                    </View>
                  </View>}
                  {section.data.map((item) => renderRequirement(item, !!section.group.name))}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    );
  };

  const renderDebriefingItem = ({ item }: { item: DebriefingItem }) => item.content?.trim() ? (
    <View style={styles.debriefingCard}>
      <Text style={styles.debriefingMeta}>
        {item.createdByName} 강사  ·  {formatDebriefingDate(item.createdAt)}
      </Text>
      <Text style={styles.debriefingContent}>{item.content}</Text>
    </View>
  ) : null;

  const handleLoadMore = () => {
    if (debriefingHasMore && !debriefingLoading) {
      fetchDebriefings(debriefingPage + 1);
    }
  };

  const ListFooter = () => {
    if (debriefingLoading && debriefingPage > 1) {
      return (
        <View style={styles.loadMoreArea}>
          <ActivityIndicator size="small" color={T.textSub} />
        </View>
      );
    }
    return null;
  };

  return (
    <View style={[styles.container, paneBg, { paddingTop: topPadding, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      <View style={styles.header}>
        {isModal ? (
          <View style={{ width: 40 }} />
        ) : (
          <StripBackSlot size={40}>
            <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
              <GlassCircle size={40}>
                <Ionicons name="chevron-back" size={20} color={T.text} />
              </GlassCircle>
            </Pressable>
          </StripBackSlot>
        )}
        <View style={styles.headerCenter}>
          <ProfileLink userId={profileUserId} label={participantName}><Text style={styles.headerTitle}>{participantName}</Text></ProfileLink>
          {participantLevel ? <LevelBadge level={participantLevel} size={20} /> : null}
        </View>
        {isModal ? (
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.closeButton, glassClear, pressed && { opacity: 0.6 }]}>
            <GlassBackground radius={20} interactive />
            <Ionicons name="close" size={20} color={T.text} />
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : expandedId !== null ? (
        <View style={styles.expandedContainer}>
          {(() => {
            const lic = sortedLicenses.find((l) => l.id === expandedId);
            if (!lic) return null;
            return renderLicenseCard(lic);
          })()}
        </View>
      ) : (
        <View style={styles.mainContent}>
          {/* 라이센스 카드 영역 */}
          <View style={styles.licenseSectionHeader}>
            <Text style={styles.licenseSectionTitle}>자격증 진행 정보</Text>
            <Pressable style={styles.segmentWrap} onPress={() => setShowCompleted((v) => !v)}>
              <View style={[styles.segmentItem, !showCompleted && styles.segmentItemActive]}>
                <Text style={[styles.segmentText, !showCompleted && styles.segmentTextActive]}>To-Do</Text>
              </View>
              <View style={[styles.segmentItem, showCompleted && styles.segmentItemActive]}>
                <Text style={[styles.segmentText, showCompleted && styles.segmentTextActive]}>All</Text>
              </View>
            </Pressable>
          </View>
          <View style={styles.licenseSection}>
            {sortedLicenses.length === 0 ? (
              <View style={styles.emptyArea}>
                <Text style={styles.emptyText}>진행중인 라이센스가 없습니다.</Text>
              </View>
            ) : (
              sortedLicenses.map((lic) => renderLicenseCard(lic))
            )}
          </View>

          {/* 디브리핑 기록 영역 */}
          <Text style={styles.debriefingSectionTitle}>디브리핑 기록</Text>
          <FlatList
            data={debriefings}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderDebriefingItem}
            ListFooterComponent={ListFooter}
            ListEmptyComponent={
              !debriefingLoading ? (
                <Text style={styles.debriefingEmptyList}>디브리핑 기록이 없습니다.</Text>
              ) : undefined
            }
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            windowSize={5}
            maxToRenderPerBatch={10}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}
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
  closeButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyArea: { alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
  emptyText: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute },
  mainContent: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  licenseSectionHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 12,
  },
  licenseSectionTitle: {
    fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text,
  },
  segmentWrap: {
    flexDirection: 'row', backgroundColor: T.glass,
    borderWidth: 1, borderColor: T.glassBorder,
    borderRadius: 17, padding: 3, overflow: 'hidden',
  },
  segmentItem: {
    paddingHorizontal: 12, height: 26, justifyContent: 'center',
    borderRadius: 13,
  },
  segmentItemActive: {
    backgroundColor: T.main,
  },
  segmentText: {
    fontFamily: 'SUIT-Bold', fontSize: 12, color: T.textSub,
  },
  segmentTextActive: {
    color: T.onMain,
  },
  licenseSection: { marginBottom: 8 },
  expandedContainer: { flex: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 },

  // License card
  licenseCard: {
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.cardBorder,
    borderRadius: 20,
    marginBottom: 10,
    overflow: 'hidden',
  },
  licenseCardExpanded: {
    flex: 1,
    marginBottom: 0,
  },
  licenseHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingVertical: 16,
  },
  licenseHeaderLeft: {
    flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10,
  },
  licenseName: {
    fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text,
    flexShrink: 1,
  },
  statusBadge: {
    paddingHorizontal: 9, height: 22, justifyContent: 'center', borderRadius: 11,
  },
  statusCompleted: {
    backgroundColor: T.mainSoft,
  },
  statusInProgress: {
    backgroundColor: T.electricSoft,
  },
  statusText: {
    fontFamily: 'SUIT-Bold', fontSize: 11,
  },
  statusTextCompleted: {
    color: T.main,
  },
  statusTextInProgress: {
    color: T.electricText,
  },
  expandArrow: {
    marginLeft: 8,
  },
  expandArrowOpen: {
    transform: [{ rotate: '180deg' }],
  },

  // License body (expanded)
  licenseBody: {
    borderTopWidth: 1, borderTopColor: T.divider,
  },
  licenseBodyContent: {
    paddingHorizontal: 18, paddingBottom: 18,
  },
  groupRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, marginTop: 4,
  },
  groupName: {
    fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text, flex: 1,
  },
  groupedItem: { paddingLeft: 28 },
  skillRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 7, paddingLeft: 16,
  },
  skillName: {
    fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textSub, flex: 1,
  },
  measureRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 7, paddingLeft: 16,
  },
  measureInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  measureLabel: {
    fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.textSub,
  },
  completedText: { color: T.textMute, textDecorationLine: 'line-through' },
  measureValue: {
    fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textMute,
  },
  checkCircle: {
    width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center', marginLeft: 10,
  },
  checkDone: { backgroundColor: T.main },
  checkUndone: { backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder },
  checkMark: { fontSize: 12, fontWeight: 'bold' },
  checkMarkDone: { color: T.onMain },
  checkMarkUndone: { color: T.textFaint },

  // Debriefing
  debriefingSectionTitle: {
    fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text,
    marginTop: 24, marginBottom: 12,
  },
  debriefingCard: {
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder,
    borderRadius: 20, padding: 16, marginBottom: 10,
  },
  debriefingTitle: {
    fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text,
    marginBottom: 6,
  },
  debriefingMeta: {
    fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute,
    marginBottom: 10,
  },
  debriefingContent: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textSub,
    lineHeight: 20,
  },
  debriefingEmpty: {
    fontFamily: 'SUIT-Regular', fontSize: 13, color: T.textFaint,
    fontStyle: 'italic',
  },
  debriefingEmptyList: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textMute,
    textAlign: 'center', paddingTop: 20,
  },
  loadMoreArea: {
    paddingVertical: 16, alignItems: 'center',
  },
});
