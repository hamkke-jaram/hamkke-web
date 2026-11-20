import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AiConsentCard from '../../ai/AiConsentCard';
import DemoObservationExample from '../../ai/DemoObservationExample';
import ObservationList from '../../ai/ObservationList';
import ParentScenePreview from '../../ai/ParentScenePreview';
import { aiConsentState, keepsAiRecords } from '../../ai/consentState';
import { api } from '../../api/client';
import type { AiConsent, Child } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { isDemoWorkspaceChild } from '../../auth/demoLogin';
import SubHead from '../../components/SubHead';
import { Loading, loadStateView, useLoad } from '../../components/ui';
import './parent.css';

/** 한 번에 보여 줄 AI 관찰 기록 개수(최신순). 더 있으면 '더 보기'로 이어서 가져온다. */
const AI_LIST_LIMIT = 5;

/**
 * 아이별 'AI 관찰 기록'(/p/children/:id/ai). 예전에는 아이 홈 아래쪽에 있던 것을 디자인 개편(Figma 홈1)에 맞춰 옮겼다.
 * 설정 → 등록된 아이에서 들어온다. 켜기·끄기(동의·철회), 실시간 카메라 관찰, 그동안의 기록 보기·지우기,
 * 선생님에게 전달되는 모습 미리보기가 모두 여기 있다.
 * AI 서버가 꺼져 있어도 이미 동의한 아이의 기록은 보고 지우고 끌 수 있어야 하므로 동의 상태는 늘 확인한다.
 */
export default function ParentAi() {
  const id = Number(useParams().childId);
  const { policies, user } = useAuth();
  const aiOn = policies?.aiObservationEnabled === true;
  const child = useLoad(() => api<Child>('GET', `/children/${id}`), [id]);
  const aiConsent = useLoad(() => api<AiConsent>('GET', `/children/${id}/ai-consent`), [id]);
  const [changed, setChanged] = useState<'on' | 'off' | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (changed) noticeRef.current?.focus();
  }, [changed]);

  if ((child.loading && !child.data) || (aiConsent.loading && !aiConsent.data)) return <Loading />;
  const nickname = child.data?.nickname ?? '아이';
  const state = aiConsentState(aiConsent.data);
  const agreed = aiOn && state === 'on';
  const keeps = keepsAiRecords(state);

  return (
    <div className="parent-ai">
      <SubHead title="AI 관찰 기록" fallback="/p/children" />
      {loadStateView(child, '아이 정보를')}
      {loadStateView(aiConsent, 'AI 관찰 기록 설정을')}
      {changed && (
        <p ref={noticeRef} className="notice" role="status" tabIndex={-1} style={{ marginBottom: 14 }}>
          {changed === 'on'
            ? `AI 관찰 기록을 켰어요. 이제 ${nickname}의 영상을 기록하거나 실시간 카메라로 관찰 기록을 남길 수 있어요.`
            : `AI 관찰 기록을 껐어요. 그동안 쌓인 ${nickname}의 AI 관찰 기록도 모두 지웠어요. 이제 장면 사진을 한 장도 보내지 않아요.`}
        </p>
      )}
      {aiConsent.data && (
        <AiConsentCard
          childId={id}
          nickname={nickname}
          consent={aiConsent.data}
          paused={policies != null && !aiOn}
          onChange={(next) => {
            aiConsent.setData(next);
            setChanged(next.agreed ? 'on' : 'off');
          }}
        />
      )}
      {agreed && (
        <Link to={`/p/children/${id}/observe`} className="btn block secondary" style={{ marginBottom: 16 }} data-demo="ai-observe-link">
          실시간 카메라로 관찰 기록하기
        </Link>
      )}
      {isDemoWorkspaceChild(user, id) && <DemoObservationExample />}
      {keeps && (
        <ObservationList
          childId={id}
          limit={AI_LIST_LIMIT}
          canDelete={() => true}
          emptyText={agreed ? '아직 AI 관찰 기록이 없어요. 영상을 기록하거나 실시간 카메라로 남겨 보세요.' : '아직 AI 관찰 기록이 없어요.'}
        />
      )}
      {keeps && <ParentScenePreview childId={id} />}
    </div>
  );
}
