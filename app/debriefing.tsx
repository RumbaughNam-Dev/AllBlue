import { useVisibleKeyboardInput } from '@/hooks/useVisibleKeyboardInput';
import { achievementValueText, parseAchievementValue, requirementLabel } from '@/utils/achievementValue';
import ProfileLink from '@/components/ProfileLink';
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, SectionList, TextInput, Pressable, Alert,
  KeyboardAvoidingView, Platform, Animated, Keyboard, TouchableWithoutFeedback, ScrollView,
} from 'react-native';
import { useAppRouter, useScreenParams, usePaneBackground } from '@/features/split/SplitPane';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';
import { api, UserLicense, AchievementRequirement } from '@/services/api';
import Spinner from '@/components/Spinner';
import GlassCircle from '@/components/GlassCircle';
import type { TextInputInstance } from 'react-native';
import StripBackSlot from '@/components/StripBackSlot';
import { Ionicons } from '@expo/vector-icons';
import { TideButton, TideCard, TideTag } from '@/components/tide';

// TIDE 리스킨 (2026-12-16): 저장은 화면의 핵심 행동이라 메인 캡슐
const T = Colors.tide;

function RequirementItem({ item, passed, disabled, onToggle, onUncheck }: {
  item: AchievementRequirement;
  passed: boolean;
  disabled: boolean;
  onToggle: (id: number, passed: boolean) => void;
  onUncheck: (id: number) => Promise<{ success: boolean; message?: string }>;
}) {
  const [busy, setBusy] = useState(false);
  const strikeAnim = useRef(new Animated.Value(passed ? 1 : 0)).current;
  const checkAnim = useRef(new Animated.Value(passed ? 1 : 0)).current;
  const [textWidth, setTextWidth] = useState(0);

  const animateCheck = () => {
    Animated.sequence([
      Animated.timing(strikeAnim, { toValue: 1, duration: 300, useNativeDriver: false }),
      Animated.spring(checkAnim, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]).start();
  };

  const animateUncheck = () => {
    Animated.parallel([
      Animated.timing(checkAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(strikeAnim, { toValue: 0, duration: 200, useNativeDriver: false }),
    ]).start();
  };

  const handlePress = async () => {
    if (busy || disabled) return;
    Keyboard.dismiss();
    const next = !passed;

    if (!next && item.isCompleted) {
      // 원래 통과였던 항목 체크 해제 → 즉시 API 호출
      setBusy(true);
      try {
        const result = await onUncheck(item.id);
        if (!result.success) {
          Alert.alert('알림', result.message || '취소 처리에 실패했습니다.');
          return;
        }
        onToggle(item.id, false);
        animateUncheck();
      } catch {
        Alert.alert('오류', '취소 처리에 실패했습니다.');
      } finally {
        setBusy(false);
      }
    } else {
      onToggle(item.id, next);
      if (next) animateCheck();
      else animateUncheck();
    }
  };

  const textColor = strikeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255,255,255,0.85)', 'rgba(255,255,255,0.35)'],
  });

  const checkScale = checkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const strikeActualWidth = strikeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, textWidth],
  });

  const displayText = requirementLabel(item) + (item.displayValue ? ` (${item.displayValue})` : '');

  return (
    <Pressable style={styles.requirementRow} onPress={handlePress} disabled={busy || disabled} accessibilityRole="checkbox" accessibilityState={{ checked: passed, disabled: busy || disabled }}>
      <View style={styles.reqDot} />
      <View style={styles.reqTextWrap}>
        <Animated.Text style={[styles.requirementText, { color: textColor }]}>
          {displayText}
        </Animated.Text>
        {/* 글자 폭 측정용 (숨겨진 텍스트) */}
        <Text
          style={[styles.requirementText, styles.measureText]}
          onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
        >
          {displayText}
        </Text>
        <Animated.View style={[styles.strikeLine, { width: strikeActualWidth }]} />
      </View>
      <View style={styles.checkCircleUndone}>
        <Text style={styles.checkMarkUndone}>✓</Text>
      </View>
      <Animated.View style={[styles.checkCircleDone, { transform: [{ scale: checkScale }], position: 'absolute', right: 0 }]}>
        <Text style={styles.checkMark}>✓</Text>
      </Animated.View>
    </Pressable>
  );
}

export default function DebriefingScreen() {
  const paneBg = usePaneBackground();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const { scheduleId, participantId, profileUserId, participantName, isGuest, participantCategory } = useScreenParams<{
    scheduleId: string;
    participantId: string;
    profileUserId?: string;
    participantName: string;
    isGuest?: string;
    participantCategory?: string;
  }>();
  const guestUser = isGuest === '1';
  const keyboardInput = useVisibleKeyboardInput();
  const memoRef = useRef<TextInputInstance | null>(null);
  const valueRefs = useRef(new Map<number, TextInputInstance>());

  const [licenses, setLicenses] = useState<UserLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [memo, setMemo] = useState('');
  const [valueDrafts, setValueDrafts] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [passedIds, setPassedIds] = useState<Set<number>>(new Set());
  const [showCompleted, setShowCompleted] = useState(false);
  // 원래 통과 상태였던 항목 id를 기억
  const [originalCompletedIds, setOriginalCompletedIds] = useState<Set<number>>(new Set());

  const handleUncheck = useCallback(async (id: number): Promise<{ success: boolean; message?: string }> => {
    try {
      const result = await api.toggleAchievement(id, Number(participantId), false);
      if (result.success) {
        setLicenses((prev) => prev.map((lic) => ({ ...lic, requirements: lic.requirements.map((req) =>
          req.id === id ? { ...req, isCompleted: false, completedByMe: false } : req) })));
      }
      return result;
    } catch (e: any) {
      return { success: false, message: e.message || '취소 처리에 실패했습니다.' };
    }
  }, [participantId]);

  const handleRequirementToggle = useCallback((id: number, passed: boolean) => {
    const wasOriginallyCompleted = originalCompletedIds.has(id);

    if (wasOriginallyCompleted) {
      // 원래 통과였던 항목: 해제는 즉시 API 호출로 처리됨
      // 다시 체크하면 passedIds에 추가 (재통과 처리)
      if (passed) {
        setPassedIds((prev) => new Set(prev).add(id));
      } else {
        setPassedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
      return;
    } else {
      // 원래 미통과였던 항목: 체크하면 passedIds에 추가, 해제하면 제거
      setPassedIds((prev) => {
        const next = new Set(prev);
        if (passed) next.add(id);
        else next.delete(id);
        return next;
      });
    }
  }, [originalCompletedIds]);

  useEffect(() => {
    if (!participantId || guestUser || participantCategory !== 'CERTIFICATION') {
      setLoading(false);
      return;
    }
    api.getUserAchievements(Number(participantId))
      .then((res) => {
        setLicenses(res.licenses ?? []);
        // 원래 통과 상태 기억
        const completedSet = new Set<number>();
        for (const lic of res.licenses ?? []) {
          for (const req of lic.requirements) {
            if (req.isCompleted) completedSet.add(req.id);
          }
        }
        setOriginalCompletedIds(completedSet);
      })
      .catch((e) => {
        if (!e._handled) Alert.alert('오류', '정보를 불러올 수 없습니다.');
      })
      .finally(() => setLoading(false));
  }, [participantId, participantCategory]);

  const inProgressLicense = useMemo(
    () => licenses.find((lic) => lic.status === 'IN_PROGRESS'),
    [licenses]
  );

  const uncompletedItems = useMemo(() => {
    if (!inProgressLicense) return [];
    return inProgressLicense.requirements.filter(
      (r) => r.reqType !== 'GROUP' && !r.isCompleted
    );
  }, [inProgressLicense]);

  type ReqSection = { groupName: string; data: AchievementRequirement[] };

  const filteredSections = useMemo((): ReqSection[] => {
    if (!inProgressLicense) return [];
    const sections: ReqSection[] = [];
    let current: ReqSection | null = null;
    for (const req of inProgressLicense.requirements) {
      if (req.reqType === 'GROUP') {
        current = { groupName: requirementLabel(req), data: [] };
        sections.push(current);
      } else {
        if (!current) { current = { groupName: '', data: [] }; sections.push(current); }
        if (showCompleted || !req.isCompleted) {
          current.data.push(req);
        }
      }
    }
    return sections.filter((s) => s.data.length > 0);
  }, [inProgressLicense, showCompleted]);

  const handleSave = async () => {
    Keyboard.dismiss();
    if (saving) return;
    // Validate every draft before persisting any changes.
    let values: { id: number; value: number | null }[];
    try {
      values = (inProgressLicense?.requirements ?? [])
        .filter((item) => Object.prototype.hasOwnProperty.call(valueDrafts, item.id))
        .map((item) => ({ id: item.id, value: parseAchievementValue(valueDrafts[item.id], item.unit) }));
    } catch (error: any) {
      Alert.alert('입력 확인', error.message);
      return;
    }
    setSaving(true);
    try {
      for (const entry of values) {
        const result = await api.saveAchievementValue(entry.id, Number(participantId), entry.value);
        if (!result.success) { Alert.alert('알림', result.message || '수치 저장에 실패했습니다.'); return; }
      }
      // 새로 체크한 요건 통과 처리 (체크 해제는 터치 시 즉시 처리됨)
      const passPromises = Array.from(passedIds).map((reqId) =>
        api.toggleAchievement(reqId, Number(participantId), true)
      );
      if (passPromises.length > 0) {
        const results = await Promise.all(passPromises);
        const failed = results.find((r) => !r.success);
        if (failed) {
          Alert.alert('알림', failed.message || '일부 처리에 실패했습니다.');
          return;
        }
      }

      // 과정 체크/수치와 별개로, 메모가 있을 때만 디브리핑을 생성합니다.
      if (memo.trim()) {
        const result = await api.saveDebriefing(Number(scheduleId), Number(participantId), memo.trim());
        if (!result.success) { Alert.alert('알림', '디브리핑 저장에 실패했습니다.'); return; }
      }

      Alert.alert('알림', '저장되었습니다.', [{ text: '확인', onPress: () => router.back() }]);
    } catch (e: any) {
      if (!e._handled) Alert.alert('오류', '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const licenseName = inProgressLicense?.license?.nameKo
    || inProgressLicense?.license?.name
    || inProgressLicense?.licenseNameKo
    || inProgressLicense?.licenseName;

  const memoEditor = (
    <View style={styles.memoSection}>
      <Text style={styles.memoLabel}>디브리핑 메모</Text>
      <TextInput
        ref={memoRef}
        onFocus={() => keyboardInput.focus(memoRef.current)}
        onBlur={() => keyboardInput.blur(memoRef.current)}
        style={styles.memoInput}
        placeholder="오늘 교육 내용, 피드백, 다음 시간 목표 등을 기록하세요."
        placeholderTextColor={T.placeholder}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
        value={memo}
        onChangeText={setMemo}
        editable={!saving}
      />
    </View>
  );

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
    <KeyboardAvoidingView
      style={[styles.container, paneBg, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <StatusBar style="light" />

      <View style={styles.header}>
        <StripBackSlot size={40}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle size={40}>
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>디브리핑</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.loadingArea}><Spinner /></View>
      ) : (
        <>
          {/* 상단 정보 + 과정성취표 */}
          <View style={styles.topArea}>
            <TideCard style={styles.infoSection}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>이름</Text>
                <ProfileLink userId={profileUserId} label={participantName}><Text style={styles.infoValue}>{participantName}</Text></ProfileLink>
              </View>
              {inProgressLicense && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>자격증 과정</Text>
                  <View style={styles.licenseInfo}>
                    <Text style={styles.infoValue}>{licenseName}</Text>
                    <TideTag label="진행중" tone="electric" />
                  </View>
                </View>
              )}
            </TideCard>

            {!guestUser && inProgressLicense ? (
              <>
                <View style={styles.divider} />
                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionTitle}>과정성취표</Text>
                  <Pressable style={styles.segmentWrap} onPress={() => { Keyboard.dismiss(); setShowCompleted((v) => !v); }}>
                    <View style={[styles.segmentItem, !showCompleted && styles.segmentItemActive]}>
                      <Text style={[styles.segmentText, !showCompleted && styles.segmentTextActive]}>To-Do</Text>
                    </View>
                    <View style={[styles.segmentItem, showCompleted && styles.segmentItemActive]}>
                      <Text style={[styles.segmentText, showCompleted && styles.segmentTextActive]}>All</Text>
                    </View>
                  </Pressable>
                </View>

                <SectionList
                  ref={keyboardInput.listRef}
                  onLayout={keyboardInput.onLayout}
                  onScroll={keyboardInput.onScroll}
                  scrollEventThrottle={16}
                  removeClippedSubviews={false}
                  sections={filteredSections}
                  extraData={{ valueDrafts, passedIds, saving, memo }}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="none"
                  ListFooterComponent={memoEditor}
                  keyExtractor={(item) => String(item.id)}
                  renderSectionHeader={({ section }) => section.groupName ? (
                    <View style={styles.stickyGroupHeader}>
                      <Text style={styles.groupHeaderText}>{section.groupName}</Text>
                    </View>
                  ) : null}
                  renderItem={({ item, section }) => (
                    <View style={section.groupName ? styles.groupedItem : undefined}>
                      <RequirementItem item={item} passed={passedIds.has(item.id) || item.isCompleted} disabled={saving} onToggle={handleRequirementToggle} onUncheck={handleUncheck} />
                      {item.reqType === 'MEASURE' && (
                        <View style={styles.valueRow}>
                          <TextInput
                            ref={(input) => { if (input) valueRefs.current.set(item.id, input); else valueRefs.current.delete(item.id); }}
                            onFocus={() => keyboardInput.focus(valueRefs.current.get(item.id) ?? null)}
                            onBlur={() => keyboardInput.blur(valueRefs.current.get(item.id) ?? null)}
                            style={styles.valueInput}
                            accessibilityLabel={`${item.name} 기록`}
                            placeholder={item.unit === 'SEC' ? '분:초 (예: 4:01)' : '수치 입력'}
                            placeholderTextColor={T.placeholder}
                            keyboardType={item.unit === 'SEC' ? 'numbers-and-punctuation' : 'decimal-pad'}
                            value={valueDrafts[item.id] ?? achievementValueText(item.measuredValue, item.unit)}
                            onChangeText={(text) => setValueDrafts((prev) => ({ ...prev, [item.id]: text }))}
                            editable={!saving}
                          />
                          <Text style={styles.valueUnit}>{item.unit === 'SEC' ? '분:초' : item.unit === 'METER' ? 'm' : item.unit}</Text>
                        </View>
                      )}
                    </View>
                  )}
                  stickySectionHeadersEnabled={true}
                  showsVerticalScrollIndicator={true}
                  style={styles.requirementsList}
                  contentContainerStyle={styles.requirementsContent}
                />
              </>
            ) : (
              <ScrollView ref={keyboardInput.scrollRef} onLayout={keyboardInput.onLayout} onScroll={keyboardInput.onScroll} scrollEventThrottle={16} style={styles.requirementsList} keyboardShouldPersistTaps="handled" keyboardDismissMode="none">
                <View style={styles.divider} />
                {memoEditor}
              </ScrollView>
            )}
          </View>

          {/* 하단 */}
          <View style={[styles.bottomArea, { paddingBottom: insets.bottom + 12 }]}>
            <TideButton label={saving ? '저장 중...' : '저장'} onPress={handleSave} disabled={saving} />
          </View>
        </>
      )}
    </KeyboardAvoidingView>
    </TouchableWithoutFeedback>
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
  loadingArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  topArea: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  infoSection: { gap: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center' },
  infoLabel: {
    fontFamily: 'SUIT-SemiBold', fontSize: 13, color: T.textMute,
    width: 80,
  },
  infoValue: {
    fontFamily: 'SUIT-Bold', fontSize: 15, color: T.text,
  },
  licenseInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  divider: { height: 0, marginVertical: 12 },
  sectionTitleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text,
  },
  // 세그먼트: 글래스 캡슐 트랙 안에 선택된 칸만 메인 알약
  segmentWrap: {
    flexDirection: 'row', backgroundColor: T.glass,
    borderWidth: 1, borderColor: T.glassBorder,
    borderRadius: 17, padding: 3,
  },
  segmentItem: {
    height: 26, paddingHorizontal: 12, justifyContent: 'center',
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

  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, marginBottom: 12 },
  valueInput: { flex: 1, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder, color: T.text, fontFamily: 'SUIT-Regular', fontSize: 15 },
  valueUnit: { fontFamily: 'SUIT-Regular', color: T.textSub, fontSize: 13, minWidth: 40 },
  requirementsList: { flex: 1 },
  requirementsContent: { paddingBottom: 8 },
  stickyGroupHeader: {
    backgroundColor: T.bg,
    paddingVertical: 8,
  },
  groupHeaderText: {
    fontFamily: 'SUIT-Bold', fontSize: 16, color: T.text,
  },
  groupedItem: { paddingLeft: 16 },
  requirementRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingLeft: 4,
  },
  reqDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: T.textFaint,
    marginRight: 10,
  },
  reqTextWrap: {
    flex: 1, justifyContent: 'center',
  },
  requirementText: {
    fontFamily: 'SUIT-Regular', fontSize: 15, color: 'rgba(255,255,255,0.85)',
  },
  measureText: {
    position: 'absolute', opacity: 0, alignSelf: 'flex-start',
  },
  strikeLine: {
    position: 'absolute', left: 0, top: '50%',
    height: 1.5, backgroundColor: T.textMute,
  },
  checkCircleUndone: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
    alignItems: 'center', justifyContent: 'center',
    marginLeft: 10,
  },
  checkMarkUndone: {
    fontSize: 12, fontWeight: 'bold', color: T.textFaint,
  },
  checkCircleDone: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: T.main,
    alignItems: 'center', justifyContent: 'center',
    marginLeft: 10,
  },
  checkMark: {
    fontSize: 12, fontWeight: 'bold', color: T.onMain,
  },
  emptyText: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textMute,
    textAlign: 'center', marginTop: 20,
  },

  bottomArea: {
    paddingHorizontal: 20, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: T.divider,
  },
  memoSection: { paddingTop: 16 },
  memoLabel: {
    fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text,
    marginBottom: 10,
  },
  memoInput: {
    backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder,
    borderRadius: 20, padding: 16,
    fontFamily: 'SUIT-Regular', fontSize: 15, color: T.text,
    height: 120,
    marginBottom: 12,
  },
  memoInputInline: {
    backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder,
    borderRadius: 20, padding: 16,
    fontFamily: 'SUIT-Regular', fontSize: 15, color: T.text,
    height: 120,
  },
});
