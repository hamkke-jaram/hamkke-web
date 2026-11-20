import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../../api/client';
import type { Child, Delivery, RecordItem } from '../../api/types';
import { BackLink } from '../../components/feedback';
import Mascot from '../../components/Mascot';
import { usePagedList } from '../../components/paging';
import { ErrorText, Loading, loadStateView, useLoad } from '../../components/ui';
import HomeCoaching from './HomeCoaching';
import HomeFab from './HomeFab';
import WeekCard from './WeekCard';
import { ChevronIcon } from './icons';
import { thisWeekStats } from './week';
import '../extra.css';
import './parent.css';

/** 서버의 ChildService.MAX_CHILDREN_PER_PARENT와 같은 값. */
const MAX_CHILDREN = 5;
/** 서버의 기록 목록 최대 개수(RecordService.list). */
const RECORD_WINDOW = 100;
/** 코칭 카드 이력을 한 번에 가져오는 개수(오늘의 코칭 1장 + 지난 카드). */
const CARD_PAGE = 10;
/** '오늘의 코칭'에서 옆으로 넘겨 볼 카드 수(가장 최근 카드 + 바로 앞의 카드들). 그보다 오래된 카드는 '전체 보기'에 있다. */
const RAIL_CARDS = 3;

/** 서버 RecordResponse에는 저장 시각(createdAt)도 있다. 저장 순서를 알아내는 데만 쓴다. */
type SavedRecord = RecordItem & { createdAt: string };

/**
 * 서버에 가장 나중에 저장된 기록을 고른다. 목록은 촬영 시각(recordedAt) 순이라
 * 갤러리에서 예전 영상을 골라 기록하면 방금 저장한 기록이 맨 앞에 오지 않으므로, 저장 시각과 id로 다시 고른다.
 * 한계: 서버가 촬영 시각 기준 최근 RECORD_WINDOW개만 주므로, 그보다 오래된 촬영일의 영상으로
 * 새로 기록하면 그 기록은 여기서 보이지 않는다(이때는 카드 쪽 비교로 '오늘의 코칭'이 유지된다).
 */
function newestSaved(records: SavedRecord[] | null): SavedRecord | undefined {
  let best: SavedRecord | undefined;
  for (const r of records ?? []) {
    const diff = best ? Date.parse(r.createdAt) - Date.parse(best.createdAt) : 1;
    if (diff > 0 || (diff === 0 && r.id > best!.id)) best = r;
  }
  return best;
}

export default function ChildHome() {
  const { childId } = useParams();
  const id = Number(childId);
  const nav = useNavigate();
  const child = useLoad(() => api<Child>('GET', `/children/${id}`), [id]);
  const cards = usePagedList<Delivery>(`/children/${id}/card-deliveries`, CARD_PAGE, [id]);
  // 최근 기록들. 이번 주 카드와, 가장 나중에 저장된 기록에 카드 대신 상담·기관 안내가 나갔는지 확인하는 데 쓴다.
  const records = useLoad(
    () => api<SavedRecord[]>('GET', `/children/${id}/interaction-records?limit=${RECORD_WINDOW}`),
    [id],
  );
  // 다른 아이로 가는 떠 있는 메뉴와 '우리 아이'로 돌아가는 줄에 쓴다.
  const siblings = useLoad(() => api<Child[]>('GET', '/children'), []);
  // 오류 화면의 '다시 불러오기'를 누르면 화면 전체가 불러오는 표시로 바뀌어 버튼(포커스)이 사라진다. 다 불러온 뒤 제목으로 돌려준다.
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const retrying = useRef(false);
  useEffect(() => {
    if (!child.loading && retrying.current) {
      retrying.current = false;
      h1Ref.current?.focus();
    }
  }, [child.loading]);

  // 뒤로 줄이 늦게 나타나 제목이 밀리지 않도록 아이 목록까지 불러온 뒤 그린다.
  if (child.loading || siblings.loading) return <Loading />;
  const childCount = siblings.data?.length ?? 0;
  const backLink = childCount > 1 ? <BackLink to="/p" label="우리 아이" /> : null;

  if (child.error || !child.data) {
    // 주소의 아이 번호가 숫자가 아니면(서버는 400) 다시 불러와도 소용없으니 '찾을 수 없어요'로 안내한다.
    const missing =
      !Number.isInteger(id) ||
      !child.error ||
      (child.error instanceof ApiError && [400, 403, 404].includes(child.error.status));
    return (
      <div>
        {backLink}
        {missing ? (
          <>
            <h1 ref={h1Ref} tabIndex={-1}>
              아이 정보를 찾을 수 없어요
            </h1>
            <p className="lead">우리 아이 목록에서 다시 골라 주세요.</p>
            <Link to="/p" className="btn block">
              우리 아이 목록으로
            </Link>
          </>
        ) : (
          <>
            <h1 ref={h1Ref} tabIndex={-1}>
              아이 정보를 불러오지 못했어요
            </h1>
            <ErrorText error={child.error} />
            <div className="stack">
              <button
                type="button"
                className="btn block"
                onClick={() => {
                  retrying.current = true;
                  child.reload();
                }}
              >
                다시 불러오기
              </button>
              <Link to="/p" className="btn block secondary">
                우리 아이 목록으로
              </Link>
            </div>
          </>
        )}
      </div>
    );
  }
  const c = child.data;
  // 가장 나중에 저장된 기록에 카드 대신 안내가 나갔다면(NEEDS_ATTENTION) '오늘의 코칭' 자리에 안내를 보여 준다.
  // 카드는 기록 저장 직후에 전달되므로, 그 안내 기록보다 나중에 전달된 카드가 있으면 카드를 보여 준다.
  const newest = newestSaved(records.data);
  const newestCard = cards.items?.[0];
  const showGuidance =
    newest?.changeTrend === 'NEEDS_ATTENTION' && (!newestCard || Date.parse(newest.createdAt) >= Date.parse(newestCard.deliveredAt));
  const latest = records.loading || showGuidance ? undefined : newestCard;
  const pastCards = cards.items ? (showGuidance ? cards.items : cards.items.slice(1)) : [];
  const replaceCard = (d: Delivery) => cards.setItems((list) => list?.map((x) => (x.id === d.id ? d : x)) ?? null);
  const dropCard = (d: Delivery) => cards.setItems((list) => list?.filter((x) => x.id !== d.id) ?? null);
  // 이번 주(한국 시간 월요일부터)에 찍은 영상의 기록을 요일별로 모은다.
  const week = thisWeekStats(records.data);
  const hasRecords = (records.data?.length ?? 0) > 0;
  // '오늘의 코칭'에서 넘겨 볼 카드: 가장 최근 카드와 그 앞의 카드 몇 장. 나머지는 '전체 보기'에 있다.
  const railCards = latest ? [latest, ...pastCards.slice(0, RAIL_CARDS - 1)] : [];

  return (
    <div className="child-home">
      {backLink}
      {/* 화면 머리(Figma 홈1): 왼쪽 정렬 큰 제목 + 한 줄 부제. 나이·정보 고치기는 설정 → 등록된 아이로 옮겼다. */}
      <div className="home-head">
        <h1 ref={h1Ref} tabIndex={-1}>
          {c.nickname}의 하루
        </h1>
        <p className="home-sub">오늘도 함께, 조금씩 자라요</p>
      </div>

      <Link to={`/p/children/${id}/record`} className="btn block home-record" data-demo="childhome-record-link">
        영상 기록하기
        <img className="home-record-art" src={`${import.meta.env.BASE_URL}art/camera-mochi.webp`} alt="" width={44} height={44} decoding="async" />
      </Link>

      {/* 카드 대신 안내가 나간 경우: '오늘의 코칭' 자리에 그대로 둔다. 캐릭터는 두지 않는다. */}
      {showGuidance && (
        <section className="card warm" aria-label="상담·기관 연결 안내">
          <h2>함께 이야기 나눌 곳도 있어요</h2>
          <p style={{ marginTop: 0 }}>
            꾸준히 기록해 주셔서 고마워요. 기록은 그날의 컨디션이나 촬영 환경에 따라서도 달라질 수 있어요. 마음이 쓰이실
            때는 혼자 고민하지 마시고 전문가나 가까운 기관과 편하게 이야기 나눠 보시는 것도 도움이 될 수 있어요.
          </p>
          <Link to="/support" className="btn block secondary">
            상담·기관 연결 안내 보기
          </Link>
        </section>
      )}

      {latest && (
        // Figma 홈1: 제목 + 오른쪽 '전체 보기 >', 크림 카드를 옆으로 넘겨 본다.
        <section className="home-sec" aria-labelledby="childhome-coach-h">
          <div className="home-sec-head">
            <h2 id="childhome-coach-h" tabIndex={-1}>
              오늘의 코칭
            </h2>
            <Link to={`/p/children/${id}/coaching`} className="home-sec-link" data-demo="childhome-past-link">
              전체 보기
              <ChevronIcon size={16} />
            </Link>
          </div>
          <HomeCoaching childId={id} deliveries={railCards} onUpdated={replaceCard} onGone={dropCard} />
        </section>
      )}
      {/* 카드를 못 불러오면 '오늘의 코칭'이 조용히 사라지지 않게 알린다. */}
      {!showGuidance && cards.error != null && !cards.items && (
        <section className="card" aria-labelledby="childhome-coach-err-h">
          <h2 id="childhome-coach-err-h">코칭 카드</h2>
          {loadStateView(cards, '코칭 카드를')}
        </section>
      )}

      {/* 주간 기록(Figma 홈1): 이번 주 기간·합·요일 막대. 카드를 누르면 '주간 기록' 화면(홈_주간기록)으로 간다. */}
      <section className="home-sec" aria-labelledby="childhome-week-h">
        <div className="home-sec-head">
          <h2 id="childhome-week-h">주간 기록</h2>
        </div>
        {loadStateView(records, '주간 기록을') ?? (
          <Link to={`/p/children/${id}/week`} className="card home-week-link" data-demo="childhome-week-link" aria-label="주간 기록 자세히 보기">
            {hasRecords ? (
              <WeekCard week={week} />
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                첫 기록을 남기면 주 단위로 변화를 모아 보여 드려요. 매일 볼 필요는 없어요. 한 주에 한두 번이면 충분해요.
              </p>
            )}
          </Link>
        )}
      </section>

      {/* Figma 홈1: 주간 기록 아래 '전문가의 도움이 필요하다면' 크림 띠. 상담·기관 안내로 간다. */}
      <Link to="/support" className="expert-banner">
        <span className="expert-title">전문가의 도움이 필요하다면</span>
        <span className="expert-sub">아이에게 맞는 상담과 가까운 기관을 알아보세요.</span>
        <span className="expert-foot">
          <Mascot name="family" size={150} />
          <span className="expert-go">
            상담 · 기관 안내
            <ChevronIcon size={16} />
          </span>
        </span>
      </Link>

      {/* Figma '홈1_하단 버튼': 오른쪽 아래에 떠 있는 노란 버튼 → 아이 추가하기 · 다른 아이 · 선생님 이야기 */}
      <HomeFab
        others={(siblings.data ?? []).filter((k) => k.id !== id)}
        canAdd={childCount < MAX_CHILDREN}
        onStory={() => nav(`/p/children/${id}/stories`)}
      />
    </div>
  );
}
