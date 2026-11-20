import { useEffect, useState } from 'react';
import BrandMark from './BrandMark';
import Mascot from './Mascot';

const SEEN_KEY = 'hj.splash.seen';
/** 스플래시를 보여 주는 시간(ms). 길면 시연·재방문이 답답해서 짧게 둔다. */
const SHOW_MS = 1100;
const FADE_MS = 350;

function seen(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

/**
 * Figma 1-1 '스플래시': 흰 바탕 가운데 가족 모찌 + 노란 글자 로고.
 * 디자이너 메모대로 로고가 노란색이라 바탕은 흰색이다. 탭(세션)마다 처음 한 번만 잠깐 보이고 사라진다.
 * 꾸밈 화면이라 화면 읽기 프로그램에는 숨기고, 뒤의 화면은 그대로 그려 둔다(포커스·읽기 순서가 바뀌지 않게).
 */
export default function Splash() {
  const [phase, setPhase] = useState<'show' | 'leave' | 'gone'>(() => (seen() ? 'gone' : 'show'));

  useEffect(() => {
    if (phase === 'gone') return;
    if (phase === 'leave') {
      const timer = window.setTimeout(() => setPhase('gone'), FADE_MS);
      return () => window.clearTimeout(timer);
    }
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // 저장소를 못 쓰는 창이면 다음에 한 번 더 보일 뿐이다.
    }
    const timer = window.setTimeout(() => setPhase('leave'), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div className={phase === 'leave' ? 'splash leave' : 'splash'} aria-hidden="true" onClick={() => setPhase('gone')}>
      <Mascot name="family" size={180} />
      <BrandMark width={136} />
    </div>
  );
}
