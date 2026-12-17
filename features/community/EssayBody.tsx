import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import type { EssayBlock, EssaySpan } from '@/services/api';
import { ESSAY_FONT_SIZE, ESSAY_LINE_HEIGHT, youtubeWatchUrl } from './essay';
import YoutubeCard from './YoutubeCard';

// One span's look, shared by the reader and the editor.
export function spanStyle(span: Omit<EssaySpan, 't'>) {
  const size = span.s ?? 'M';
  return {
    fontFamily: span.b ? 'SUIT-Bold' : 'SUIT-Regular',
    fontSize: ESSAY_FONT_SIZE[size],
    lineHeight: ESSAY_LINE_HEIGHT[size],
    color: span.c ?? '#FFFFFF',
    ...(span.i ? { fontStyle: 'italic' as const } : {}),
    ...(span.u ? { textDecorationLine: 'underline' as const } : {}),
  };
}

export function Spans({ spans }: { spans: EssaySpan[] }) {
  return <>{spans.map((span, i) => <Text key={i} style={spanStyle(span)}>{span.t}</Text>)}</>;
}

// 4장 에세이 상세 본문: 쓴 서식 그대로, 사진은 폭 가득 원본 비율 (누르면 크게 보기), 영상은 16:9 썸네일 (누르면 재생)
export default function EssayBody({ body, onOpenImage }: { body: EssayBlock[]; onOpenImage: (url: string) => void }) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={styles.body}>
      {body.map((block, i) => block.type === 'yt' ? (
        // 유튜브 영상: 누르면 앱 안 브라우저 시트에서 바로 재생 (글을 떠나지 않음)
        <YoutubeCard key={i} id={block.id} a11y="유튜브 영상 재생"
          onPress={() => { WebBrowser.openBrowserAsync(youtubeWatchUrl(block.id)).catch(() => {}); }} />
      ) : block.type === 'img' ? (
        <Pressable key={i} accessibilityRole="imagebutton" accessibilityLabel="사진 크게 보기" onPress={() => onOpenImage(block.url)}>
          <Image source={{ uri: block.url }} resizeMode="cover"
            style={[styles.image, { width, height: width * (block.w && block.h ? block.h / block.w : 3 / 4) }]} />
        </Pressable>
      ) : (
        <Text key={i} style={spanStyle({})}><Spans spans={block.spans} /></Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  image: { borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.05)' },
});
