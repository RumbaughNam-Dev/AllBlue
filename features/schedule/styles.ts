import React from 'react';
import { StyleSheet } from 'react-native';

import Colors from '@/constants/Colors';

const T = Colors.tide;

export const styles = StyleSheet.create({
  temporaryOverlay: { flex: 1, justifyContent: 'center', padding: 24 },
  temporaryDialog: { padding: 24, borderRadius: 28, backgroundColor: T.sheet, borderWidth: 1, borderColor: T.cardBorder, maxHeight: '90%' },
  container: { flex: 1, backgroundColor: T.bg },
  // TIDE 진행 막대
  progressTrack: { height: 4, marginHorizontal: 24, marginTop: 4, marginBottom: 8, borderRadius: 2, backgroundColor: T.glass, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: T.main },
  doneHeading: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.textMute, marginBottom: 6, marginTop: 4 },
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
  scrollContent: { paddingHorizontal: 24, paddingBottom: 20 },
  label: {
    fontFamily: 'SUIT-SemiBold', fontSize: 14, color: Colors.brand.white,
    marginTop: 20, marginBottom: 8,
  },
  input: {
    fontFamily: 'SUIT-Regular', fontSize: 16, color: Colors.brand.white,
    backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  dateInputRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  calendarIcon: { fontSize: 18 },
  // 반복일정인가요? 아니오 / 네 · 매일 · 매주 · 매월 · 매년 (고른 것은 메인색)
  repeatChoiceRow: { flexDirection: 'row', gap: 8 },
  repeatChoice: {
    flex: 1, minHeight: 52, borderRadius: 26, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder,
  },
  repeatFreq: {
    flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.input, borderWidth: 1, borderColor: T.inputBorder,
  },
  repeatChoiceOn: { backgroundColor: T.main, borderColor: T.main },
  repeatChoiceText: { fontFamily: 'SUIT-SemiBold', fontSize: 15, color: Colors.brand.white },
  repeatChoiceTextOn: { color: T.onMain ?? T.bg },
  pickerButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  pickerText: { fontFamily: 'SUIT-Regular', fontSize: 16, color: Colors.brand.white },
  pickerPlaceholder: { color: T.placeholder },
  pickerArrow: { fontSize: 10, color: 'rgba(255,255,255,0.4)' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timePickerButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  timeLabel: { fontFamily: 'SUIT-Regular', fontSize: 16, color: 'rgba(255,255,255,0.6)' },
  visibilityRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14,
    borderWidth: 1, borderColor: T.inputBorder,
  },
  visibilityText: { fontFamily: 'SUIT-SemiBold', fontSize: 15, color: Colors.brand.white },
  trainingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trainingInput: { flex: 1 },
  visibilityDesc: {
    fontFamily: 'SUIT-Regular', fontSize: 12, color: 'rgba(255,255,255,0.35)',
    marginTop: 6, paddingHorizontal: 4,
  },

  // Participant step
  promptText: {
    fontFamily: 'SUIT-SemiBold', fontSize: 16, color: Colors.brand.white,
    marginBottom: 16,
  },
  tabRow: {
    flexDirection: 'row', backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
    borderRadius: 22, padding: 3, marginBottom: 14,
  },
  tabItem: { flex: 1, height: 36, justifyContent: 'center', alignItems: 'center', borderRadius: 18 },
  tabItemActive: { backgroundColor: T.main },
  tabText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.textSub },
  tabTextActive: { color: T.onMain },
  searchLoading: { paddingVertical: 12, alignItems: 'center' },
  searchResults: {
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 20,
    marginTop: 8, overflow: 'hidden',
  },
  searchItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  searchNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  participantInfo: { flex: 1, minWidth: 0 },
  searchName: { fontFamily: 'SUIT-SemiBold', fontSize: 15, color: Colors.brand.white, flexShrink: 1 },
  searchSub: { fontFamily: 'SUIT-Regular', fontSize: 12, color: 'rgba(255,255,255,0.4)' },
  emptyText: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: 'rgba(255,255,255,0.3)',
    textAlign: 'center', paddingVertical: 16,
  },

  // Selected user
  selectedCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: T.mainSoft, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 12,
    borderWidth: 1, borderColor: T.main,
  },

  // Added participants
  addedSection: {
    paddingVertical: 8, marginBottom: 20,
  },
  newParticipantSection: {
    paddingVertical: 8,
  },
  participantSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  participantSectionTitle: { fontFamily: 'SUIT-Bold', fontSize: 16, color: Colors.brand.white, flexShrink: 1 },
  participantSectionHint: { fontFamily: 'SUIT-Regular', fontSize: 13, lineHeight: 20, color: 'rgba(255,255,255,0.65)', marginBottom: 12 },
  participantCountBadge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: T.mainSoft },
  participantCountText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.main },
  newParticipantMark: { fontSize: 22, color: T.main },
  addedCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8,
  },
  addedNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addedName: { fontFamily: 'SUIT-SemiBold', fontSize: 14, color: Colors.brand.white, flexShrink: 1 },
  addedCategory: { fontFamily: 'SUIT-Regular', fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
  addedRemove: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  addedRemoveText: { fontSize: 14, color: 'rgba(255,255,255,0.5)' },
  addedDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 8, marginBottom: 8 },

  // License section
  licenseSection: { marginTop: 4 },
  licenseItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8,
  },
  licenseItemSelected: {
    backgroundColor: T.mainSoft,
    borderWidth: 1, borderColor: T.main,
  },
  checkbox: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: T.main, borderColor: T.main,
  },
  checkboxNew: {
    backgroundColor: T.electric, borderColor: T.electric,
  },
  checkmark: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.onMain },
  licenseName: { fontFamily: 'SUIT-SemiBold', fontSize: 14, color: Colors.brand.white },
  licenseAssoc: { fontFamily: 'SUIT-Regular', fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 1 },
  licenseNew: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.electricText, marginTop: 1 },
  addLicenseButton: {
    backgroundColor: 'transparent', borderRadius: 22, height: 44,
    justifyContent: 'center', alignItems: 'center', marginTop: 4,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)', borderStyle: 'dashed',
  },
  addLicenseText: {
    fontFamily: 'SUIT-SemiBold', fontSize: 13, color: 'rgba(255,255,255,0.5)',
  },

  // Bottom
  bottomArea: { paddingHorizontal: 24, paddingVertical: 12 },
  bottomRow: { flexDirection: 'row', gap: 10 },
  primaryButton: {
    height: 54, borderRadius: 27, backgroundColor: T.main,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: T.onMain },
  secondaryButton: {
    height: 54, borderRadius: 27, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20,
  },
  secondaryButtonText: { fontFamily: 'SUIT-Bold', fontSize: 16, color: Colors.brand.white },
});
