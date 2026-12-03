import { useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../../api/client';
import { STORY_BODY_LIMIT, STORY_TITLE_LIMIT, type AttachedCard, type Delivery, type Observation, type TeacherChild } from '../../api/types';
import SubHead from '../../components/SubHead';
import { poseFor, poseSrc } from '../../components/coachingArt';
import { buddy } from '../../components/buddyBus';
import { refocus, useToast } from '../../components/feedback';
import { useSharedDetail } from './useSharedDetail';
import { ErrorText, Loading, loadStateView, useLoad } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { firstSentence } from '../parent/coachText';
import { ChevronIcon } from '../parent/icons';
import { CoachPicker } from './TeacherCoaching';
import { StoryDraftTools } from './StoryDraftTools';
import { storyDate, storyPose, todayIso } from './storyUtils';
import '../parent/parent.css';
import './teacher.css';

/*
 * Figma '선생님 이야기' 두 화면.
 * - /t/children/:id/story/new      쓰기: 날짜 → 제목 → 본문 → 코칭 첨부하기(연보라 줄) → 메모 보내기.
 * - /t/children/:id/story/:noteId  보기: ‹ 선생님 이야기 / 날짜 / 본문 / 첨부한 코칭.
 * 보낸 이야기는 보호자 아이 홈의 '선생님 이야기'에 제목·첨부 코칭과 함께 보인다.
 */

/** 첨부한 코칭 한 줄(연보라). onRemove가 있으면 오른쪽에 빼기(×). */
function AttachedRow({ card, deliveredLabel, onOpen, onRemove }: { card: AttachedCard; deliveredLabel?: string; onOpen?: () => void; onRemove?: () => void }) {
  const pose = poseFor({ code: card.code, metricFocus: undefined as never });
  const body = (
    <>
      <span className="story-attach-art">
        <img src={poseSrc(pose)} alt="" width={56} height={56} decoding="async" />
      </span>
      <span className="story-row-text">
        {deliveredLabel && <span className="story-row-date">{deliveredLabel}</span>}
        <strong>{card.title}</strong>
        <span className="story-row-line">{firstSentence(card.body)}</span>
      </span>
    </>
  );
  return (
    <div className="story-attach">
      {onOpen ? (
        <button type="button" className="story-attach-main" onClick={onOpen} aria-label={`첨부한 코칭 ${card.title} 바꾸기`}>
          {body}
          <ChevronIcon size={20} />
        </button>
      ) : (
        <div className="story-attach-main">{body}</div>
      )}
      {onRemove && (
        <button type="button" className="story-attach-x" aria-label="첨부한 코칭 빼기" onClick={onRemove}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}

function asAttached(d: Delivery): AttachedCard {
  return { deliveryId: d.id, cardId: d.card.id, code: d.card.code, title: d.card.title, body: d.card.body };
}

function deliveredDate(d: Delivery): string {
  const t = new Date(d.deliveredAt);
  return Number.isNaN(t.getTime()) ? '' : `${t.getMonth() + 1}월 ${t.getDate()}일`;
}

export function StoryCompose() {
  const id = Number(useParams().childId);
  const { user } = useAuth();
  return <StoryEditor key={`${user?.id}-${id}`} id={id} />;
}

function StoryEditor({ id }: { id: number }) {
  const nav = useNavigate();
  const toast = useToast();
  const passed = useLocation().state as { deliveryId?: number; delivery?: { id: number } } | null;
  const [date, setDate] = useState(todayIso);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(passed?.deliveryId ?? passed?.delivery?.id ?? null);
  const shared = useSharedDetail<Delivery>(selectedId ? `/children/${id}/card-deliveries/${selectedId}` : null);
  const attached = shared.data;
  const [picking, setPicking] = useState(false);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const attachArea = useRef<HTMLDivElement>(null);
  // '받는 사람' 줄에 아이 별칭을 쓰려고만 불러온다. 못 불러오면 '아이 보호자'로 둔다.
  const kids = useLoad(() => api<TeacherChild[]>('GET', '/teacher/children'), []);
  const toName = kids.data?.find((c) => c.id === id)?.nickname;
  const returnFocus = useRef(false);

  // 고르기 화면을 닫고 돌아오면 '코칭 첨부하기' 자리로 포커스를 돌려놓는다.
  useEffect(() => {
    if (picking || !returnFocus.current) return;
    returnFocus.current = false;
    const el = attachArea.current?.querySelector<HTMLElement>('.story-attach-main, .story-attach-add');
    el?.scrollIntoView({ block: 'nearest' });
    el?.focus({ preventScroll: true });
  }, [picking]);

  function closePicker() {
    returnFocus.current = true;
    setPicking(false);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (selectedId && !attached) {
      setFormError(new Error('첨부할 코칭을 확인하거나 첨부를 빼 주세요.'));
      return;
    }
    if (!content.trim()) {
      flushSync(() => setBodyError('아이와 있었던 일을 적어 주세요.'));
      refocus(bodyRef.current);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await api<Observation>('POST', `/children/${id}/observations`, {
        content: content.trim(),
        observedOn: date,
        title: title.trim() || undefined,
        cardDeliveryId: attached?.id,
      });
      toast('이야기를 보냈어요. 보호자 화면에 바로 보여요.');
      buddy.emit('cheer');
      nav('/t', { replace: true });
    } catch (err) {
      // 404·403이면 먼저 아이와 아직 연결돼 있는지 확인한다(연결이 끊긴 것을 첨부 문제로 잘못 알리고 첨부를 빼지 않게).
      const linked = err instanceof ApiError && [403, 404].includes(err.status)
        ? await api<TeacherChild[]>('GET', '/teacher/children').then((l) => l.some((c) => c.id === id), () => true)
        : true;
      if (linked && err instanceof ApiError && err.status === 404 && attached) {
        setSelectedId(null);
        setFormError(new Error('이 코칭을 공유할 수 없어 첨부를 뺐어요. 이야기를 확인한 뒤 다시 보내 주세요.'));
      } else if (err instanceof ApiError && [403, 404].includes(err.status)) {
        // 쓰는 사이 보호자가 연결을 끊은 경우. 쓴 글은 그대로 둔다.
        setFormError(new Error('보내지 못했어요. 보호자와의 연결이 끊겼을 수 있어요. 연결된 아이 목록에서 확인해 주세요.'));
      } else {
        setFormError(err);
      }
    } finally {
      setBusy(false);
    }
  }

  // 연결된 아이 목록에 없으면(연결이 끊김) 다 쓰게 한 뒤 실패시키지 말고 먼저 알린다.
  if (kids.data && !kids.data.some((c) => c.id === id)) {
    return (
      <div className="story-page">
        <SubHead title="선생님 이야기" fallback="/t" />
        <p className="lead">이 아이에게 이야기를 보낼 수 없어요. 보호자와의 연결이 끊겼을 수 있어요.</p>
        <Link to="/t" className="btn block">연결된 아이 목록으로</Link>
      </div>
    );
  }

  if (picking) {
    return (
      <CoachPicker
        childId={id}
        selectedId={selectedId}
        onClose={closePicker}
        onPick={(d) => {
          setSelectedId(d.id);
          setFormError(null);
          closePicker();
        }}
      />
    );
  }

  return (
    <form className="story-page" onSubmit={send} noValidate>
      <SubHead title="선생님 이야기" fallback="/t" />
      {/* Figma 5-6: 맨 위에 '+ 참고한 코칭 가져오기' → 오늘의 이야기 상자 → 받는 사람 → 메모 보내기 */}
      <div className="story-attach-top" ref={attachArea}>
      <h2 className="sr-only">코칭 첨부하기</h2>
      {attached ? (
        <AttachedRow
          card={asAttached(attached)}
          deliveredLabel={deliveredDate(attached)}
          onOpen={() => setPicking(true)}
          onRemove={() => {
            setSelectedId(null);
            setFormError(null);
          }}
        />
      ) : selectedId ? (
        <div>
          {loadStateView(shared, '첨부할 코칭을')}
          <button type="button" className="btn secondary" onClick={() => setSelectedId(null)}>첨부 빼기</button>
        </div>
      ) : (
        <button type="button" className="story-attach-add" data-demo="th-story-attach" onClick={() => setPicking(true)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          참고한 코칭 가져오기
        </button>
      )}
      </div>
      <label className="story-date">
        <span>{storyDate(date)}</span>
        <span className="sr-only">관찰한 날 바꾸기</span>
        <input
          type="date"
          data-demo="th-story-date"
          value={date}
          max={todayIso()}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
      </label>
      <label className="sr-only" htmlFor="story-title">
        제목
      </label>
      <input
        id="story-title"
        className="story-title-input"
        data-demo="th-story-title"
        type="text"
        placeholder="제목 (예: 즐거운 공놀이)"
        maxLength={STORY_TITLE_LIMIT}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <label className="story-body-label" htmlFor="story-body">
        오늘의 이야기
      </label>
      <textarea
        id="story-body"
        ref={bodyRef}
        className="story-body-input"
        data-demo="th-story-body"
        placeholder="오늘 아이에게 무슨 일이 있었는지 말해주세요."
        maxLength={STORY_BODY_LIMIT}
        rows={8}
        value={content}
        aria-invalid={bodyError ? true : undefined}
        aria-describedby={bodyError ? 'story-body-err' : 'story-body-count'}
        onChange={(e) => {
          setContent(e.target.value);
          setBodyError(null);
        }}
      />
      <div className="story-count" id="story-body-count">
        {content.length}/{STORY_BODY_LIMIT}
      </div>
      {bodyError && (
        <p className="error" id="story-body-err" role="alert">
          {bodyError}
        </p>
      )}

      <p className="story-to">
        <span>받는 사람</span>
        <strong>{toName ? `${toName} 보호자` : '아이 보호자'}</strong>
      </p>

      <StoryDraftTools childId={id} title={title} memo={content} sending={busy} onApply={(draft) => {
        setTitle(previous => previous.trim() ? previous : draft.title);
        setContent(draft.content);
        setBodyError(null);
        toast('초안을 적용했어요. 보내기 전에 내용을 확인해 주세요.');
        refocus(bodyRef.current);
      }} />

      <div className="story-bottom">
        <ErrorText error={formError} />
        <button type="submit" className="btn block story-send" data-demo="th-story-send" aria-disabled={busy || undefined}>
          {busy ? '보내는 중…' : '메모 보내기'}
        </button>
      </div>
    </form>
  );
}

export function StoryView() {
  const { childId, noteId } = useParams();
  const id = Number(childId);
  const nid = Number(noteId);
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const list = useSharedDetail<Observation>(`/children/${id}/observations/${nid}`);
  const note = list.data;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (!note) {
    return (
      <div>
        <SubHead title="선생님 이야기" fallback="/t" />
        {list.loading ? <Loading />
          : list.error instanceof ApiError && [403, 404].includes(list.error.status)
            ? <>
              {/* 보호자와 연결이 끊겼거나 이야기가 지워졌으면 '다시 불러오기' 대신 이유와 갈 곳을 알린다. */}
              <p className="lead">이 이야기를 볼 수 없어요. 보호자와의 연결이 끊겼거나 이야기가 지워졌을 수 있어요.</p>
              <Link to="/t" className="btn block">연결된 아이 목록으로</Link>
            </>
            : (loadStateView(list, '선생님 이야기를') ?? <p className="muted">이 이야기를 찾을 수 없어요.</p>)}
      </div>
    );
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api('DELETE', `/children/${id}/observations/${nid}`);
      toast('이야기를 지웠어요.');
      nav('/t', { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const mine = user?.id === note.teacherId;
  return (
    <article className="story-page">
      <SubHead title="선생님 이야기" fallback="/t" />
      <p className="story-date">{storyDate(note.observedOn)}</p>
      {note.title && <h2 className="story-view-title">{note.title}</h2>}
      <p className="story-view-body">{note.content}</p>
      {!note.card && (
        <img className="story-view-art" src={poseSrc(storyPose(note))} alt="" width={120} height={120} decoding="async" />
      )}

      <div className="story-bottom">
        {note.card && (
          <>
            <h2 className="story-attach-h">첨부한 코칭</h2>
            <AttachedRow
              card={note.card}
              onOpen={() => nav(`/t/children/${id}/coaching/${note.card!.deliveryId}`)}
            />
          </>
        )}
        <ErrorText error={error} />
        {mine &&
          (confirming ? (
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn secondary" style={{ flex: 1 }} onClick={() => setConfirming(false)}>
                그대로 두기
              </button>
              <button type="button" className="btn danger" style={{ flex: 1 }} onClick={remove} aria-disabled={busy || undefined}>
                {busy ? '지우는 중…' : '지우기'}
              </button>
            </div>
          ) : (
            <button type="button" className="btn ghost small story-delete" onClick={() => setConfirming(true)}>
              이 이야기 지우기
            </button>
          ))}
      </div>
    </article>
  );
}
