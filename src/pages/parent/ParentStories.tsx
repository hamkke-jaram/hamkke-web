import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { Goal, Observation } from '../../api/types';
import SubHead from '../../components/SubHead';
import { usePagedList } from '../../components/paging';
import { Loading, MoreButton, loadStateView, useLoad } from '../../components/ui';
import TalkEntry from '../../talk/TalkEntry';
import { ChevronIcon } from './icons';
import './parent.css';

/*
 * 보호자가 보는 '선생님 이야기'(Figma '선생님 이야기' 목록·상세). 아이 홈의 떠 있는 메뉴에서 온다.
 * - /p/children/:id/stories          날짜별 목록(굵은 날짜 + 두 줄 미리보기, 가장 최근 이야기에 노란 점)
 * - /p/children/:id/stories/:noteId  자세히: 첨부한 코칭 + 오늘의 이야기 + '선생님과의 대화창 가기'
 * 선생님이 세운 목표는 목록 위에 짧게 둔다(디자인에는 없지만 보호자가 받아야 하는 정보라 빼지 않는다).
 */

const PAGE = 20;
const GOAL_STATUS: Record<string, string> = { IN_PROGRESS: '진행 중', ACHIEVED: '이뤘어요', ARCHIVED: '보관' };

/** '2026-11-19' → '11월 19일' */
export function storyDay(date: string): string {
  const [, m, d] = date.split('-');
  return `${Number(m)}월 ${Number(d)}일`;
}

export function ParentStoryList() {
  const id = Number(useParams().childId);
  const notes = usePagedList<Observation>(`/children/${id}/observations`, PAGE, [id]);
  const goals = useLoad(() => api<Goal[]>('GET', `/children/${id}/goals`), [id]);
  const activeGoals = (goals.data ?? []).filter((g) => g.status !== 'ARCHIVED');

  return (
    <div className="story-list-page">
      <SubHead title="선생님 이야기" fallback={`/p/children/${id}`} />
      {activeGoals.length > 0 && (
        <section className="story-goals" aria-label="선생님이 세운 목표">
          {activeGoals.map((g) => (
            <div key={g.id} className="story-goal">
              <span className={g.status === 'ACHIEVED' ? 'chip brand' : 'chip'}>{GOAL_STATUS[g.status]}</span>
              <strong>{g.title}</strong>
            </div>
          ))}
        </section>
      )}
      {notes.loading && !notes.items ? (
        <Loading />
      ) : (
        (loadStateView(notes, '선생님 이야기를') ??
        (notes.items && notes.items.length === 0 ? (
          <p className="muted">아직 선생님이 남긴 이야기가 없어요. 선생님과 연결하면 이야기가 여기에 보여요.</p>
        ) : (
          <ul className="pstory-rows" data-demo="pstory-list">
            {notes.items?.map((n, i) => (
              <li key={n.id}>
                <Link to={`/p/children/${id}/stories/${n.id}`} state={{ note: n }} className="pstory-row">
                  <span className="pstory-date">
                    {i === 0 && <span className="pstory-new" aria-label="최근 이야기" />}
                    {storyDay(n.observedOn)}
                  </span>
                  {n.title && <strong className="pstory-title">{n.title}</strong>}
                  <span className="pstory-line">{n.content}</span>
                </Link>
              </li>
            ))}
          </ul>
        )))
      )}
      <MoreButton list={notes} label="이야기 더 보기" />
      <div className="pstory-talk">
        <TalkEntry childId={id} role="PARENT" />
      </div>
    </div>
  );
}

export function ParentStoryDetail() {
  const params = useParams();
  const id = Number(params.childId);
  const nid = Number(params.noteId);
  const fromState = (useLocation().state as { note?: Observation } | null)?.note;
  const list = usePagedList<Observation>(fromState ? null : `/children/${id}/observations`, 100, [id, nid]);
  const note = fromState?.id === nid ? fromState : list.items?.find((n) => n.id === nid);

  if (!note && list.loading) return <Loading />;
  return (
    <div className="pstory-detail">
      <SubHead title="선생님 이야기" fallback={`/p/children/${id}/stories`} />
      {!note ? (
        (loadStateView(list, '선생님 이야기를') ?? <p className="muted">이야기를 찾을 수 없어요. 목록에서 다시 골라 주세요.</p>)
      ) : (
        <>
          {note.card && (
            <Link to={`/p/children/${id}/coaching/${note.card.deliveryId}`} className="pstory-coach">
              <span className="pstory-coach-text">
                <strong>{note.card.title}</strong>
                <span>{note.card.body.split(/(?<=[.!?。])\s/)[0]}</span>
              </span>
              <ChevronIcon size={18} />
            </Link>
          )}
          <h2 className="pstory-h">{note.title || '오늘의 이야기'}</h2>
          <div className="pstory-body">
            <p className="pstory-meta">
              {storyDay(note.observedOn)} · {note.teacherName}
            </p>
            {note.content}
          </div>
          <Link to={`/p/children/${id}/talk`} className="btn block pstory-go">
            선생님과의 대화창 가기
          </Link>
        </>
      )}
    </div>
  );
}
