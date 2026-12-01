import { useRef, useState } from 'react';
import { BackLink } from '../components/feedback';
import './serviceFilm.css';
import { inNativeApp } from '../api/origin';

const bundledIphoneFilm = {
  asset: 'sinabro-iphone-observation-team-v1',
  chapters: [
    [0, '영상 기록 시작'],
    [9, '앨범에서 영상 선택'],
    [18, '휴대폰 분석'],
    [28, 'AI 관찰 기록'],
    [40, '공개 근거 확인'],
    [51, '교사 검토와 전달'],
    [64, '보호자 결과 확인'],
  ],
} as const;

const films = {
  service: {
    title: '시나브로 서비스 시연',
    asset: 'sinabro-flow-v5',
    chapters: [
      [0, '영상 선택'],
      [15, '휴대폰 분석'],
      [30, 'AI 관찰 기록'],
      [48, '교사가 근거 확인'],
      [65, '교사 수정과 최종 확인'],
      [83, '보호자에게 전달'],
    ],
  },
  iphone: {
    title: '아이폰 영상 관찰 시연',
    asset: 'sinabro-iphone-observation-white-v6',
    chapters: [
      [0, '영상 기록 시작'],
      [6, '앨범에서 영상 선택'],
      [12, '휴대폰 분석'],
      [18, 'AI 관찰 기록'],
      [25, 'AI 분석 원리'],
      [55, '공개 근거 확인'],
      [63, '교사 검토와 전달'],
      [72, '보호자 결과 확인'],
    ],
  },
} as const;

export default function ServiceFilm({ film = 'service' }: { film?: keyof typeof films }) {
  const player = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(0);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  // 안드로이드 앱(APK)에는 서버(EC2)에만 있는 아이폰 영상이 없어, 실패를 기다리지 않고 처음부터 함께 넣은 영상을 쓴다.
  const [usingBundledFilm, setUsingBundledFilm] = useState(film === 'iphone' && inNativeApp());
  const { title } = films[film];
  const { asset, chapters } = usingBundledFilm ? bundledIphoneFilm : films[film];
  const base = import.meta.env.BASE_URL + 'media/' + asset;
  const media = base + '.mp4';

  function handleMediaError() {
    // 전용 시연 파일을 설치하지 않은 환경에서도 함께 배포한 시연을 재생한다.
    if (film === 'iphone' && !usingBundledFilm) {
      setUsingBundledFilm(true);
      setStarted(false);
      setCurrent(0);
      return;
    }
    setFailed(true);
  }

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
        <h1>{title}</h1>
      </div>
      <div className="service-film-player">
        <video key={asset} ref={player} aria-label={title + ' 영상'} controls playsInline preload="metadata"
          poster={base + '-cover.webp'} src={media}
          width={1920} height={1080}
          onPlay={(event) => { setStarted(true); showScreen(event.currentTarget); }}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)} onError={handleMediaError}>
          <track kind="captions" src={base + '.ko.vtt'} srcLang="ko" label="한국어" />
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
