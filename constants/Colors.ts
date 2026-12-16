// TIDE 리스킨 (2026-12-16): 블랙 바탕 · 물 컬러 · 글래스 카드 · 캡슐 버튼.
// 버튼 위계는 색으로 — 핵심 행동 하나만 main(#00D6C9), 보조 행동은 electric(#5E3FF1),
// 일반 · 취소 · 비활성은 무채색 글래스, 주의(미제출 · 만료 임박 · 삭제)는 warn(#FF3C6D).
const tintColorLight = '#00D6C9';
const tintColorDark = '#00D6C9';

const tide = {
  // 바탕 · 면
  bg: '#05080C',
  // 시트 · 팝업처럼 바탕 위에 한 겹 올라오는 불투명한 면
  sheet: '#10161D',
  // 글래스 카드 (바탕 위의 반투명 면)
  card: 'rgba(255,255,255,0.05)',
  cardStrong: 'rgba(255,255,255,0.08)',
  cardBorder: 'rgba(255,255,255,0.08)',
  // 무채색 글래스 버튼 · 칩
  glass: 'rgba(255,255,255,0.08)',
  glassBorder: 'rgba(255,255,255,0.12)',
  glassPressed: 'rgba(255,255,255,0.14)',
  divider: 'rgba(255,255,255,0.08)',
  // 글자
  text: '#FFFFFF',
  textSub: 'rgba(255,255,255,0.62)',
  textMute: 'rgba(255,255,255,0.4)',
  textFaint: 'rgba(255,255,255,0.25)',
  // 핵심 행동 (메인)
  main: '#00D6C9',
  mainPressed: '#00BDB1',
  onMain: '#03211F',
  mainSoft: 'rgba(0,214,201,0.14)',
  // 보조 행동 (일렉트릭 인디고)
  electric: '#5E3FF1',
  electricPressed: '#4F33D6',
  onElectric: '#FFFFFF',
  electricSoft: 'rgba(94,63,241,0.22)',
  electricText: '#A99BFF',
  // 주의 · 경고 (트로피컬)
  warn: '#FF3C6D',
  warnSoft: 'rgba(255,60,109,0.12)',
  warnBorder: 'rgba(255,60,109,0.45)',
  warnText: '#FF7A9A',
  // 일요일 · 토요일
  sunday: '#FF6B8A',
  saturday: '#7FB2FF',
  // 입력 칸
  input: 'rgba(255,255,255,0.06)',
  inputBorder: 'rgba(255,255,255,0.12)',
  placeholder: 'rgba(255,255,255,0.35)',
};

export default {
  light: {
    text: '#FFFFFF',
    background: tide.bg,
    tint: tintColorLight,
    tabIconDefault: 'rgba(255,255,255,0.45)',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#FFFFFF',
    background: tide.bg,
    tint: tintColorDark,
    tabIconDefault: 'rgba(255,255,255,0.45)',
    tabIconSelected: tintColorDark,
  },
  tide,
  // 예전 이름들 — 기존 화면이 그대로 새 색을 따라가도록 값만 바꿈
  brand: {
    // 화면 바탕 (예전 남색 #144A84)
    primary: tide.bg,
    primaryLight: tide.electricText,
    // 핵심 강조 (예전 #00B4D8)
    accent: tide.main,
    // 시트 · 팝업 면 (예전 #023E73)
    deep: tide.sheet,
    surface: tide.cardStrong,
    white: '#FFFFFF',
    gray100: '#F5F5F5',
    gray300: '#D1D1D1',
    gray500: '#8E8E8E',
    gray700: '#4A4A4A',
    gray900: '#1A1A1A',
    // 완료 · 긍정은 메인 민트로 절제해서
    success: tide.main,
    // 주의
    warning: tide.warn,
  },
};
