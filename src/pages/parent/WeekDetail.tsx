import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { RecordItem, WeekSummary } from '../../api/types';
import SubHead from '../../components/SubHead';
import { Loading, WeeklyChart, WeeklyTable, formatDuration, loadStateView, useLoad } from '../../components/ui';
import WeekCard from './WeekCard';
import { thisWeekStats } from './week';
import './parent.css';

/** 서버의 기록 목록 최대 개수(RecordService.list). */
const RECORD_WINDOW = 100;
/** 주별 변화 그래프에 보여 줄 주 수. */
const WEEKS = 8;

/**
 * Figma '홈_주간기록'(/p/children/:id/week). 홈의 주간 기록 카드를 누르면 온다.
 * - 함께한 시간: 이번 주 카드(홈과 같은 카드)
 * - 반응 속도: 가장 최근 기록의 수치 세 칸(함께한 시간·반응까지·크게 운 횟수) + 주별 변화 그래프
 * 수치는 우리 집 기록의 변화만 보여 준다. 다른 아이와 견주는 기준은 두지 않는다.
 */
export default function WeekDetail() {
  const id = Number(useParams().childId);
  const records = useLoad(() => api<RecordItem[]>('GET', `/children/${id}/interaction-records?limit=${RECORD_WINDOW}`), [id]);
  const weekly = useLoad(() => api<{ weeks: WeekSummary[] }>('GET', `/children/${id}/weekly-summary?weeks=${WEEKS}`), [id]);

  if (records.loading && !records.data) return <Loading />;
  const list = records.data ?? [];
  const week = thisWeekStats(list);
  // 목록은 촬영 시각 최신순이다. 반응 속도 칸은 가장 최근 영상 한 개의 수치를 보여 준다.
  const last = list[0];
  const weeks = weekly.data?.weeks ?? [];

  return (
    <div className="week-detail">
      <SubHead title="주간 기록" fallback={`/p/children/${id}`} />
      {loadStateView(records, '주간 기록을') ?? (
        <>
          <section className="home-sec" aria-labelledby="wd-joint-h">
            <h2 id="wd-joint-h" className="wd-h">
              함께한 시간
            </h2>
            <div className="card">
              {list.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>
                  첫 기록을 남기면 주 단위로 변화를 모아 보여 드려요. 한 주에 한두 번이면 충분해요.
                </p>
              ) : (
                <WeekCard week={week} />
              )}
            </div>
          </section>

          <section className="home-sec" aria-labelledby="wd-resp-h">
            <h2 id="wd-resp-h" className="wd-h">
              반응 속도
            </h2>
            {last ? (
              <ul className="wd-stats" aria-label="가장 최근 영상의 수치">
                <li>
                  <span className="wd-stat-label">함께한 시간</span>
                  {/* 1분이 안 되는 영상도 많아서 분으로 반올림하지 않는다(12초가 '0분'으로 보이던 문제). */}
                  <strong className="wd-stat-value">{formatDuration(last.jointPlaySeconds)}</strong>
                  <span className="wd-stat-note">이번 영상</span>
                </li>
                <li>
                  <span className="wd-stat-label">반응까지</span>
                  <strong className="wd-stat-value">
                    {last.responseLatencySec == null ? '—' : `${last.responseLatencySec.toFixed(1)}초`}
                  </strong>
                  {/* 분석 결과 화면과 같은 문장. 반응 시간을 재지 못했으면 주고받은 횟수도 말하지 않는다. */}
                  <span className="wd-stat-note">
                    {last.responseLatencySec == null ? '이번 영상에선 살펴보기 어려웠어요' : `${last.respondedBidCount}번 주고받았어요`}
                  </span>
                </li>
                <li>
                  <span className="wd-stat-label">크게 운 횟수</span>
                  <strong className="wd-stat-value">{last.distressEpisodeCount}번</strong>
                  <span className="wd-stat-note">영상 안에서</span>
                </li>
              </ul>
            ) : (
              <p className="muted">기록을 남기면 반응까지 걸린 시간을 보여 드려요.</p>
            )}
            <div className="card">
              {weekly.loading && !weekly.data ? (
                <Loading />
              ) : weeks.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>
                  최근 {WEEKS}주에 함께 논 기록은 없어요. 다시 기록하면 주 단위로 변화를 모아 보여 드려요.
                </p>
              ) : (
                <>
                  <WeeklyChart weeks={weeks} idPrefix="week-detail" />
                  <details className="disclosure">
                    <summary>
                      <span style={{ flex: 1, minWidth: 0 }}>주별 숫자로 보기</span>
                      <span className="chev" aria-hidden="true">
                        ›
                      </span>
                    </summary>
                    <WeeklyTable weeks={weeks} />
                  </details>
                </>
              )}
            </div>
          </section>

          <Link to={`/p/children/${id}/records`} className="btn block secondary" data-demo="week-records-link">
            기록 하나씩 보기·지우기
          </Link>
        </>
      )}
    </div>
  );
}
