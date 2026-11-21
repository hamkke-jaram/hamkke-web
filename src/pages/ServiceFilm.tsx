import { useRef, useState } from 'react';
import { BackLink } from '../components/feedback';
import './serviceFilm.css';

const chapters = [
  [0, '영상 선택'],
  [15, '휴대폰 분석'],
  [30, 'AI 관찰 기록'],
  [48, '교사가 근거 확인'],
  [65, '교사 수정과 최종 확인'],
  [83, '보호자에게 전달'],
] as const;

export default function ServiceFilm() {
  const player = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(0);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const base = import.meta.env.BASE_URL + 'media/';
  const media = base + 'sinabro-flow-v5.mp4';

  function showScreen(video: HTMLVideoElement) {
    if (document.fullscreenElement || !window.matchMedia('(max-width: 560px) and (orientation: portrait)').matches) return;
    const screen = video.getBoundingClientRect();
    if (screen.top < 0 || screen.bottom > window.innerHeight) {
      video.scrollIntoView({ block: 'start' });
    }
  }

  function jump(time: number) {
    const video = player.current;
    if (!video) return;
    video.currentTime = time;
    video.focus({ preventScroll: true });
    video.scrollIntoView({ block: 'nearest' });
    void video.play().catch(() => {
      // 브라우저가 재생을 보류해도 선택한 장면에서 재생 버튼을 누를 수 있다.
    });
  }

  return (
    <div className="service-film">
      <div className="service-film-heading">
        <BackLink />
        <h1>시나브로 서비스 시연</h1>
      </div>
      <div className="service-film-player">
        <video ref={player} aria-label="시나브로 서비스 시연 영상" controls playsInline preload="metadata"
          poster={base + 'sinabro-flow-v5-cover.webp'} src={media}
          width={1920} height={1080}
          onPlay={(event) => { setStarted(true); showScreen(event.currentTarget); }}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)} onError={() => setFailed(true)}>
          <track kind="captions" src={base + 'sinabro-flow-v5.ko.vtt'} srcLang="ko" label="한국어" />
        </video>
        {!started && !failed && (
          <button type="button" className="service-film-start" onClick={() => jump(0)}>
            <span aria-hidden="true">▶</span> 시연 재생
          </button>
        )}
      </div>
      {failed && <p role="alert">영상을 불러오지 못했어요. <a href={media}>영상 파일 열기</a></p>}
      <section aria-label="시연 영상 장면 선택">
        <h2>장면 선택</h2>
        <ol>
          {chapters.map(([time, title], i) => (
            <li key={time}>
              <button type="button" onClick={() => jump(time)}
                aria-current={current >= time && current < (chapters[i + 1]?.[0] ?? Infinity) ? 'time' : undefined}>
                <span>{Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, '0')}</span>
                {title}
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
