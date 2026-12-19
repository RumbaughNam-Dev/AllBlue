// 웹 빌드 전용 보정 (앱에는 들어가지 않음)
import { Alert } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { enableScreens } from 'react-native-screens';

// 0) 화면 묶음(react-native-screens)을 웹에서도 켬: 꺼져 있으면 안 보는 탭 화면이 투명한 현재 탭 뒤에 그대로 비쳐 겹쳐 보임
enableScreens(true);

// 1) SNS 로그인 팝업이 돌아온 주소에서 열리면 결과를 원래 창으로 넘기고 닫힘
//    (로그인 화면 코드는 따로 불러오므로, 앱이 시작될 때 바로 부름)
WebBrowser.maybeCompleteAuthSession();

// 2) react-native-web의 Alert는 아무것도 안 함 → 브라우저 창으로
type Btn = { text?: string; onPress?: () => void; style?: 'default' | 'cancel' | 'destructive' };
Alert.alert = (title: string, message?: string, buttons?: Btn[]) => {
  const text = [title, message].filter(Boolean).join('\n\n');
  const list = buttons ?? [];
  setTimeout(() => {
    if (list.length <= 1) {
      window.alert(text);
      list[0]?.onPress?.();
      return;
    }
    const cancel = list.find((b) => b.style === 'cancel') ?? list[0];
    const ok = list.filter((b) => b !== cancel).pop() ?? list[list.length - 1];
    (window.confirm(text) ? ok : cancel)?.onPress?.();
  }, 0);
};

// 3) 마우스로 끌어서 넘기기: 가로로 넘기는 목록(소개 화면·카드 줄 등)은 터치가 없으면 안 넘어감
//    가로 스크롤 영역만 끌어서 옮기고, 놓으면 가장 가까운 스냅 위치로
// (터치는 브라우저가 알아서 넘기고, 터치로는 mousemove 끌기가 생기지 않음)
if (typeof window !== 'undefined') {
  let el: HTMLElement | null = null;
  let startX = 0, startLeft = 0, moved = false, snap = '';
  const scroller = (t: EventTarget | null) => {
    for (let n = t as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (/(auto|scroll)/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 1) return n;
    }
    return null;
  };
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    el = scroller(e.target);
    if (!el) return;
    startX = e.clientX; startLeft = el.scrollLeft; moved = false;
  }, true);
  window.addEventListener('mousemove', (e) => {
    if (!el) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) < 6) return;
    if (!moved) { moved = true; snap = el.style.scrollSnapType; el.style.scrollSnapType = 'none'; el.style.scrollBehavior = 'auto'; }
    el.scrollLeft = startLeft - dx;
    e.preventDefault();
  }, true);
  window.addEventListener('mouseup', () => {
    if (!el) return;
    const target = el;
    el = null;
    if (!moved) return;
    // 끈 방향으로 한 칸(스냅 칸 = 화면 너비) 넘어가도록
    const w = target.clientWidth;
    const dir = Math.sign(target.scrollLeft - startLeft);
    const page = Math.round(startLeft / w) + (Math.abs(target.scrollLeft - startLeft) > w * 0.15 ? dir : 0);
    target.style.scrollSnapType = snap;
    // 부드럽게 이동 (scrollTo의 smooth는 브라우저·상황에 따라 안 먹어서 직접)
    const from = target.scrollLeft, to = Math.max(0, Math.min(page * w, target.scrollWidth - w)), t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 260);
      target.scrollLeft = from + (to - from) * (1 - Math.pow(1 - k, 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    // 끌고 난 뒤 손 뗀 자리의 클릭은 무시
    window.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
  }, true);
}
