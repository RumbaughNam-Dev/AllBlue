import PopupBackdrop from '@/components/PopupBackdrop';
import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,  View, Text, TextInput, StyleSheet, Pressable, ScrollView,
  Platform, Keyboard, Animated, Easing, useWindowDimensions, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';

const T = Colors.tide;
import type { ScrollViewInstance } from 'react-native';
import GlassBackground, { glassClear, PANEL_TINT } from '@/components/GlassBackground';
import LinkIcon from '@/components/LinkIcon';

// badge: short text shown at the right of the item (e.g. a pending count '3건')
// linkUrl: contact link item — the icon before the label follows the address
// (Instagram · YouTube · KakaoTalk get their own icon, anything else a white link icon)
type BottomSheetItem = { label: string; value: any; badge?: string; linkUrl?: string };

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  items: BottomSheetItem[];
  onSelect: (value: any) => void;
  searchable?: boolean;
  closeOnSelect?: boolean;
  loading?: boolean;
  selectedValue?: any;
  // Always shown at the bottom (or the top with pinnedOnTop), even while searching (e.g. '직접 입력')
  pinnedItems?: BottomSheetItem[];
  pinnedOnTop?: boolean;
  // Size to the items (up to half the screen) instead of always taking half the screen
  fitContent?: boolean;
};

export default function BottomSheet({ visible, onClose, title, items, onSelect, searchable, selectedValue, closeOnSelect = true, loading = false, pinnedItems = [], pinnedOnTop = false, fitContent = false }: Props) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(screenHeight)).current;
  const keyboardAnim = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(false);
  const [filterText, setFilterText] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const ITEM_HEIGHT = 49; // paddingVertical 14 * 2 + fontSize 16 + border 1

  useEffect(() => {
    if (!searchable) return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e: any) => {
      Animated.timing(keyboardAnim, {
        toValue: e.endCoordinates.height,
        duration: Platform.OS === 'ios' ? e.duration : 200,
        useNativeDriver: false,
      }).start();
    };
    const onHide = (e: any) => {
      Animated.timing(keyboardAnim, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? e.duration : 200,
        useNativeDriver: false,
      }).start();
    };
    const sub1 = Keyboard.addListener(showEvent, onShow);
    const sub2 = Keyboard.addListener(hideEvent, onHide);
    return () => { sub1.remove(); sub2.remove(); };
  }, [searchable]);

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss();
      keyboardAnim.setValue(0);
      setMounted(true);
      setFilterText('');
      slideAnim.setValue(screenHeight);
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 1, duration: 250, useNativeDriver: false }),
        Animated.timing(slideAnim, { toValue: 0, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      ]).start(() => {
        if (selectedValue !== undefined && scrollRef.current) {
          const idx = items.findIndex((item) => {
            if (typeof item.value === 'object' && typeof selectedValue === 'object') {
              return JSON.stringify(item.value) === JSON.stringify(selectedValue);
            }
            return item.value === selectedValue;
          });
          if (idx > 0) {
            scrollRef.current.scrollTo({ y: idx * ITEM_HEIGHT, animated: false });
          }
        }
      });
    } else if (mounted) {
      Keyboard.dismiss();
      keyboardAnim.setValue(0);
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 0, duration: 200, useNativeDriver: false }),
        Animated.timing(slideAnim, { toValue: screenHeight, duration: 250, easing: Easing.in(Easing.cubic), useNativeDriver: false }),
      ]).start(() => setMounted(false));
    }
  }, [visible]);

  if (!mounted) return null;

  const filtered = filterText.trim()
    ? items.filter((item) => item.label.toLowerCase().includes(filterText.trim().toLowerCase()))
    : items;

  return (
    <Modal transparent visible={mounted} animationType="none" statusBarTranslucent onRequestClose={onClose}>
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <PopupBackdrop />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdropAnim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        </Pressable>
      </Animated.View>
      <Animated.View style={[
        styles.container,
        fitContent && styles.containerFit,
        glassClear,
        { paddingBottom: insets.bottom + 16, paddingLeft: 24 + insets.left, paddingRight: 24 + insets.right, transform: [{ translateY: slideAnim }], bottom: searchable ? keyboardAnim : 0 },
      ]}>
        <GlassBackground radius={28} tintColor={PANEL_TINT} />
        <View style={styles.grabber} />
        <Text style={styles.title}>{title}</Text>
        {searchable && (
          <TextInput
            style={styles.searchInput}
            value={filterText}
            onChangeText={setFilterText}
            placeholder="검색"
            placeholderTextColor={T.placeholder}
            autoCorrect={false}
          />
        )}
        <ScrollView ref={scrollRef} style={[styles.scroll, fitContent && styles.scrollFit]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {loading ? (
            <ActivityIndicator style={{ padding: 24 }} color={T.text} accessibilityLabel="자격증 목록 불러오는 중" />
          ) : filtered.length === 0 && pinnedItems.length === 0 ? (
            <Text style={styles.emptyText}>검색 결과가 없습니다</Text>
          ) : (
            (pinnedOnTop ? [...pinnedItems, ...filtered] : [...filtered, ...pinnedItems]).map((item) => {
              const isSelected = selectedValue !== undefined && (
                typeof item.value === 'object' && typeof selectedValue === 'object'
                  ? JSON.stringify(item.value) === JSON.stringify(selectedValue)
                  : item.value === selectedValue
              );
              return (
                <Pressable
                  key={item.label}
                  style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
                  onPress={() => { onSelect(item.value); if (closeOnSelect) onClose(); }}
                >
                  {item.linkUrl ? <View style={styles.itemIcon}><LinkIcon url={item.linkUrl} size={18} /></View> : null}
                  <Text style={[styles.itemText, !!item.linkUrl && styles.itemTextWithIcon, isSelected && styles.itemTextSelected]}>{item.label}</Text>
                  {!!item.badge && <Text style={styles.itemBadge}>{item.badge}</Text>}
                  {isSelected && <Text style={styles.checkMark}>✓</Text>}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </Animated.View>
    </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  container: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: T.sheet, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, borderBottomWidth: 0, borderColor: T.cardBorder,
    paddingTop: 10, paddingHorizontal: 24, height: '50%',
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', marginBottom: 16 },
  containerFit: { height: undefined, maxHeight: '50%' },
  scrollFit: { flexGrow: 0 },
  itemBadge: {
    fontFamily: 'SUIT-Bold', fontSize: 12, color: T.warnText,
    backgroundColor: T.warnSoft, borderRadius: 11, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden',
  },
  title: {
    fontFamily: 'SUIT-Bold', fontSize: 18, color: T.text, marginBottom: 16,
  },
  scroll: { marginBottom: 8 },
  item: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.divider,
  },
  itemText: { fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text },
  itemIcon: { marginRight: 10 },
  itemTextWithIcon: { flex: 1 },
  itemTextSelected: { fontFamily: 'SUIT-Bold', color: T.main },
  checkMark: { fontSize: 16, color: T.main, marginLeft: 8 },
  searchInput: {
    fontFamily: 'SUIT-Regular', fontSize: 16, color: T.text,
    backgroundColor: T.input, borderRadius: 24, height: 48,
    paddingHorizontal: 18,
    borderWidth: 1, borderColor: T.inputBorder,
    marginBottom: 12,
  },
  emptyText: {
    fontFamily: 'SUIT-Regular', fontSize: 14, color: T.textMute,
    textAlign: 'center', paddingVertical: 24,
  },
});
