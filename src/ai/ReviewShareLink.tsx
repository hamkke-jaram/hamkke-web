import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useToast } from '../components/feedback';
import { parentReviewPath, reviewShareUrl } from './reviewLinks';

export default function ReviewShareLink({ childId, observationId }: { childId: number; observationId: number }) {
  const capacitor = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  const native = capacitor?.isNativePlatform?.() === true;
  const url = reviewShareUrl(parentReviewPath(childId, observationId), window.location.origin, import.meta.env, native);
  const toast = useToast();
  const address = useRef<HTMLInputElement>(null);
  const [manual, setManual] = useState(false);

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast('결과 링크를 복사했어요. 키즈노트에 붙여넣어 주세요.');
    } catch {
      flushSync(() => setManual(true));
      address.current?.focus();
      address.current?.select();
    }
  }

  return <section className="card stack" aria-labelledby="kidsnote-heading">
    <h2 id="kidsnote-heading">키즈노트로 결과 링크 보내기</h2>
    <p className="muted">링크를 복사해 키즈노트 알림장이나 대화에 붙여넣어 주세요. 아이의 보호자 계정으로 로그인하면 검토 결과를 볼 수 있어요.</p>
    {url ? <>
      <button className="btn secondary block" type="button" onClick={() => void copy()} data-demo="review-copy-kidsnote">
        키즈노트용 결과 링크 복사
      </button>
      {manual && <label>
        <span>주소를 길게 누르거나 선택해서 복사해 주세요.</span>
        <input ref={address} type="text" inputMode="url" readOnly value={url} onFocus={event => event.currentTarget.select()} />
      </label>}
    </> : <p>웹 서비스에서 이 검토 기록을 열면 링크를 복사할 수 있어요.</p>}
  </section>;
}
