import { Platform } from 'react-native';
import * as Linking from 'expo-linking';

// SNS 로그인 뒤 서버가 돌려보낼 앱 주소.
// 앱(iOS·안드로이드)은 예전 그대로 allblue://… , 웹 빌드는 올려 둔 경로(/allblue-app) 아래 주소.
export function authAppReturnUrl(path: string): string {
  if (Platform.OS !== 'web') return Linking.createURL(path);
  const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
  return `${window.location.origin}${base}/${path}`;
}

// 서버는 웹 주소에 결과를 # 뒤에 붙여 줌(서버 기록·Referer에 안 남게) → ? 로 바꿔 읽음. 앱 주소엔 #가 없어 그대로.
export function authResultUrl(url: string): string {
  if (Platform.OS !== 'web' || !url.includes('#') || url.includes('?')) return url;
  return url.replace('#', '?');
}
