import React from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Colors from '@/constants/Colors';

const T = Colors.tide;

type Props = {
  title: string;
  // 오른쪽 캡슐 (예: 전체보기)
  actionLabel?: string;
  onAction?: () => void;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export default function TideSectionHeader({ title, actionLabel, onAction, right, style }: Props) {
  return (
    <View style={[styles.row, style]}>
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      {right ?? (actionLabel ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={6} style={({ pressed }) => [styles.action, pressed && { backgroundColor: T.glassPressed }]}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 34, marginBottom: 12 },
  title: { flex: 1, fontFamily: 'SUIT-Bold', fontSize: 17, color: T.text },
  action: { height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder, justifyContent: 'center' },
  actionText: { fontFamily: 'SUIT-Bold', fontSize: 12, color: T.text },
});
