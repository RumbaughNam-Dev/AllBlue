import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/Colors';
import { youtubeThumb } from './essay';

const T = Colors.tide;

// 에세이 유튜브 영상 (2026-12-17): 썸네일 위에 재생 버튼. 상세에서는 누르면 재생, 쓰기 화면에서는 누르면 선택(지우기 키로 삭제)
export default function YoutubeCard({ id, onPress, selected, onRemove, a11y }: {
  id: string; onPress: () => void; selected?: boolean; onRemove?: () => void; a11y: string;
}) {
  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ selected: !!selected }} onPress={onPress}
        style={({ pressed }) => [styles.card, selected && styles.selected, pressed && { opacity: 0.85 }]}>
        <Image source={{ uri: youtubeThumb(id) }} resizeMode="cover" style={StyleSheet.absoluteFill} />
        <View style={styles.shade} />
        <View style={styles.play}>
          <Ionicons name="play" size={26} color="white" style={{ marginLeft: 3 }} />
        </View>
        <View style={styles.badge}>
          <Ionicons name="logo-youtube" size={14} color="white" />
          <Text style={styles.badgeText}>YouTube</Text>
        </View>
      </Pressable>
      {onRemove && (
        <Pressable accessibilityLabel="영상 빼기" hitSlop={6} style={styles.remove} onPress={onRemove}>
          <Ionicons name="close" size={16} color="white" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  card: {
    width: '100%', aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: T.card,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent',
  },
  selected: { borderColor: T.main },
  shade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.25)' },
  play: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)',
  },
  badgeText: { fontFamily: 'SUIT-Bold', fontSize: 11, color: 'white' },
  remove: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
});
