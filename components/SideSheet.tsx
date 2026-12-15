import BusinessContactPopup from '@/components/BusinessContactPopup';
import PopupBackdrop from '@/components/PopupBackdrop';
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  useWindowDimensions,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Colors from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import AdSlot from '@/components/AdSlot';
import { AD_IMAGES, AD_LINKS } from '@/constants/Ads';
import GlassBackground, { glassClear, PANEL_TINT } from '@/components/GlassBackground';
import StripBackSlot from '@/components/StripBackSlot';

type Props = {
  visible: boolean;
  onClose: () => void;
};

const MENU_ITEMS = [
  { key: 'notices', label: '공지사항' },
  { key: 'inquiry', label: '문의하기' },
  { key: 'blocked', label: '차단 사용자 관리' },
  { key: 'agent-link', label: 'AI 에이전트 연동' },
  { key: 'schedule-settings', label: '설정' },
];

export default function SideSheet({ visible, onClose }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { logout } = useAuth();
  const slideAnim = useRef(new Animated.Value(width)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const sheetWidth = Math.min(width * 0.75, 320);
  const [mounted, setMounted] = useState(false);
  const [businessVisible, setBusinessVisible] = useState(false);
  const openBusinessAfterClose = useRef(false);

  useEffect(() => {
    if (visible) {
      setBusinessVisible(false);
      openBusinessAfterClose.current = false;
      setMounted(true);
      slideAnim.setValue(width);
      backdropAnim.setValue(0);
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: width - sheetWidth,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: width,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (!finished) return;
        if (openBusinessAfterClose.current) {
          openBusinessAfterClose.current = false;
          setBusinessVisible(true);
        } else setMounted(false);
      });
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => handler.remove();
  }, [visible, onClose]);

  const handleMenuPress = (key: string) => {
    if (key === 'business-contact') {
      openBusinessAfterClose.current = true;
      onClose();
      return;
    }
    if (key === 'notices') {
      onClose();
      setTimeout(() => router.push('/notices'), 300);
      return;
    }
    if (key === 'inquiry') {
      onClose();
      setTimeout(() => router.push('/inquiry'), 300);
      return;
    }
    if (key === 'blocked') {
      onClose();
      setTimeout(() => router.push('/blocked-users'), 300);
      return;
    }
    if (key === 'agent-link') {
      onClose();
      setTimeout(() => router.push('/agent-link'), 300);
      return;
    }
    if (key === 'schedule-settings') {
      onClose();
      setTimeout(() => router.push('/schedule-settings'), 300);
      return;
    }
    if (key === 'withdraw') {
      onClose();
      setTimeout(() => router.push('/withdraw'), 300);
      return;
    }
    onClose();
  };

  const handleLogout = () => {
    onClose();
    setTimeout(() => {
      logout().then(() => router.replace('/login'));
    }, 300);
  };

  if (!mounted) return null;
  if (businessVisible) {
    const closeBusiness = () => { setBusinessVisible(false); setMounted(false); };
    return <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={closeBusiness}>
      <PopupBackdrop />
      <BusinessContactPopup onClose={closeBusiness} />
    </Modal>;
  }

  return (
    <Modal transparent visible={mounted} animationType="none" statusBarTranslucent onRequestClose={onClose}>
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <PopupBackdrop />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdropAnim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        </Pressable>
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          glassClear,
          {
            width: sheetWidth,
            paddingTop: insets.top + 8,
            paddingBottom: insets.bottom + 16,
            paddingRight: 24 + insets.right,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        <GlassBackground tintColor={PANEL_TINT} />
        {/* Header */}
        <View style={styles.header}>
          <StripBackSlot size={36}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, glassClear, pressed && { opacity: 0.6 }]}
            >
              <GlassBackground radius={18} interactive />
              <View style={styles.closeCircle}>
                <Text style={styles.closeArrow}>{'>'}</Text>
              </View>
            </Pressable>
          </StripBackSlot>
          <Text style={styles.headerTitle}>메뉴</Text>
          <View style={{ width: 36 }} />
        </View>

        {/* Menu Items */}
        <View style={styles.menuList}>
          {MENU_ITEMS.map((item) => (
            <Pressable
              key={item.key}
              style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.6 }]}
              onPress={() => handleMenuPress(item.key)}
            >
              <Text style={styles.menuItemText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <AdSlot source={AD_IMAGES.sideMenu} url={AD_LINKS.sideMenu} fit="width" style={styles.ad} />

        {/* Logout, Ad Inquiry & Withdraw */}
        <Pressable
          style={({ pressed }) => [styles.logoutButton, pressed && { opacity: 0.6 }]}
          onPress={handleLogout}
        >
          <Text style={styles.logoutText}>로그아웃</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.withdrawButton, pressed && { opacity: 0.6 }]}
          onPress={() => handleMenuPress('business-contact')}
        >
          <Text style={styles.logoutText}>광고 문의</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.withdrawButton, pressed && { opacity: 0.6 }]}
          onPress={() => handleMenuPress('withdraw')}
        >
          <Text style={styles.withdrawText}>회원탈퇴</Text>
        </Pressable>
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
  sheet: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: Colors.brand.primary,
    paddingHorizontal: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
    marginBottom: 16,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeArrow: {
    fontFamily: 'SUIT-Bold',
    fontSize: 16,
    color: Colors.brand.white,
    marginLeft: 1,
  },
  headerTitle: {
    fontFamily: 'SUIT-Bold',
    fontSize: 18,
    color: Colors.brand.white,
  },
  menuList: {
    flex: 1,
  },
  menuItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  menuItemText: {
    fontFamily: 'SUIT-SemiBold',
    fontSize: 16,
    color: Colors.brand.white,
  },
  ad: {
    alignSelf: 'stretch', // 메뉴 폭 전체, 높이는 이미지 비율(10:3, 메뉴 항목 약 1.5개)
    marginBottom: 16,
  },
  logoutButton: {
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  logoutText: {
    fontFamily: 'SUIT-Regular',
    fontSize: 14,
    color: 'rgba(255,255,255,0.45)',
  },
  withdrawButton: {
    paddingVertical: 12,
  },
  withdrawText: {
    fontFamily: 'SUIT-Regular',
    fontSize: 13,
    color: 'rgba(255,255,255,0.25)',
  },
});
