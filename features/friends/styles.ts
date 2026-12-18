import React from 'react';
import { StyleSheet } from 'react-native';

import Colors from '@/constants/Colors';

const T = Colors.tide;

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  hero: {
    fontFamily: 'SUIT-Bold',
    fontSize: 28,
    lineHeight: 38,
    letterSpacing: -0.5,
    color: T.text,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 20,
    paddingRight: 8,
    gap: 8,
  },
  // 시안: 친한친구 · 함께한친구 · 교육생 꽉 찬 캡슐 세그먼트
  segmentBar: {
    flexDirection: 'row',
    marginTop: 18,
    marginBottom: 14,
    padding: 5,
    borderRadius: 24,
    backgroundColor: T.glass,
    borderWidth: 1,
    borderColor: T.glassBorder,
  },
  segmentBarItem: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBarItemActive: {
    backgroundColor: T.main,
  },
  segmentBarText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 14,
    color: T.textSub,
  },
  segmentScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  segmentItem: {
    height: 38,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: T.glass,
    borderWidth: 1,
    borderColor: T.glassBorder,
  },
  segmentInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  segmentItemActive: {
    backgroundColor: T.main,
    borderColor: T.main,
  },
  segmentText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 14,
    color: T.textSub,
  },
  segmentTextActive: {
    color: T.onMain,
  },
  // Clear glass shows the background through, so unselected labels need a bit more contrast.
  segmentTextOnGlass: {
    color: 'rgba(255,255,255,0.6)',
  },
  segmentAddButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentAddText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 18,
    color: 'rgba(255,255,255,0.3)',
  },
  gearButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupSelectHeader: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  groupSelectTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 15,
    color: Colors.brand.white,
    textAlign: 'center',
  },
  groupNameInput: {
    backgroundColor: T.input,
    borderWidth: 1,
    borderColor: T.inputBorder,
    borderRadius: 26,
    height: 52,
    paddingHorizontal: 18,
    fontFamily: 'SUIT-Regular',
    fontSize: 15,
    color: Colors.brand.white,
    marginBottom: 14,
  },
  listContent: {
    paddingHorizontal: 20,
  },
  friendCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.cardBorder,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  friendInfo: {
    flex: 1,
    minWidth: 0,
  },
  friendNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  friendName: {
    flexShrink: 1,
    lineHeight: 21,
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: Colors.brand.white,
  },
  pinIcon: {
    marginLeft: 8,
  },
  friendMemo: {
    fontFamily: 'SUIT-Regular',
    fontSize: 13,
    color: T.textSub,
  },
  emptyArea: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
  },
  emptyText: {
    fontFamily: 'SUIT-Regular',
    fontSize: 14,
    color: T.textMute,
    textAlign: 'center',
    lineHeight: 22,
  },
  // 친한친구 등록: 목록 끝에 붙은 메인 캡슐 (TIDE)
  addButtonInline: {
    marginTop: 14,
  },

  // 컨텍스트 메뉴
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContainer: {
    width: '70%',
  },
  menuCard: {
    backgroundColor: T.sheet,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: T.cardBorder,
    overflow: 'hidden',
  },
  menuItem: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: T.divider,
  },
  menuText: {
    fontFamily: 'SUIT-SemiBold',
    fontSize: 15,
    color: Colors.brand.white,
  },
  menuTextDanger: {
    color: T.warnText,
  },

  // 메모 수정 모달
  memoModalContainer: {
    width: '85%',
  },
  memoModalCard: {
    backgroundColor: T.sheet,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: T.cardBorder,
    padding: 22,
  },
  memoModalTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: Colors.brand.white,
    marginBottom: 14,
  },
  memoInput: {
    backgroundColor: T.input,
    borderWidth: 1,
    borderColor: T.inputBorder,
    borderRadius: 20,
    padding: 16,
    fontFamily: 'SUIT-Regular',
    fontSize: 14,
    color: Colors.brand.white,
    height: 80,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  memoButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  memoCancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: T.glass,
    borderWidth: 1,
    borderColor: T.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoCancelText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 15,
    color: T.text,
  },
  memoSaveButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: T.main,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoSaveText: {
    fontFamily: 'SUIT-Bold',
    fontSize: 15,
    color: T.onMain,
  },

  // 친한친구 등록 검색 모달
  searchModalWrap: {
    flex: 1,
  },
  searchModalContent: {
    maxHeight: '100%',
    flexShrink: 1,
    backgroundColor: T.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: T.cardBorder,
    paddingHorizontal: 20,
  },
  searchModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 20,
    paddingBottom: 14,
  },
  searchModalTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 18,
    color: Colors.brand.white,
  },
  searchInput: {
    fontFamily: 'SUIT-Regular',
    fontSize: 16,
    color: Colors.brand.white,
    backgroundColor: T.input,
    borderRadius: 26,
    height: 52,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: T.inputBorder,
    marginBottom: 12,
  },
  searchResultsScroll: {
    minHeight: 0,
    flexGrow: 0,
    flexShrink: 1,
  },
  searchLoadingArea: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: T.card,
    borderWidth: 1,
    borderColor: T.cardBorder,
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
  },
  searchResultInfo: {
    flex: 1,
    minWidth: 0,
  },
  searchResultNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  searchResultName: {
    flexShrink: 1,
    lineHeight: 21,
    fontFamily: 'SUIT-SemiBold',
    fontSize: 15,
    color: Colors.brand.white,
  },
  searchResultSub: {
    fontFamily: 'SUIT-Regular',
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
  },
  searchNoResult: {
    fontFamily: 'SUIT-Regular',
    fontSize: 14,
    color: 'rgba(255,255,255,0.3)',
    textAlign: 'center',
    paddingTop: 20,
  },
});
