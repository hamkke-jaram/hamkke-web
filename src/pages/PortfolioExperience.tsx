import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import { Icon } from '../components/icons';
import './portfolioExperience.css';
import { inNativeApp } from '../api/origin';

/** 웹은 새 탭으로 연다. 안드로이드 앱 WebView는 새 창이 없어 같은 화면을 덮으므로(체험 진행 내용이 사라짐) 앱에서는 그냥 옮겨 간다. */
const newTab = inNativeApp() ? {} : ({ target: '_blank', rel: 'noopener noreferrer' } as const);

const steps = ['장면 관찰', '선생님 검토', '알림장 공유', '보호자 결과'];
const moments = [
  { time: '12.5초', title: '손을 들어 올려요', detail: '이 사진에서는 손이 올라가는 모습이 보여요. 아직 두 손이 귀를 덮는 모습은 확인하기 어려워요.' },
  { time: '14.1초', title: '양손으로 귀를 가려요', detail: '뽑아낸 사진 가운데 양손이 귀를 덮은 모습이 처음 확인돼요. 귀를 가리기 시작한 정확한 시각은 두 사진 사이에 있을 수 있어요.' },
];
const observed = '아이가 손을 들어 올린 뒤, 14.1초 장면에서 양손으로 귀를 가려요.';
const suggested = '아이의 반응을 살피고, 아이가 원하면 조용한 곳에서 잠깐 쉴 수 있게 해 주세요.';
const source = 'https://www.harrow.gov.uk/send-local-offer/ordinarily-available-inclusive-provision-oaip-easy-read/4';
const assets = import.meta.env.BASE_URL;
type Publication = { action: string | null; reason: string };
type NoteStage = 'compose' | 'linked' | 'authenticate';

/**
 * 체험 진행 상황. 단계는 주소(?step=2)에 남겨 휴대폰 뒤로 가기가 앞 단계로 돌아가게 하고,
 * 입력·진행은 이 탭(sessionStorage)에 둬서 새로고침해도 이어서 보게 한다. 서버로는 아무것도 보내지 않는다.
 */
type Progress = {
  maxStep: number; moment: number; action: string; reason: string; include: boolean;
  published: Publication | null; note: NoteStage; reply: string; sent: string;
};
const PROGRESS_KEY = 'hj.experience.v1';
/** 체험에 들어온 방문 기록 위치(react-router의 history.state.idx). '처음부터 다시'는 새 기록을 쌓지 않고 여기로 돌아간다. */
const BASE_KEY = 'hj.experience.base';
const historyIdx = () => {
  const state = window.history.state as { idx?: unknown } | null;
  return typeof state?.idx === 'number' ? state.idx : 0;
};
const LAST_STEP = steps.length - 1;
const freshProgress = (): Progress => ({
  maxStep: 0, moment: 0, action: suggested, reason: '', include: true, published: null, note: 'compose', reply: '', sent: '',
});
const text = (value: unknown, limit: number) => typeof value === 'string' ? value.slice(0, limit) : '';

function loadProgress(): Progress {
  try {
    const raw = JSON.parse(sessionStorage.getItem(PROGRESS_KEY) ?? 'null') as Partial<Progress> | null;
    if (!raw || typeof raw !== 'object') return freshProgress();
    const published = raw.published && typeof raw.published === 'object'
      ? { action: typeof raw.published.action === 'string' ? raw.published.action.slice(0, 600) : null, reason: text(raw.published.reason, 600) }
      : null;
    let maxStep = Number.isInteger(raw.maxStep) ? Math.min(Math.max(raw.maxStep as number, 0), LAST_STEP) : 0;
    if (!published) maxStep = Math.min(maxStep, 1); // 전달한 결과가 없으면 알림장·결과 단계는 열지 않는다
    return {
      maxStep,
      moment: raw.moment === 1 ? 1 : 0,
      action: typeof raw.action === 'string' ? raw.action.slice(0, 600) : suggested,
      reason: text(raw.reason, 600),
      include: raw.include !== false,
      published,
      note: raw.note === 'linked' || raw.note === 'authenticate' ? raw.note : 'compose',
      reply: text(raw.reply, 400),
      sent: text(raw.sent, 400),
    };
  } catch {
    return freshProgress();
  }
}

function saveProgress(progress: Progress | null) {
  try {
    if (progress) sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    else sessionStorage.removeItem(PROGRESS_KEY);
  } catch {
    /* 저장할 수 없으면 이 화면에 있는 동안만 기억한다 */
  }
}

function SourceDetail() {
  return <details className="xp-source">
    <summary>추천 이유와 공개 자료</summary>
    <p>영국 해로 자치구의 교실 지원 자료는 필요할 때 조용한 공간이나 휴식을 선택할 수 있게 하라고 안내해요. 아이가 소리 때문에 귀를 가렸는지는 교사가 당시 상황과 아이 반응을 함께 살펴봐요.</p>
    <a href={source} target="_blank" rel="noopener noreferrer">해로 자치구 · Sensory Differences 원문 ↗</a>
  </details>;
}

// Illustrative upper body geometry. No video frames or measured keypoints are embedded.
function PostureDiagram({ covered }: { covered: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 320, 142);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const navy = '#3f3552';
    const plum = '#614582';
    const cream = '#fff7e3';
    function line(points: number[][], color: string, width: number) {
      if (!ctx) return;
      ctx.beginPath();
      points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function dot(x: number, y: number, radius: number, fill: string) {
      if (!ctx) return;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    // Corner marks frame the illustrative pose separately from the case observation text.
    for (const [x, y, dx, dy] of [[55, 14, 1, 1], [265, 14, -1, 1], [55, 130, 1, -1], [265, 130, -1, -1]]) {
      line([[x, y + dy * 10], [x, y], [x + dx * 12, y]], '#c4b7d0', 2);
    }
    line([[158, 76], [158, 118]], '#e1a83d', 43);
    dot(158, 55, 23, '#fbe5b7');
    dot(135, 57, 4.5, '#fbe5b7');
    dot(181, 57, 4.5, '#fbe5b7');
    ctx.beginPath();
    ctx.moveTo(136, 49);
    ctx.bezierCurveTo(132, 23, 175, 17, 181, 47);
    ctx.bezierCurveTo(167, 46, 154, 37, 150, 43);
    ctx.quadraticCurveTo(144, 48, 136, 49);
    ctx.fillStyle = navy;
    ctx.fill();
    const left = covered ? [[143, 83], [123, 84], [135, 57]] : [[143, 83], [122, 78], [106, 50]];
    const right = covered ? [[174, 83], [195, 84], [181, 57]] : [[174, 83], [192, 100], [199, 108]];
    for (const joints of [left, right]) {
      line(joints, plum, 7);
      for (const [x, y] of joints.slice(0, 2)) dot(x, y, 2.3, cream);
      const [x, y] = joints[2];
      dot(x, y, 5.8, plum);
      dot(x, y, 2.5, cream);
    }
  }, [covered]);
  return <canvas ref={ref} width={640} height={284} className="xp-posture" aria-hidden="true" />;
}

function ScenePanel({ moment, setMoment, next }: { moment: number; setMoment: (choice: number) => void; next: () => void }) {
  const selected = moments[moment];
  return <>
    <div className="xp-panel-head"><span className="xp-role">보호자 · AI 관찰</span><h2>어떤 행동이 보이나요?</h2>
      <p>20.06초 놀이 영상에서 고른 두 장면을 눌러 아이의 손 위치를 비교해 보세요.</p></div>
    <figure className="xp-frame">
      <div className="xp-frame-label"><span>장면을 재구성한 그림</span><b>{selected.time}</b></div>
      <PostureDiagram covered={moment === 1} />
      <figcaption aria-live="polite">{selected.title}</figcaption>
    </figure>
    <div className="xp-moments" role="group" aria-label="비교할 장면">
      {moments.map((item, index) => <button type="button" key={item.time} aria-pressed={moment === index} onClick={() => setMoment(index)}>
        <span className="xp-point" aria-hidden="true" />{item.time}<small>{index === 0 ? '손 올림' : '귀 가림'}</small>
      </button>)}
    </div>
    <p className="xp-scene-detail" aria-live="polite">{selected.detail}</p>
    <details className="xp-details"><summary>영상이 관찰 기록이 되는 과정</summary>
      <p>휴대폰은 자세 좌표로 두 사람의 거리 변화를 살피고, 음성 파형에서 발성·반응 후보를 찾아요. 소리를 낸 사람이나 말의 내용은 파형만으로 특정하기 어려워요. 이 결과는 폰 안에서 숫자 기록(함께한 시간·반응까지 걸린 시간 등)으로만 남고, 관찰 문장에는 쓰이지 않아요.</p>
      <p>관찰 문장은 소리 없는 장면 사진으로만 만들어요. 이 영상에서는 시각을 붙인 사진 12장을 로컬 시각·언어 모델에 전달했고, 모델이 장면을 다시 대조해 화면에서 확인한 행동을 남겼어요.</p>
    </details>
    <button className="xp-primary" type="button" onClick={next}>선생님에게 검토 요청<Icon name="arrow" /></button>
  </>;
}

function TeacherPanel({ action, reason, include, setAction, setReason, setInclude, publish }: {
  action: string; reason: string; include: boolean;
  setAction: (value: string) => void; setReason: (value: string) => void; setInclude: (value: boolean) => void; publish: () => void;
}) {
  return <>
    <div className="xp-panel-head"><span className="xp-role xp-teacher">선생님 · 검토함</span><h2>가정에 어떤 말을 전할까요?</h2>
      <p>공유받은 행동과 공개 자료를 살피고, 선생님의 말로 바꿔 보세요.</p></div>
    <div className="xp-observed"><span>영상에서 확인한 행동</span><p>{observed}</p></div>
    <section className="xp-guidance"><h3>AI가 자료에서 고른 제안</h3><p>{suggested}</p><SourceDetail /></section>
    <label className="xp-check"><input type="checkbox" checked={include} onChange={e => setInclude(e.target.checked)} />이 제안을 검토해 함께 전달</label>
    {include && <div className="xp-fields">
      <label>보호자에게 전할 조치<textarea rows={3} maxLength={600} value={action} onChange={e => setAction(e.target.value)} /></label>
      <label>선생님 판단 근거 (선택)<textarea rows={2} maxLength={600} placeholder="예시 아이의 평소 모습이나 관찰한 점을 적어 보세요." value={reason} onChange={e => setReason(e.target.value)} /></label>
    </div>}
    <p className="xp-hint">{include ? '체험 문장만 입력해 주세요. 작성한 내용은 이 탭에서만 보여요.' : '보호자에게 관찰 문장만 전달해요.'}</p>
    {include && !action.trim() && <p role="status" className="xp-hint">전달할 조치를 적거나 제안 선택을 해제해 주세요.</p>}
    <button type="button" className="xp-primary" disabled={include && !action.trim()} onClick={publish}>검토 완료 · 보호자에게 전달<Icon name="arrow" /></button>
  </>;
}

function SharingPanel({ note, setNote, openResult }: { note: NoteStage; setNote: (value: NoteStage) => void; openResult: () => void }) {
  const unlockHeading = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    // 결과 열기를 누르면 새로 나온 '보호자 · 로그인 체험'으로 초점을 옮겨, 누른 결과를 읽기 프로그램도 알 수 있게 한다.
    if (note === 'authenticate' && opened.current) unlockHeading.current?.focus();
  }, [note]);
  return <>
    <div className="xp-panel-head"><span className="xp-role xp-teacher">선생님 → 보호자 · 전달 체험</span><h2>알림장에서 결과까지</h2>
      <p>선생님이 검토한 결과 링크를 알림장에 직접 붙이고, 보호자 역할로 열어 보세요.</p></div>
    <div className="xp-note">
      <p className="xp-note-from"><img src={assets + 'characters/teacher.webp'} alt="" width="48" height="48" /><span><strong>콩이네 반 알림장</strong><small>키즈노트 사용 과정을 재구성한 예시</small></span></p>
      <p>오늘 보내주신 놀이 장면을 살펴봤어요. 함께 참고할 수 있도록 관찰 기록을 전해 드려요.</p>
      {note === 'compose' ? <button type="button" className="xp-secondary" onClick={() => setNote('linked')}>알림장에 결과 링크 붙이기</button>
        : <button type="button" className="xp-note-link" onClick={() => { opened.current = true; setNote('authenticate'); }}><Icon name="consent" />선생님 검토 결과 열기<Icon name="arrow" /></button>}
    </div>
    {/* 안내 영역은 늘 두고 문구만 바꾼다(새로 끼워 넣은 안내는 읽기 프로그램이 놓치기 쉽다). */}
    <p className="xp-hint" role="status">{note === 'authenticate' ? '아래에 보호자 로그인 체험이 열렸어요.'
      : note === 'linked' ? '링크를 붙였어요. 보호자가 받은 링크를 눌러 보세요.' : '이 과정은 모의 알림장 안에서 진행돼요. 실제 키즈노트 게시물은 생성되지 않아요.'}</p>
    {note === 'authenticate' && <section className="xp-unlock" aria-labelledby="xp-unlock-heading">
      <span className="xp-role">보호자 · 로그인 체험</span><h3 id="xp-unlock-heading" ref={unlockHeading} tabIndex={-1}>누구의 기록을 열까요?</h3>
      <p>실제 서비스에서는 해당 아이의 보호자 계정으로 로그인하면 이 검토 결과로 돌아와요.</p>
      <button className="xp-primary" type="button" onClick={openResult}>콩이 보호자로 결과 확인<Icon name="arrow" /></button>
    </section>}
  </>;
}

function FamilyPanel({ published, reply, sent, setReply, send, reset }: {
  published: Publication; reply: string; sent: string; setReply: (value: string) => void; send: (value: string) => void; reset: () => void;
}) {
  const sentBox = useRef<HTMLDivElement>(null);
  const justSent = useRef(false);
  useEffect(() => {
    // 보낸 뒤 입력 칸이 사라지므로 초점을 보낸 답장으로 옮긴다(초점이 화면 맨 앞으로 떨어지지 않게).
    if (sent && justSent.current) { justSent.current = false; sentBox.current?.focus(); }
  }, [sent]);
  return <>
    <div className="xp-panel-head"><span className="xp-role">보호자 · 검토 결과</span><h2>선생님이 전한 기록이에요</h2>
      <p>방금 선생님 역할로 확인한 내용이 보호자 화면에 이렇게 도착해요.</p></div>
    <article className="xp-family"><p className="xp-sign"><img src={assets + 'characters/teacher.webp'} width="48" height="48" alt="" />콩이네 반 선생님 · 검토 완료</p>
      <h3>관찰한 행동</h3><p>{observed}</p>
      {published.action ? <><h3>선생님이 검토한 조치</h3><p>{published.action}</p>
        {published.reason && <><h3>선생님 판단 근거</h3><p>{published.reason}</p></>}<SourceDetail /></>
        : <p className="xp-hint">이번에는 관찰 내용만 전달했어요.</p>}
    </article>
    <details className="xp-details" open={sent ? true : undefined}><summary>선생님과 이야기하기</summary>
      {sent ? <div className="xp-reply" ref={sentBox} tabIndex={-1}><strong>보호자가 보낸 체험 답장</strong><p>{sent}</p></div>
        : <form onSubmit={e => { e.preventDefault(); if (reply.trim()) { justSent.current = true; send(reply.trim()); } }}>
          <label className="xp-reply-field">선생님께 전할 말<textarea rows={2} maxLength={400} value={reply} placeholder="예시 상황에 맞게 짧은 답장을 써 보세요." onChange={e => setReply(e.target.value)} /></label>
          <button type="submit" className="xp-secondary" disabled={!reply.trim()}>체험 답장 보내기</button>
        </form>}
    </details>
    <Link to="/login?demo=1" {...newTab} className="xp-primary">실제 서비스에서 역할 골라 로그인 ↗</Link>
    <button type="button" className="xp-reset" onClick={reset}>처음부터 다시 체험</button>
  </>;
}

export default function PortfolioExperience() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [params, setParams] = useSearchParams();
  const asked = Number(params.get('step'));
  const step = Number.isInteger(asked) && asked >= 1 ? Math.min(asked - 1, progress.maxStep) : 0;
  const { moment, action, reason, include, published, note } = progress;
  const panelRef = useRef<HTMLElement>(null);
  const priorStep = useRef(step);

  const update = (change: Partial<Progress>) => setProgress(current => {
    const next = { ...current, ...change };
    saveProgress(next);
    return next;
  });
  /** 단계 이동은 방문 기록에 남긴다(휴대폰 뒤로 가기 → 앞 단계). */
  const goTo = (index: number, replace = false) => setParams(index > 0 ? { step: String(index + 1) } : {}, { replace });

  const location = useLocation();
  const navType = useNavigationType();
  const navigate = useNavigate();
  const seen = useRef<{ key: string; idx: number; step: number } | null>(null);
  // 단계 없이(/experience) 들어왔으면 그 기록 위치를 체험의 시작으로 적어 둔다(새로고침·?step= 주소로 들어온 경우는 그대로 둔다).
  useEffect(() => {
    if (params.get('step') !== null) return;
    try { sessionStorage.setItem(BASE_KEY, String(historyIdx())); } catch { /* 저장하지 못하면 새 기록으로 처음 단계를 연다 */ }
    // 처음 그릴 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 주소마다 한 번: 아직 열지 않은 단계 주소면(새로고침으로 진행이 없어졌거나 주소를 고침) 갈 수 있는 단계로 바로잡는다.
  // 뒤로 가기로 다시 닫힌 단계('처음부터 다시'·검토 수정 뒤의 예전 기록)나 지금과 같은 단계에 닿으면
  // 화면이 안 바뀌는 헛누름이 되므로 한 칸 더 뒤로 간다(체험 첫 기록보다 앞이면 체험을 떠난다).
  useEffect(() => {
    const prev = seen.current;
    if (prev?.key === location.key) return;
    const idx = historyIdx();
    const shown = params.get('step');
    const locked = shown !== null && shown !== String(step + 1);
    const back = navType === 'POP' && !!prev && idx < prev.idx;
    if (back && idx > 0 && (locked || step === prev!.step)) {
      seen.current = { key: location.key, idx, step: prev!.step };
      navigate(-1);
      return;
    }
    seen.current = { key: location.key, idx, step };
    if (locked) goTo(step, true);
  });

  useEffect(() => {
    if (priorStep.current !== step) {
      const heading = panelRef.current?.querySelector('h2');
      if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
      panelRef.current?.scrollIntoView({ block: 'start' });
    }
    priorStep.current = step;
  }, [step]);

  /** 선생님 검토 내용을 고치면 이미 전달한 결과와 달라지므로 뒤 단계(알림장·결과)는 다시 전달할 때까지 닫는다. */
  const editReview = (change: Partial<Progress>) => update({ ...change, maxStep: Math.min(progress.maxStep, 1) });
  function publish() {
    if (include && !action.trim()) return;
    update({
      published: { action: include ? action.trim() : null, reason: include ? reason.trim() : '' },
      note: 'compose', maxStep: Math.max(progress.maxStep, 2),
    });
    goTo(2);
  }
  function reset() {
    saveProgress(null);
    setProgress(freshProgress());
    // 체험을 시작한 기록으로 돌아간다. 새 기록을 쌓으면 뒤로 가기가 다시 닫힌 예전 단계 기록들을 지나가야 한다.
    let base = NaN;
    try { base = Number(sessionStorage.getItem(BASE_KEY)); } catch { /* 없으면 아래 */ }
    const idx = historyIdx();
    if (Number.isInteger(base) && base >= 0 && base < idx) navigate(base - idx);
    else goTo(0);
  }
  return <div className="xp">
    <header className="xp-bar"><div><Link to="/" aria-label="시나브로 홈"><BrandMark width={100} /></Link>
      <Link className="xp-real" to="/login?demo=1" {...newTab}>실제 서비스 열기 ↗</Link></div></header>
    <main className="xp-body">
      <div className="xp-intro"><div className="xp-intro-copy"><p className="xp-kicker">시나브로 서비스 체험</p>
        <h1>한 장면을 함께 보는 방법</h1>
        <p>보호자가 기록한 순간을 선생님이 살피고, 다시 가정에 전해요. 콩이의 예시 기록으로 두 역할을 모두 경험해 보세요.</p></div>
        <img className="xp-hero-art" src={assets + 'art/camera-mochi.webp'} width="112" height="112" alt="" />
      </div>
      <div className="xp-workspace">
        <nav className="xp-nav" aria-label="체험 단계"><ol>{steps.map((label, index) => <li key={label}>
          <button type="button" aria-current={step === index ? 'step' : undefined} disabled={index > progress.maxStep}
            onClick={() => goTo(index)}><span>{index < progress.maxStep && index !== step ? '✓' : index + 1}</span>{label}</button>
        </li>)}</ol></nav>
        <section className="xp-panel" ref={panelRef} aria-label={steps[step]}>
          {step === 0 && <ScenePanel moment={moment} setMoment={value => update({ moment: value })}
            next={() => { update({ maxStep: Math.max(progress.maxStep, 1) }); goTo(1); }} />}
          {step === 1 && <TeacherPanel action={action} reason={reason} include={include} setAction={value => editReview({ action: value })}
            setReason={value => editReview({ reason: value })} setInclude={value => editReview({ include: value })} publish={publish} />}
          {step === 2 && <SharingPanel note={note} setNote={value => update({ note: value })}
            openResult={() => { update({ maxStep: LAST_STEP }); goTo(3); }} />}
          {step === 3 && published && <FamilyPanel published={published} reply={progress.reply} sent={progress.sent}
            setReply={value => update({ reply: value })} send={value => update({ sent: value, reply: '' })} reset={reset} />}
        </section>
      </div>
      <aside className="xp-more" aria-label="실제 서비스 사용">
        <div><h2>실제 시나브로 사용하기</h2><p>체험 계정으로 기록·코칭·대화를 사용하거나 내 계정으로 로그인할 수 있어요. {inNativeApp() ? '' : '새 탭에서 열려요.'}</p></div>
        <div className="xp-more-links"><Link to="/login?demo=1" {...newTab}>역할 골라 체험 로그인 ↗</Link>
          <Link to="/login" {...newTab}>내 계정으로 로그인 ↗</Link></div>
      </aside>
    </main>
  </div>;
}
