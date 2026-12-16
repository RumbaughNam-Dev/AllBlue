import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import GlassCircle from '@/components/GlassCircle';
import LinkIcon from '@/components/LinkIcon';
import StripBackSlot from '@/components/StripBackSlot';
import type { TourLink, TourStyle } from '@/services/api';
import { TOUR_FORM_LIMITS as L } from './tourForm';
import { STYLE_LABEL } from './ui';

const T = Colors.tide;

export const ERROR = T.warnText;
export const SIDE = 24;

// 화면 위 줄: 뒤로가기 · 제목 · 오른쪽 버튼 (듀오에선 뒤로가기가 오른쪽 여백으로 — StripBackSlot)
export function TourHeader({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <StripBackSlot size={40}>
          <Pressable accessibilityRole="button" accessibilityLabel="뒤로" onPress={onBack} style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
            <GlassCircle fallbackStyle={styles.backCircle}>
              <Ionicons name="chevron-back" size={20} color={T.text} />
            </GlassCircle>
          </Pressable>
        </StripBackSlot>
      ) : <View style={{ width: 40 }} />}
      <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
      <View style={styles.headerRight}>{right ?? <View style={{ width: 40 }} />}</View>
    </View>
  );
}

export function HeaderButton({ label, onPress, disabled, primary }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.headerButton, primary && styles.headerButtonPrimary, pressed && { opacity: 0.7 }, disabled && { opacity: 0.4 }]}>
      <Text style={[styles.headerButtonText, primary && styles.headerButtonTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

export function FieldLabel({ text, required, note, error }: { text: string; required?: boolean; note?: string; error?: string }) {
  return (
    <View style={styles.labelRow}>
      <Text style={styles.label}>{text}{required && <Text style={styles.required}> *</Text>}</Text>
      {note && !error && <Text style={styles.note}>{note}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

export function Selector({ label, placeholder, disabled, error, icon = 'chevron-down', onPress }: {
  label: string; placeholder?: boolean; disabled?: boolean; error?: boolean; icon?: 'chevron-down' | 'calendar-outline'; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.selector, error && styles.inputError, disabled && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
      <Text style={[styles.selectorText, placeholder && styles.placeholder]} numberOfLines={1}>{label}</Text>
      <Ionicons name={icon} size={16} color={T.textMute} />
    </Pressable>
  );
}

export function Suffixed({ suffix, error, children }: { suffix: string; error?: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.suffixed, error && styles.inputError]}>
      {children}
      <Text style={styles.suffix}>{suffix}</Text>
    </View>
  );
}

// 인원 칸: −  n명  + (min~max)
export function Stepper({ value, min, max, onChange, error, label }: { value: number; min: number; max: number; onChange: (v: number) => void; error?: boolean; label: string }) {
  return (
    <View style={[styles.stepper, error && styles.inputError]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} 줄이기`} disabled={value <= min} hitSlop={6}
        onPress={() => onChange(value - 1)} style={({ pressed }) => [styles.stepButton, styles.stepMinus, (pressed || value <= min) && { opacity: 0.35 }]}>
        <Ionicons name="remove" size={18} color={T.text} />
      </Pressable>
      <Text style={styles.stepValue} accessibilityLabel={`${label} ${value}명`}>{value}명</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} 늘리기`} disabled={value >= max} hitSlop={6}
        onPress={() => onChange(value + 1)} style={({ pressed }) => [styles.stepButton, styles.stepPlus, (pressed || value >= max) && { opacity: 0.35 }]}>
        <Ionicons name="add" size={18} color={T.onMain} />
      </Pressable>
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange, error }: { options: { value: T; label: string }[]; value: T | ''; onChange: (v: T) => void; error?: boolean }) {
  return (
    <View style={styles.row}>
      {options.map(o => (
        <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: value === o.value }} onPress={() => onChange(o.value)}
          style={({ pressed }) => [styles.chip, value === o.value && styles.chipOn, error && value !== o.value && styles.inputError, pressed && { opacity: 0.7 }]}>
          <Text style={[styles.chipText, value === o.value && styles.chipTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const STYLE_OPTIONS: { value: TourStyle; label: string }[] = [
  { value: 'DIVING_ONLY', label: STYLE_LABEL.DIVING_ONLY }, { value: 'DIVING_SIGHTSEEING', label: STYLE_LABEL.DIVING_SIGHTSEEING },
];

// 포함 · 불포함: 한 줄씩 추가 · 삭제 (한 줄 40자, 20줄까지)
export function ItemList({ title, mark, items, onChange }: { title: string; mark: string; items: string[]; onChange: (items: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const line = draft.trim();
    if (!line || items.length >= L.itemCount) return;
    onChange([...items, line]);
    setDraft('');
  };
  return (
    <View>
      <FieldLabel text={title} note={`${items.length}/${L.itemCount}`} />
      {items.map((item, index) => (
        <View key={`${index}-${item}`} style={styles.item}>
          <Text style={styles.itemMark}>{mark}</Text>
          <Text style={styles.itemText}>{item}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${item} 삭제`} hitSlop={8} onPress={() => onChange(items.filter((_, i) => i !== index))}>
            <Ionicons name="close" size={16} color={T.textMute} />
          </Pressable>
        </View>
      ))}
      {items.length < L.itemCount && (
        <View style={styles.itemAdd}>
          <TextInput style={styles.itemInput} value={draft} onChangeText={setDraft} onSubmitEditing={add} blurOnSubmit={false}
            placeholder="+ 항목 추가" placeholderTextColor={T.placeholder} maxLength={L.itemLength} returnKeyType="done" />
          {!!draft.trim() && (
            <Pressable accessibilityRole="button" accessibilityLabel={`${title} 추가`} onPress={add} style={({ pressed }) => [styles.itemAddButton, pressed && { opacity: 0.6 }]}>
              <Text style={styles.itemAddText}>추가</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

// 16장 문의 링크: 1~5개, ✕로 삭제 · '＋ 링크 추가'는 팝업 (TourLinkPopup)
export function LinkList({ links, error, onRemove, onAdd }: {
  links: TourLink[]; error?: string; onRemove: (index: number) => void; onAdd: () => void;
}) {
  return (
    <View>
      <FieldLabel text="문의 링크" required note={`${links.length}/${L.linkMax}`} error={error} />
      {links.map((link, index) => (
        <View key={`${index}-${link.url}`} style={styles.item}>
          {/* 인스타그램 · 유튜브 · 카카오톡 주소면 그 서비스 아이콘, 아니면 하늘색 링크 아이콘 */}
          <LinkIcon url={link.url} color={T.main} />
          <View style={{ flex: 1 }}>
            <Text style={styles.itemText} numberOfLines={1}>{link.name}</Text>
            <Text style={styles.linkUrl} numberOfLines={1}>{link.url}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${link.name} 삭제`} hitSlop={8} onPress={() => onRemove(index)}>
            <Ionicons name="close" size={16} color={T.textMute} />
          </Pressable>
        </View>
      ))}
      {links.length < L.linkMax && (
        <Pressable accessibilityRole="button" onPress={onAdd} style={({ pressed }) => [styles.linkAdd, error && styles.inputError, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkAddText}>＋ 링크 추가</Text>
        </Pressable>
      )}
      <Text style={styles.guide}>참가 문의를 받을 곳이에요. 상세의 '문의하기'를 누르면 열려요.</Text>
    </View>
  );
}

export const formStyles = StyleSheet.create({
  input: {
    fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text, backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, paddingVertical: 14, borderWidth: 1, borderColor: T.inputBorder,
  },
  textArea: { minHeight: 96, borderRadius: 20, textAlignVertical: 'top' },
  suffixedInput: { flex: 1, fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text, paddingVertical: 14 },
  guide: { fontFamily: 'SUIT-Regular', fontSize: 12, lineHeight: 18, color: T.textMute, marginTop: 10 },
  hint: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.main, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  half: { flex: 1 },
  tilde: { fontFamily: 'SUIT-Regular', fontSize: 16, color: T.textMute },
  inputError: { borderColor: T.warn },
  retry: { fontFamily: 'SUIT-Regular', fontSize: 12, color: ERROR, marginTop: 6 },
  box: { marginTop: 8, padding: 16, borderRadius: 20, backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, gap: 4 },
  boxText: { fontFamily: 'SUIT-Regular', fontSize: 13, lineHeight: 20, color: T.textSub },
  reviewNote: { marginTop: 8, padding: 16, borderRadius: 20, backgroundColor: T.warnSoft, borderWidth: 1, borderColor: T.warnBorder, gap: 6 },
  reviewNoteTitle: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.warnText },
  reviewNoteText: { fontFamily: 'SUIT-Regular', fontSize: 14, lineHeight: 20, color: T.text },
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 56, paddingHorizontal: 20, gap: 8 },
  backButton: { width: 40, height: 40 },
  backCircle: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: T.glassBorder, backgroundColor: T.glass, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text },
  headerRight: { minWidth: 40, alignItems: 'flex-end' },
  headerButton: {
    paddingHorizontal: 14, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  headerButtonPrimary: { backgroundColor: T.main, borderColor: T.main },
  headerButtonText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.text },
  headerButtonTextPrimary: { color: T.onMain },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 24, marginBottom: 10 },
  label: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text },
  required: { color: T.main },
  note: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute },
  error: { fontFamily: 'SUIT-SemiBold', fontSize: 12, color: ERROR, flexShrink: 1 },
  guide: { fontFamily: 'SUIT-Regular', fontSize: 12, lineHeight: 18, color: T.textMute, marginTop: 10 },
  inputError: { borderColor: T.warn },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selector: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, backgroundColor: T.input,
    borderRadius: 26, height: 52, paddingHorizontal: 18, borderWidth: 1, borderColor: T.inputBorder,
  },
  selectorText: { flex: 1, fontFamily: 'SUIT-Regular', fontSize: 15, color: T.text },
  placeholder: { color: T.placeholder },
  suffixed: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: T.input, borderRadius: 26, minHeight: 52,
    paddingHorizontal: 20, borderWidth: 1, borderColor: T.inputBorder,
  },
  suffix: { fontFamily: 'SUIT-Regular', fontSize: 15, color: T.textMute, marginLeft: 6 },
  stepper: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: T.input,
    borderRadius: 26, paddingHorizontal: 8, height: 52, borderWidth: 1, borderColor: T.inputBorder,
  },
  stepButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepMinus: { backgroundColor: T.glass },
  stepPlus: { backgroundColor: T.main },
  stepValue: { fontFamily: 'SUIT-Regular', fontSize: 20, color: T.text },
  chip: {
    flex: 1, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
    backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
  },
  chipOn: { backgroundColor: T.main, borderColor: T.main },
  chipText: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.text },
  chipTextOn: { color: T.onMain },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 8,
    backgroundColor: T.card, borderWidth: 1, borderColor: T.cardBorder, borderRadius: 18,
  },
  itemMark: { fontFamily: 'SUIT-Bold', fontSize: 14, color: T.main, width: 14, textAlign: 'center' },
  itemText: { flex: 1, fontFamily: 'SUIT-Regular', fontSize: 15, color: T.text },
  linkUrl: { fontFamily: 'SUIT-Regular', fontSize: 12, color: T.textMute, marginTop: 2 },
  linkAdd: { alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: 26, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.2)' },
  linkAddText: { fontFamily: 'SUIT-Bold', fontSize: 15, color: T.main },
  itemAdd: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, borderRadius: 26, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.2)', paddingLeft: 20, paddingRight: 8 },
  itemInput: { flex: 1, fontFamily: 'SUIT-Regular', fontSize: 15, color: T.text, paddingVertical: 12 },
  itemAddButton: { paddingHorizontal: 14, height: 34, justifyContent: 'center', borderRadius: 17, backgroundColor: T.electric },
  itemAddText: { fontFamily: 'SUIT-Bold', fontSize: 13, color: T.onElectric },
});
