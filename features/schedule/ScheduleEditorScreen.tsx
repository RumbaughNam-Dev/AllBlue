import ScheduleCategorySelector from '@/components/ScheduleCategorySelector';
import PopupBackdrop from '@/components/PopupBackdrop';
import ProfileLink from '@/components/ProfileLink';
import ProfileAvatar from '@/components/ProfileAvatar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, Modal, Text, TextInput, Pressable, ScrollView, Platform, KeyboardAvoidingView, ActivityIndicator, Keyboard, Switch } from 'react-native';

import { StatusBar } from 'expo-status-bar';
import Colors from '@/constants/Colors';

import BottomSheet from '@/components/BottomSheet';
import DatePickerSheet from '@/components/DatePickerSheet';
import Spinner from '@/components/Spinner';

import { useScheduleEditor, CATEGORIES, HOURS, MINUTES, CUSTOM_LOCATION_POOL } from './useScheduleEditor';
import { styles } from './styles';
import { DoneCard, EnteringCard, StepBadge, flowStyles } from './EditorFlow';
import { useEditorFlow, type FlowKey } from './useEditorFlow';
import { formatWon } from '@/utils/format';
import GlassCircle from '@/components/GlassCircle';
import StripBackSlot from '@/components/StripBackSlot';
import { TideButton } from '@/components/tide';
import { REPEAT_OPTIONS, formatKoreanDate } from '@/utils/scheduleRepeat';

const T = Colors.tide;

const FIELD_LABELS: Record<FlowKey, string> = {
  title: '제목', place: '장소', date: '날짜', time: '시간', category: '일정 분류',
  capacity: '최대 참가 인원', fee: '참가 비용', visibility: '공개여부', repeat: '반복일정인가요?', participants: '참석자',
};

export default function ScheduleEditorScreen() {
  const {
    categories, insets, id, isEditMode, prefilled, step, setStep,
    scheduleDate, setScheduleDate, dateObj, month,
    day, title, setTitle, selectedPool, customLocation, setCustomLocation, isCustomLocation,
    setSelectedPool, pools, hour, setHour,
    minute, setMinute, categoryCode, setCategoryCode,
    visibility, setVisibility, participants, currentUser,
    canOpenTraining, participationFee, setParticipationFee, maxParticipants, setMaxParticipants,
    currentCategory, currentSelectedLicenseIds, currentNewLicenses, inProgressLicenses,
    licensesLoading, participantScrollRef, searchQuery,
    participantBottomPadding, handleParticipantLayout, handleNewParticipantLayout,
    handleSearchFocus, handleSearchSubmit, scrollParticipantIntoView, handleParticipantScrollBeginDrag,
    setSearchQuery, searching, searchError, searchInputRef,
    canRegisterTemporary, showTemporaryModal, openTemporaryModal, closeTemporaryModal,
    temporaryCategory, setTemporaryCategory, temporaryName, setTemporaryName, creatingTemporary, handleCreateTemporary,
    participantTab, handleParticipantTabChange, closeFriends, friendsLoading,
    associations, showAssociationPicker, setShowAssociationPicker, availableLicenses, availableLicensesLoading, closeLicensePicker,
    showAvailableLicensePicker, setShowAvailableLicensePicker, showPoolPicker, setShowPoolPicker,
    showHourPicker, setShowHourPicker, showMinutePicker, setShowMinutePicker,
    showDatePicker, setShowDatePicker,
    saving, loadingDetail,
    participantLabel, searchResults,
    handleNextStep, handleSelectUser, handleSelectFriend, handleRemoveCurrentUser,
    handleCurrentCategoryChange, toggleLicenseId, handleAddLicense, handleSelectAssociation,
    handleSelectNewLicense, removeNewLicense, addParticipantAndContinue, removeParticipant,
    handleSave, maskPhone, getCategoryLabel, handleBack,
    repeatChoice, setRepeatChoice, repeatFrequency, setRepeatFrequency, repeatEnd, setRepeatEnd, repeatCount, repeatSummary, repeatError,
    showRepeatEndPicker, setShowRepeatEndPicker, series, scopePicker, setScopePicker, chooseSaveScope,
  } = useScheduleEditor();

  const flow = useEditorFlow({
    isEditMode, prefilled, canOpenTraining, hasCapacity: !!maxParticipants, step, setStep,
    enterParticipants: handleNextStep,
    validate: (key: FlowKey) => {
      if (key === 'title' && !title.trim()) return '제목을 입력해주세요.';
      if (key === 'place' && isCustomLocation && !customLocation.trim()) return '어디에서 다이빙하는지 입력해주세요.';
      if (key === 'category' && !categoryCode) return '일정 분류를 선택해주세요.';
      if (key === 'fee' && !participationFee) return '참가 비용을 입력해주세요. (무료면 0)';
      if (key === 'repeat' && !repeatChoice) return '반복 일정인지 골라주세요.';
      if (key === 'repeat' && repeatError) return repeatError;
      return null;
    },
  });

  // 참석자 화면도 위에서 내려오며 나타남
  const participantEnter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (step !== 'participant') return;
    participantEnter.setValue(0);
    Animated.timing(participantEnter, { toValue: 1, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [step, participantEnter]);
  const [doneHeight, setDoneHeight] = useState(0);

  const valueOf = (key: FlowKey): string => {
    switch (key) {
      case 'title': return title.trim() || '-';
      case 'place': return (isCustomLocation ? customLocation.trim() : selectedPool?.name) || '선택 안 함';
      case 'date': return `${dateObj.getFullYear()}년 ${month}월 ${day}일`;
      case 'time': return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      case 'category': return getCategoryLabel(categoryCode) || '-';
      case 'capacity': return maxParticipants ? `${maxParticipants}명` : '비움 (내 일정으로만 저장)';
      case 'fee': return formatWon(Number(participationFee.replace(/,/g, '')) || 0);
      case 'visibility': return visibility === 'public' ? '공개' : '비공개';
      case 'repeat': return repeatSummary;
      default: return '';
    }
  };
  const doneCards = flow.doneKeys.map(key => (
    <DoneCard key={`done-${key}`} label={FIELD_LABELS[key]} value={valueOf(key)}
      index={flow.position(key)} total={flow.total} onPress={() => flow.edit(key)} />
  ));

  const renderActiveField = () => {
    switch (flow.current) {
      case 'title': return (
        <TextInput style={styles.input} value={title} onChangeText={setTitle} autoFocus={!isEditMode}
          placeholder="일정 제목을 입력해주세요" placeholderTextColor={T.placeholder}
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={flow.next} />
      );
      case 'place': return (
        <>
          <Pressable style={styles.pickerButton} onPress={() => { Keyboard.dismiss(); setShowPoolPicker(true); }}>
            <Text style={[styles.pickerText, !selectedPool && styles.pickerPlaceholder]}>
              {selectedPool?.name ?? '장소를 선택해주세요'}
            </Text>
            <Text style={styles.pickerArrow}>▼</Text>
          </Pressable>
          {isCustomLocation && (
            <TextInput style={[styles.input, { marginTop: 8 }]} value={customLocation} onChangeText={setCustomLocation} autoFocus
              placeholder="어디에서 다이빙하나요? (예: 제주 서귀포 문섬)" placeholderTextColor={T.placeholder} maxLength={100}
              returnKeyType="next" submitBehavior="submit" onSubmitEditing={flow.next} />
          )}
        </>
      );
      case 'date': return (
        <Pressable style={styles.dateInputRow} onPress={() => { Keyboard.dismiss(); setShowDatePicker(true); }}>
          <Text style={styles.pickerText}>{dateObj.getFullYear()}년 {month}월 {day}일</Text>
          <Text style={styles.calendarIcon}>📅</Text>
        </Pressable>
      );
      case 'time': return (
        <View style={styles.timeRow}>
          <Pressable style={styles.timePickerButton} onPress={() => { Keyboard.dismiss(); setShowHourPicker(true); }}>
            <Text style={styles.pickerText}>{String(hour).padStart(2, '0')}</Text>
            <Text style={styles.pickerArrow}>▼</Text>
          </Pressable>
          <Text style={styles.timeLabel}>시</Text>
          <Pressable style={styles.timePickerButton} onPress={() => { Keyboard.dismiss(); setShowMinutePicker(true); }}>
            <Text style={styles.pickerText}>{String(minute).padStart(2, '0')}</Text>
            <Text style={styles.pickerArrow}>▼</Text>
          </Pressable>
          <Text style={styles.timeLabel}>분</Text>
        </View>
      );
      case 'category': return (
        <ScheduleCategorySelector categories={categories} value={categoryCode} onChange={(code) => { setCategoryCode(code); flow.advanceSoon(); }} />
      );
      // 트레이닝 (강사만): 최대 참가 인원을 넣으면 캘린더 '트레이닝'에 올라가 다른 다이버가 참가 신청
      case 'capacity': return (
        <>
          <View style={styles.trainingRow}>
            <TextInput style={[styles.input, styles.trainingInput]} value={maxParticipants} onChangeText={setMaxParticipants} autoFocus
              placeholder="예: 6" placeholderTextColor={T.placeholder} keyboardType="number-pad" maxLength={3}
              accessibilityLabel="최대 참가 인원" />
            <Text style={styles.timeLabel}>명</Text>
          </View>
          <Text style={flowStyles.hint}>
            최대 참가 인원을 넣으면 캘린더 '트레이닝'에 올라가 다른 다이버가 참가 신청할 수 있어요. (공개여부와 관계없이 보여요. 비워 두면 내 일정으로만 저장돼요.)
          </Text>
        </>
      );
      case 'fee': return (
        <View style={styles.trainingRow}>
          <TextInput style={[styles.input, styles.trainingInput]} value={participationFee} onChangeText={setParticipationFee} autoFocus
            placeholder="무료면 0" placeholderTextColor={T.placeholder} keyboardType="number-pad" maxLength={10}
            accessibilityLabel="참가 비용(원)" />
          <Text style={styles.timeLabel}>원</Text>
        </View>
      );
      case 'visibility': return (
        <>
          <View style={styles.visibilityRow}>
            <Text style={styles.visibilityText}>{visibility === 'public' ? '공개' : '비공개'}</Text>
            <Switch
              value={visibility === 'public'}
              onValueChange={(v) => setVisibility(v ? 'public' : 'private')}
              trackColor={{ false: 'rgba(255,255,255,0.15)', true: T.main }}
              thumbColor={Colors.brand.white}
              style={Platform.OS === 'android' ? { transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }], marginVertical: -10 } : undefined}
            />
          </View>
          <Text style={styles.visibilityDesc}>
            {visibility === 'public' ? '모든 사용자가 이 일정을 볼 수 있습니다.' : '친한친구만 이 일정을 볼 수 있습니다.'}
          </Text>
          <Text style={styles.visibilityDesc}>
            일정 공개여부 기본 설정은 홈 화면 우측 상단 메뉴 {'>'} 설정 {'>'} 일정에서 변경할 수 있습니다.
          </Text>
        </>
      );
      // 반복 일정: '아니오'면 바로 참석자로, '네'면 주기 · 종료일을 고른 뒤 '다음'
      case 'repeat': return (
        <>
          <View style={styles.repeatChoiceRow}>
            <Pressable onPress={() => { setRepeatChoice('none'); flow.advanceSoon(); }} accessibilityRole="button" accessibilityState={{ selected: repeatChoice === 'none' }}
              style={({ pressed }) => [styles.repeatChoice, repeatChoice === 'none' && styles.repeatChoiceOn, pressed && { opacity: 0.7 }]}>
              <Text style={[styles.repeatChoiceText, repeatChoice === 'none' && styles.repeatChoiceTextOn]}>아니오</Text>
            </Pressable>
            <Pressable onPress={() => setRepeatChoice('repeat')} accessibilityRole="button" accessibilityState={{ selected: repeatChoice === 'repeat' }}
              style={({ pressed }) => [styles.repeatChoice, repeatChoice === 'repeat' && styles.repeatChoiceOn, pressed && { opacity: 0.7 }]}>
              <Text style={[styles.repeatChoiceText, repeatChoice === 'repeat' && styles.repeatChoiceTextOn]}>네, 반복 일정이에요</Text>
            </Pressable>
          </View>
          {repeatChoice === 'repeat' && (
            <>
              <Text style={styles.label}>얼마나 자주</Text>
              <View style={styles.repeatChoiceRow}>
                {REPEAT_OPTIONS.map((o) => (
                  <Pressable key={o.value} onPress={() => setRepeatFrequency(o.value)} accessibilityRole="button" accessibilityState={{ selected: repeatFrequency === o.value }}
                    style={({ pressed }) => [styles.repeatFreq, repeatFrequency === o.value && styles.repeatChoiceOn, pressed && { opacity: 0.7 }]}>
                    <Text style={[styles.repeatChoiceText, repeatFrequency === o.value && styles.repeatChoiceTextOn]}>{o.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.label}>언제까지</Text>
              <Pressable style={styles.dateInputRow} onPress={() => { Keyboard.dismiss(); setShowRepeatEndPicker(true); }} accessibilityRole="button" accessibilityLabel={`반복 종료일 ${formatKoreanDate(repeatEnd)}, 눌러서 바꾸기`}>
                <Text style={styles.pickerText}>{formatKoreanDate(repeatEnd)}</Text>
                <Text style={styles.calendarIcon}>📅</Text>
              </Pressable>
              <Text style={[flowStyles.hint, repeatError && { color: T.warn }]}>
                {repeatError ?? `${formatKoreanDate(scheduleDate)}부터 ${repeatSummary}. 날짜마다 일정이 하나씩 만들어지고, 참석자도 모든 날짜에 함께 들어가요.${repeatFrequency === 'MONTHLY' || repeatFrequency === 'YEARLY' ? ' 그 날이 없는 달은 건너뛰어요.' : ''}`}
              </Text>
            </>
          )}
        </>
      );
      default: return null;
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />

      {loadingDetail ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Spinner /></View>
      ) : (
      <>
      {/* Header */}
      <View style={styles.header}>
        <StripBackSlot size={36}>
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}
          >
            <GlassCircle fallbackStyle={styles.backCircle}>
              <Text style={styles.backArrow}>{'<'}</Text>
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
        <Text style={styles.headerTitle}>
          {step === 'info' ? (isEditMode ? '일정 수정' : '일정 만들기') : participantLabel}
        </Text>
        <View style={{ width: 36 }} />
      </View>
      {/* TIDE: 위쪽 진행 막대 (지금 항목 / 전체) */}
      <View style={styles.progressTrack} accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: flow.total, now: flow.position(flow.current) }}>
        <View style={[styles.progressFill, { width: `${(flow.position(flow.current) / flow.total) * 100}%` }]} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

        {/* === Step 1: Info — 한 항목씩: 지금 입력할 카드가 위에서 내려오고, 끝난 카드는 아래에서 어둡게 물러남 === */}
        {step === 'info' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
            <EnteringCard key={`active-${flow.current}`} style={flowStyles.card}>
              <View style={flowStyles.cardHeader}>
                <Text style={flowStyles.cardTitle}>{FIELD_LABELS[flow.current]}</Text>
                <StepBadge index={flow.position(flow.current)} total={flow.total} />
              </View>
              {renderActiveField()}
            </EnteringCard>
            {doneCards.length ? <Text style={styles.doneHeading}>지금까지 입력</Text> : null}
            {doneCards}
          </ScrollView>
        )}

        {/* === Step 2: Participant === */}
        {step === 'participant' && (
          <Animated.View style={{ flex: 1, opacity: participantEnter, transform: [{ translateY: participantEnter.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] }) }] }}>
          <ScrollView ref={participantScrollRef} onLayout={handleParticipantLayout} onContentSizeChange={scrollParticipantIntoView} onScrollBeginDrag={handleParticipantScrollBeginDrag}
            style={{ flex: 1 }} contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(40, participantBottomPadding - doneHeight) }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">

            {/* Already added participants */}
              <View style={styles.addedSection}>
                <View style={styles.participantSectionHeader}>
                  <Text style={styles.participantSectionTitle}>추가한 {participantLabel}</Text>
                  <View style={styles.participantCountBadge}>
                    <Text style={styles.participantCountText}>{participants.length}명</Text>
                  </View>
                </View>
                {participants.length === 0 && <Text style={styles.participantSectionHint}>아직 추가한 사람이 없어요.</Text>}
                {participants.map((p, i) => (
                  <View key={`${p.user.id}_${i}`} style={styles.addedCard}>
                    <ProfileLink userId={p.user.userId} label={p.user.nickname}>
                      <ProfileAvatar userId={p.user.userId} profileImage={p.user.profileImage} nickname={p.user.nickname} level={p.user.badgeLevel ?? p.user.level} />
                    </ProfileLink>
                    <View style={styles.participantInfo}>
                      <ProfileLink userId={p.user.userId} label={p.user.nickname} style={styles.addedNameRow}>
                        <Text style={styles.addedName}>{p.user.nickname}{p.user.isTemporary ? ' · 임시 사용자' : ''}{p.user.name && p.user.name !== p.user.nickname ? ` (${p.user.name})` : ''}</Text>
                      </ProfileLink>
                      <Text style={styles.addedCategory}>{getCategoryLabel(p.categoryCode)}</Text>
                    </View>
                    <Pressable onPress={() => removeParticipant(i)} style={styles.addedRemove}>
                      <Text style={styles.addedRemoveText}>✕</Text>
                    </Pressable>
                  </View>
                ))}
              </View>

            <View style={styles.newParticipantSection} onLayout={handleNewParticipantLayout}>
              <View style={styles.participantSectionHeader}>
                <Text style={styles.participantSectionTitle}>{participantLabel} 추가</Text>
                {/* 마지막 단계: 일정 정보에 이어 같은 흐름 (n / n) */}
                <StepBadge index={flow.total} total={flow.total} />
              </View>
              <Text style={styles.participantSectionHint}>
                {currentUser ? '분류를 확인한 뒤 목록에 추가해주세요.' : '사용자를 검색하거나 친한친구에서 선택해주세요.'}
              </Text>

            {!currentUser ? (
              <>
                {/* Tabs */}
                <View style={styles.tabRow}>
                  <Pressable
                    style={[styles.tabItem, participantTab === 'search' && styles.tabItemActive]}
                    onPress={() => handleParticipantTabChange('search')} disabled={creatingTemporary}
                  >
                    <Text style={[styles.tabText, participantTab === 'search' && styles.tabTextActive]}>사용자 검색</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.tabItem, participantTab === 'friends' && styles.tabItemActive]}
                    onPress={() => handleParticipantTabChange('friends')} disabled={creatingTemporary}
                  >
                    <Text style={[styles.tabText, participantTab === 'friends' && styles.tabTextActive]}>친한친구</Text>
                  </Pressable>
                </View>

                {participantTab === 'search' ? (
                  <View>
                    <View>
                      <TextInput
                        ref={searchInputRef}
                        style={styles.input}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder="이름, 닉네임으로 검색"
                        placeholderTextColor={T.placeholder}
                        onFocus={handleSearchFocus}
                        returnKeyType="done"
                        submitBehavior="blurAndSubmit"
                        onSubmitEditing={handleSearchSubmit}
                      />
                    </View>
                    {canRegisterTemporary && (
                      <View>
                        <Text style={styles.emptyText}>검색된 사용자가 없어요.</Text>
                        <Pressable onPress={openTemporaryModal} accessibilityRole="button" style={{ padding: 12, alignItems: 'center' }}>
                          <Text style={[styles.searchName, { textDecorationLine: 'underline' }]}>앱 미사용자로 임시 등록하시겠어요?</Text>
                        </Pressable>
                      </View>
                    )}
                    {searchError && <Text style={styles.emptyText}>검색 결과를 불러오지 못했습니다. 다시 검색해주세요.</Text>}
                    {searching && (
                      <View style={styles.searchLoading}>
                        <ActivityIndicator size="small" color={T.textMute} />
                      </View>
                    )}
                    {searchResults.length > 0 && (
                      <View style={styles.searchResults}>
                        {searchResults.map((user) => (
                          <Pressable
                            key={user.id}
                            style={({ pressed }) => [styles.searchItem, pressed && { opacity: 0.6 }]}
                            onPress={() => handleSelectUser(user)}
                            accessibilityRole="button"
                            accessibilityLabel={`${user.nickname} 선택`}
                          >
                            <ProfileLink userId={user.userId} label={user.nickname}>
                              <ProfileAvatar userId={user.userId} profileImage={user.profileImage} nickname={user.nickname} level={user.badgeLevel ?? user.level} />
                            </ProfileLink>
                            <View style={styles.participantInfo}>
                              <View style={styles.searchNameRow}>
                                <Text style={styles.searchName}>{user.nickname}{user.isTemporary ? ' · 임시 사용자' : ''}{user.name && user.name !== user.nickname ? ` (${user.name})` : ''}</Text>
                              </View>
                              {user.phone ? <Text style={styles.searchSub}>{maskPhone(user.phone)}</Text> : null}
                            </View>
                            <Text style={styles.searchSub}>선택 ›</Text>
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                ) : (
                  <>
                    {friendsLoading ? (
                      <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                        <ActivityIndicator size="small" color={T.textMute} />
                      </View>
                    ) : closeFriends.length === 0 ? (
                      <Text style={styles.emptyText}>등록된 친한 친구가 없습니다.</Text>
                    ) : (
                      closeFriends
                        .filter((f) => !participants.some((p) => p.user.userId === f.userId))
                        .map((friend) => (
                          <Pressable
                            key={friend.userId}
                            style={({ pressed }) => [styles.searchItem, pressed && { opacity: 0.6 }]}
                            onPress={() => handleSelectFriend(friend)}
                            accessibilityRole="button"
                            accessibilityLabel={`${friend.nickname} 선택`}
                          >
                            <ProfileLink userId={friend.userId} label={friend.nickname}>
                              <ProfileAvatar userId={friend.userId} profileImage={friend.profileImage} nickname={friend.nickname} level={friend.badgeLevel ?? friend.level} />
                            </ProfileLink>
                            <View style={styles.participantInfo}>
                              <View style={styles.searchNameRow}>
                                <Text style={styles.searchName}>{friend.nickname}{friend.isTemporary ? ' · 임시 사용자' : ''}{friend.name && friend.name !== friend.nickname ? ` (${friend.name})` : ''}</Text>
                              </View>
                            </View>
                            <Text style={styles.searchSub}>선택 ›</Text>
                          </Pressable>
                        ))
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                {/* Selected user card */}
                <View style={styles.selectedCard}>
                  <ProfileLink userId={currentUser.userId} label={currentUser.nickname}>
                    <ProfileAvatar userId={currentUser.userId} profileImage={currentUser.profileImage} nickname={currentUser.nickname} level={currentUser.badgeLevel ?? currentUser.level} />
                  </ProfileLink>
                  <View style={styles.participantInfo}>
                    <ProfileLink userId={currentUser.userId} label={currentUser.nickname} style={styles.searchNameRow}>
                      <Text style={styles.searchName}>{currentUser.nickname}{currentUser.isTemporary ? ' · 임시 사용자' : ''}{currentUser.name && currentUser.name !== currentUser.nickname ? ` (${currentUser.name})` : ''}</Text>
                    </ProfileLink>
                    {currentUser.phone ? <Text style={styles.searchSub}>{maskPhone(currentUser.phone)}</Text> : null}
                  </View>
                  <Pressable onPress={handleRemoveCurrentUser} style={styles.addedRemove}>
                    <Text style={styles.addedRemoveText}>✕</Text>
                  </Pressable>
                </View>

                {/* Category picker for this participant */}
                <Text style={styles.label}>다이빙 구분</Text>
                <ScheduleCategorySelector categories={categories} value={currentCategory} onChange={handleCurrentCategoryChange} />

                {/* License section for CERTIFICATION */}
                {currentCategory === 'CERTIFICATION' && (
                  <View style={styles.licenseSection}>
                    <Text style={styles.label}>자격증 과정</Text>

                    {licensesLoading ? (
                      <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                        <ActivityIndicator size="small" color={T.textMute} />
                      </View>
                    ) : (
                      <>
                        {inProgressLicenses.length === 0 && currentNewLicenses.length === 0 && (
                          <Text style={styles.emptyText}>
                            진행중인 자격증 과정이 없습니다.{'\n'}아래 버튼으로 자격증 과정을 추가해주세요.
                          </Text>
                        )}

                        {/* In-progress licenses */}
                        {inProgressLicenses.map((lic) => {
                          const selected = currentSelectedLicenseIds.includes(lic.userLicenseId);
                          return (
                            <Pressable
                              key={lic.userLicenseId}
                              style={[styles.licenseItem, selected && styles.licenseItemSelected]}
                              onPress={() => toggleLicenseId(lic.userLicenseId)}
                            >
                              <View style={[styles.checkbox, selected && styles.checkboxChecked]}>
                                {selected && <Text style={styles.checkmark}>✓</Text>}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.licenseName}>{lic.nameKo}</Text>
                                <Text style={styles.licenseAssoc}>{lic.associationName}</Text>
                              </View>
                            </Pressable>
                          );
                        })}

                        {/* Newly added licenses */}
                        {currentNewLicenses.map((lic) => (
                          <View key={lic.licenseId} style={[styles.licenseItem, styles.licenseItemSelected]}>
                            <View style={[styles.checkbox, styles.checkboxChecked, styles.checkboxNew]}>
                              <Text style={styles.checkmark}>+</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.licenseName}>{lic.nameKo}</Text>
                              <Text style={styles.licenseNew}>신규 등록</Text>
                            </View>
                            <Pressable onPress={() => removeNewLicense(lic.licenseId)} style={styles.addedRemove}>
                              <Text style={styles.addedRemoveText}>✕</Text>
                            </Pressable>
                          </View>
                        ))}

                        {/* Add license button */}
                        <Pressable
                          style={({ pressed }) => [styles.addLicenseButton, pressed && { opacity: 0.7 }]}
                          onPress={handleAddLicense}
                        >
                          <Text style={styles.addLicenseText}>+ 자격증 과정 추가</Text>
                        </Pressable>
                      </>
                    )}
                  </View>
                )}
              </>
            )}

            </View>
            <View onLayout={(e) => setDoneHeight(e.nativeEvent.layout.height)} style={{ marginTop: 24 }}>
              {doneCards.length ? <Text style={styles.doneHeading}>지금까지 입력</Text> : null}
              {doneCards}
            </View>
          </ScrollView>
          </Animated.View>
        )}

        {/* Bottom buttons - always fixed, KeyboardAvoidingView pushes above keyboard */}
        <View style={styles.bottomArea}>
          {step === 'info' ? (
            <TideButton label="다음" onPress={flow.next} />
          ) : (
            <View style={styles.bottomRow}>
              {currentUser && (
                <TideButton label="목록에 추가" variant="electric" onPress={addParticipantAndContinue} />
              )}
              <TideButton label={isEditMode ? '일정 수정' : '일정 저장'} onPress={handleSave}
                busy={saving} disabled={creatingTemporary} style={{ flex: 1 }} />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      <Modal visible={showTemporaryModal} transparent animationType="fade" onRequestClose={closeTemporaryModal}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.temporaryOverlay, { paddingLeft: 24 + insets.left, paddingRight: 24 + insets.right }]}>
          <PopupBackdrop />
          <View style={styles.temporaryDialog} accessibilityViewIsModal>
            <Text style={styles.headerTitle}>앱 미사용자 임시 등록</Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>이름</Text>
              <TextInput style={styles.input} value={temporaryName} onChangeText={setTemporaryName}
                placeholder="이름" placeholderTextColor={T.placeholder} maxLength={50}
                editable={!creatingTemporary} accessibilityLabel="임시 사용자 이름" />
              <Text style={styles.label}>일정 분류</Text>
              <ScheduleCategorySelector categories={categories} value={temporaryCategory}
                onChange={setTemporaryCategory} disabled={creatingTemporary} />
            </ScrollView>
            <View style={[styles.bottomRow, { marginTop: 20 }]}>
              <TideButton label="취소" variant="glass" onPress={closeTemporaryModal} disabled={creatingTemporary} />
              <TideButton label="확인" onPress={handleCreateTemporary} busy={creatingTemporary}
                disabled={!temporaryName.trim() || !temporaryCategory} style={{ flex: 1 }} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Picker Modals */}
      <DatePickerSheet
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={scheduleDate}
        onSelect={(v) => { setScheduleDate(v); if (flow.current === 'date') flow.advanceSoon(); }}
      />
      <DatePickerSheet
        visible={showRepeatEndPicker}
        onClose={() => setShowRepeatEndPicker(false)}
        selectedDate={repeatEnd}
        onSelect={(v) => setRepeatEnd(v)}
      />
      {/* 반복 일정 수정: 이 일정만 / 이후 일정 모두 */}
      <BottomSheet
        visible={!!scopePicker} onClose={() => setScopePicker(null)} title="반복 일정 수정" fitContent
        items={[
          { label: '이 일정만', value: 'this' },
          ...(series ? [{ label: `이 일정과 이후 일정 모두 (${series.remaining}개)`, value: 'following' }] : []),
        ]}
        onSelect={(v) => chooseSaveScope(v)}
      />
      <BottomSheet
        visible={showPoolPicker} onClose={() => setShowPoolPicker(false)} title="장소 선택"
        items={pools.map((p) => ({ label: p.name, value: p }))}
        pinnedItems={[{ label: CUSTOM_LOCATION_POOL.name, value: CUSTOM_LOCATION_POOL }]} pinnedOnTop
        onSelect={(v) => { setSelectedPool(v); if (flow.current === 'place' && v.id !== CUSTOM_LOCATION_POOL.id) flow.advanceSoon(); }} selectedValue={selectedPool} searchable
      />
      <BottomSheet
        visible={showHourPicker} onClose={() => setShowHourPicker(false)} title="시"
        items={HOURS.map((h) => ({ label: `${String(h).padStart(2, '0')}시`, value: h }))}
        onSelect={(v) => setHour(v)} selectedValue={hour}
      />
      <BottomSheet
        visible={showMinutePicker} onClose={() => setShowMinutePicker(false)} title="분"
        items={MINUTES.map((m) => ({ label: `${String(m).padStart(2, '0')}분`, value: m }))}
        onSelect={(v) => setMinute(v)} selectedValue={minute}
      />
      <BottomSheet
        visible={showAssociationPicker || showAvailableLicensePicker}
        onClose={closeLicensePicker}
        title={showAvailableLicensePicker ? '자격증 선택' : '협회 선택'}
        loading={availableLicensesLoading}
        closeOnSelect={showAvailableLicensePicker}
        items={showAvailableLicensePicker
          ? availableLicenses.map((l) => ({ label: l.nameKo, value: l }))
          : associations.map((a) => ({ label: a.name, value: a.id }))}
        onSelect={(value) => showAvailableLicensePicker ? handleSelectNewLicense(value) : handleSelectAssociation(value)}
      />
      </>
      )}
    </View>
  );
}
