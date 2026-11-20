import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { Observation, TeacherChild } from '../../api/types';
import Mascot from '../../components/Mascot';
import { usePagedList } from '../../components/paging';
import { Loading, MoreButton, formatAge, loadStateView, useLoad } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { ChevronIcon } from '../parent/icons';
import InviteCode from './InviteCode';
import TeacherFab from './TeacherFab';
import { currentChild, rememberChild, storyDate } from './storyUtils';
import '../parent/parent.css';
import './teacher.css';

/*
 * Figma '선생님 홈화면'
 *   김선생님 / 꿈나무 유치원 | 고우반 → [이야기 작성] → 선생님 이야기(그림·날짜·제목·한 줄) → AI 코칭 확인하기 → 전문가의 도움
 *   오른쪽 아래 떠 있는 버튼: 아이 추가하기 · 다른 아이로 바꾸기.
 * 연결된 아이가 없으면 '보호자 초대코드' 화면(InviteCode)이 홈이다.
 */

const STORY_PAGE = 20;

/** 로그인 없이 시작한 선생님의 기본 이름은 '선생님'이라 '님'을 한 번 더 붙이지 않는다. */
export function teacherTitle(name: string | undefined | null): string {
  if (!name) return '선생님';
  return name.endsWith('님') ? name : `${name}님`;
}

export default function TeacherHome() {
  const children = useLoad(() => api<TeacherChild[]>('GET', '/teacher/children'), []);
  const [picked, setPicked] = useState<number | null>(null);

  if (children.loading && !children.data) return <Loading />;
  const fail = loadStateView(children, '연결된 아이를');
  if (fail) return fail;
  const list = children.data ?? [];
  const child = currentChild(list, picked ?? undefined);
  if (!child) return <InviteCode onLinked={children.reload} />;

  return (
    <StoryHome
      key={child.id}
      child={child}
      others={list.filter((c) => c.id !== child.id)}
      onPick={(c) => {
        rememberChild(c.id);
        setPicked(c.id);
        window.scrollTo({ top: 0 });
      }}
    />
  );
}

function StoryHome({ child, others, onPick }: { child: TeacherChild; others: TeacherChild[]; onPick: (c: TeacherChild) => void }) {
  const { user } = useAuth();
  const id = child.id;
  const notes = usePagedList<Observation>(`/children/${id}/observations`, STORY_PAGE, [id]);
  const place = [user?.institution, user?.className].filter(Boolean).join(' | ');

  return (
    <div className="th-home">
      <header className="th-head">
        <h1 className="th-name">{teacherTitle(user?.displayName)}</h1>
        {place ? (
          <p className="th-place">{place}</p>
        ) : (
          <Link to="/account" className="th-place th-place-empty">
            기관·반 이름 적기
          </Link>
        )}
      </header>

      {/* 디자인에는 아이 줄이 없지만, 지금 누구의 홈인지와 공유 기록·목표 화면으로 가는 길은 있어야 해서 한 줄로 둔다.
          다른 아이로 바꾸기는 오른쪽 아래 둥근 버튼에서 한다. */}
      <Link to={`/t/children/${id}`} className="th-child-line" data-demo="th-child">
        <strong>{child.nickname}</strong> · {formatAge(child.ageMonths)} · 공유 기록·목표 보기
        <ChevronIcon size={16} />
      </Link>

      {/* Figma 5-3: 연보라 넓은 '이야기 작성' 버튼, 글자 오른쪽에 연필 그림 */}
      <Link to={`/t/children/${id}/story/new`} className="btn block th-write" data-demo="th-write">
        이야기 작성
        <PencilArt />
      </Link>

      <section aria-labelledby="th-story-h">
        <h2 id="th-story-h" className="th-section-title">
          선생님 이야기
        </h2>
        {notes.loading && !notes.items ? (
          <Loading />
        ) : (
          (loadStateView(notes, '선생님 이야기를') ??
          (notes.items && notes.items.length === 0 ? (
            <p className="muted th-empty">아직 쓴 이야기가 없어요. 오늘 {child.nickname} 곁에서 있었던 일을 보호자에게 전해 보세요.</p>
          ) : (
            // Figma 5-3: 그림 없이 날짜(가장 최근 이야기에 노란 점) + 두 줄 미리보기. 보호자 쪽 목록과 같은 모양이다.
            <ul className="pstory-rows th-story-rows">
              {notes.items?.map((n, i) => (
                <li key={n.id}>
                  <Link to={`/t/children/${id}/story/${n.id}`} className="pstory-row">
                    <span className="pstory-date">
                      {i === 0 && <span className="pstory-new" aria-label="최근 이야기" />}
                      {storyDate(n.observedOn)}
                    </span>
                    <span className="pstory-line">{n.title ? `${n.title} · ${n.content}` : n.content}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )))
        )}
        <MoreButton list={notes} label="이야기 더 보기" />
      </section>

      {/* Figma 5-3 'AI 코칭 확인하기 >' 카드: 제목·한 줄은 왼쪽 위, 모찌 그림은 오른쪽 아래. */}
      <Link to={`/t/children/${id}/coaching`} className="th-card" data-demo="th-coaching">
        <span className="th-card-title">
          AI 코칭 확인하기
          <ChevronIcon size={18} />
        </span>
        <span className="th-card-sub">가정에서 공유된 코칭</span>
        <Mascot name="teddy" size={112} />
      </Link>
      {/* 가정 영상에서 AI가 본 아이 행동과 보호자 대응(줄인 형태). 코칭과 섞이지 않게 따로 둔다(디자인에는 없는 카드). */}
      <Link to={`/t/children/${id}/home-scenes`} className="th-card" data-demo="th-scenes">
        <span className="th-card-title">
          가정에서 본 장면
          <ChevronIcon size={18} />
        </span>
        <span className="th-card-sub">아이의 행동과 보호자의 대응</span>
        <Mascot name="friend" size={112} />
      </Link>
      <Link to={`/t/children/${id}/ai-reviews`} className="th-review-line" data-demo="th-ai-reviews">
        가정 영상 검토하기
        <ChevronIcon size={16} />
      </Link>
      <p className="th-card-note">* 보호자가 항목을 체크했을 때만 공유돼요</p>

      <Link to="/support" className="expert-banner th-expert">
        <span className="expert-title">전문가의 도움이 필요하다면</span>
        <span className="expert-sub">아이에게 맞는 상담과 가까운 기관을 알아보세요.</span>
        <span className="th-expert-foot">
          <Mascot name="family" size={150} />
          <span className="expert-go">
            상담 · 기관 안내
            <ChevronIcon size={16} />
          </span>
        </span>
      </Link>

      <TeacherFab others={others} onPick={onPick} />
    </div>
  );
}

/** '이야기 작성' 버튼의 연필 그림(Figma 그림 파일이 저장소에 없어 같은 느낌으로 그렸다). */
function PencilArt() {
  return (
    <svg className="th-write-art" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <g transform="rotate(40 16 16)">
        <rect x="12" y="4" width="8" height="18" rx="1.5" fill="#ffc144" />
        <rect x="12" y="4" width="8" height="4" rx="1.5" fill="#f4a6a6" />
        <path d="M12 22h8l-4 7z" fill="#f6dcb5" />
        <path d="M15 27.2h2L16 29z" fill="#5a3b2e" />
      </g>
    </svg>
  );
}
