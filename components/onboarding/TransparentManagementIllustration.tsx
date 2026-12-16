import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import Colors from '@/constants/Colors';

const T = Colors.tide;

export default function TransparentManagementIllustration() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 1200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  const cardStyle = {
    opacity: progress.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 0.4], outputRange: [40, 0], extrapolate: 'clamp' }) }],
  };

  const row1Style = {
    opacity: progress.interpolate({ inputRange: [0, 0.3, 0.5], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 0.3, 0.6], outputRange: [-30, -30, 0], extrapolate: 'clamp' }) }],
  };

  const row2Style = {
    opacity: progress.interpolate({ inputRange: [0, 0.4, 0.7], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 0.4, 0.7], outputRange: [-30, -30, 0], extrapolate: 'clamp' }) }],
  };

  const row3Style = {
    opacity: progress.interpolate({ inputRange: [0, 0.5, 0.8], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
    transform: [{ translateX: progress.interpolate({ inputRange: [0, 0.5, 0.8], outputRange: [-30, -30, 0], extrapolate: 'clamp' }) }],
  };

  const eyeStyle = {
    opacity: progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
    transform: [{ scale: progress.interpolate({ inputRange: [0, 0.7, 0.9, 1], outputRange: [0, 0, 1.2, 1], extrapolate: 'clamp' }) }],
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.card, cardStyle]}>
        <View style={styles.cardHeader}>
          <View style={styles.headerIcon}>
            <View style={styles.listIcon} />
            <View style={[styles.listIcon, { width: 16 }]} />
          </View>
          <View style={styles.headerTitle} />
        </View>

        <Animated.View style={[styles.row, row1Style]}>
          <View style={[styles.avatar, { backgroundColor: T.electric }]} />
          <View style={styles.rowContent}>
            <View style={[styles.textLine, { width: 80 }]} />
            <View style={[styles.textLineSmall, { width: 50 }]} />
          </View>
          <View style={[styles.badge, { backgroundColor: T.mainSoft }]}>
            <View style={[styles.badgeDot, { backgroundColor: T.main }]} />
          </View>
        </Animated.View>

        <Animated.View style={[styles.row, row2Style]}>
          <View style={[styles.avatar, { backgroundColor: T.main }]} />
          <View style={styles.rowContent}>
            <View style={[styles.textLine, { width: 70 }]} />
            <View style={[styles.textLineSmall, { width: 60 }]} />
          </View>
          <View style={[styles.badge, { backgroundColor: T.warnSoft }]}>
            <View style={[styles.badgeDot, { backgroundColor: T.warn }]} />
          </View>
        </Animated.View>

        <Animated.View style={[styles.row, row3Style]}>
          <View style={[styles.avatar, { backgroundColor: T.electricText }]} />
          <View style={styles.rowContent}>
            <View style={[styles.textLine, { width: 90 }]} />
            <View style={[styles.textLineSmall, { width: 45 }]} />
          </View>
          <View style={[styles.badge, { backgroundColor: T.electricSoft }]}>
            <View style={[styles.badgeDot, { backgroundColor: T.electricText }]} />
          </View>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.eyeContainer, eyeStyle]}>
        <View style={styles.eyeOuter}>
          <View style={styles.eyeInner} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: 260, height: 220, alignItems: 'center', justifyContent: 'center' },
  card: {
    width: 220, backgroundColor: T.cardStrong, borderRadius: 22, padding: 16,
    borderWidth: 1, borderColor: T.cardBorder,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  headerIcon: { gap: 3, marginRight: 10 },
  listIcon: { width: 20, height: 3, borderRadius: 1.5, backgroundColor: T.text },
  headerTitle: { width: 80, height: 8, borderRadius: 4, backgroundColor: T.text, opacity: 0.2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  rowContent: { flex: 1, marginLeft: 10, gap: 4 },
  textLine: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)' },
  textLineSmall: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)' },
  badge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  badgeDot: { width: 8, height: 8, borderRadius: 4 },
  eyeContainer: { position: 'absolute', top: 10, right: 20 },
  eyeOuter: {
    width: 36, height: 22, borderRadius: 11, borderWidth: 2.5,
    borderColor: T.main, alignItems: 'center', justifyContent: 'center',
  },
  eyeInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: T.main },
});
