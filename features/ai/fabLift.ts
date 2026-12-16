import { useCallback, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';

// 탭 첫 화면 아래에 꽉 찬 버튼(일정 만들기 · 친한친구 등록 · 여행 만들기)이 떠 있으면 그 높이.
// AI 버튼(AiFab)이 이만큼 올라가서 겹치지 않음 (2026-12-16 사용자)
let lift = 0;
const listeners = new Set<() => void>();

function setLift(value: number) {
  if (lift === value) return;
  lift = value;
  listeners.forEach(fn => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

// 버튼을 그리는 화면에서: 보이는 동안(포커스 + shown) 버튼 높이를 알림
export function useAiFabLift(height: number, shown = true) {
  useFocusEffect(useCallback(() => {
    if (!shown) return;
    setLift(height);
    return () => setLift(0);
  }, [height, shown]));
}

export function useAiFabLiftValue() {
  return useSyncExternalStore(subscribe, () => lift, () => 0);
}
