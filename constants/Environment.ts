import { channel as updatesChannel } from 'expo-updates';
import { Platform } from 'react-native';

// 웹 빌드엔 업데이트 채널이 없어 빈 문자열 → 웹은 빌드 때 정한 EXPO_PUBLIC_APP_ENV를 씀 (앱은 그대로)
const channel = Platform.OS === 'web' ? undefined : updatesChannel;

// The installed build channel remains authoritative when an OTA update is loaded.
// Local Metro and unconfigured local exports always use the development API.
const environment = __DEV__ ? 'development' : (channel ?? process.env.EXPO_PUBLIC_APP_ENV ?? 'development');
// Local Metro only: EXPO_PUBLIC_API_URL (e.g. http://localhost:3000/allblue) points at a server running
// on this computer, for trying server changes before they are deployed. Ignored by release builds.
const localApi = __DEV__ ? process.env.EXPO_PUBLIC_API_URL : undefined;
export const API_BASE_URL = localApi || (environment === 'production'
  ? 'https://api.rumbaugh.co.kr/allblue'
  : 'https://api-dev.rumbaugh.co.kr/allblue');

export function authCallbackUrl(provider: 'kakao' | 'google' | 'naver' | 'apple') {
  // Preserve the original registered OAuth callback independently of the API environment.
  return `https://api.rumbaugh.co.kr/allblue/auth/${provider}/callback`;
}
