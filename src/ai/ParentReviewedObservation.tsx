import { Link, useLocation, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import type { AiObservation } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import SubHead from '../components/SubHead';
import { Loading } from '../components/ui';
import { useSharedDetail } from '../pages/teacher/useSharedDetail';
import { ReviewedResult, ReviewProgress } from './ReviewResult';
import './ai.css';

export default function ParentReviewedObservation() {
  const { childId, observationId } = useParams();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const child = Number(childId);
  const observation = Number(observationId);
  const valid = /^[1-9]\d*$/.test(childId ?? '') && /^[1-9]\d*$/.test(observationId ?? '')
    && Number.isSafeInteger(child) && Number.isSafeInteger(observation);
  const canRead = valid && user?.role === 'PARENT';
  const detail = useSharedDetail<AiObservation>(
    canRead ? `/children/${child}/ai-observations/${observation}` : null, user?.id,
  );
  const result = detail.data;
  const guidance = result?.source === 'HOME' && result.reviewStatus === 'PUBLISHED' && result.id === observation
    ? result.publishedGuidance : null;
  const inaccessible = detail.error instanceof ApiError && [401, 403, 404].includes(detail.error.status);

  return <div className="observation-review">
    <SubHead title="선생님 검토 결과" fallback={guidance ? `/p/children/${child}/ai` : '/'} />
    {detail.loading ? <Loading /> : guidance ? <>
      <ReviewProgress published />
      <ReviewedResult guidance={guidance} heading="h2" />
      <Link className="btn secondary block" to={`/p/children/${child}/talk`}>선생님과 이야기하기</Link>
    </> : detail.error && !inaccessible ? <div>
      <p role="alert">검토 결과를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.</p>
      <button className="btn secondary" type="button" onClick={detail.reload}>다시 불러오기</button>
    </div> : <div>
      <p role="alert">이 링크의 검토 결과를 열 수 없어요. 아이의 보호자 계정인지 확인해 주세요.</p>
      {/* replace: 로그인 뒤 결과가 열리면 뒤로 가기가 같은 결과 화면(열 수 없었던 기록)을 한 번 더 보여 주지 않게 */}
      {valid && <Link className="btn secondary" to="/login" replace state={{ from: pathname }}>다른 보호자 계정으로 로그인</Link>}
    </div>}
  </div>;
}
