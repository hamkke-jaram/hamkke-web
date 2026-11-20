import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { ShareSettings } from '../../api/types';
import { useLoad } from '../../components/ui';
import { ChevronIcon } from './icons';

interface Props {
  childId: number;
  /** 운영 정책상 AI 관찰 기록을 쓸 수 있는지(policies.aiObservationEnabled). */
  aiOn: boolean;
  /** 이 아이의 AI 동의. 아직 모르면 null(불러오는 중·실패)이고, 그때는 아무것도 보이지 않는다. */
  agreed: boolean | null;
}

/**
 * 영상 기록 화면에서 '가정에서 본 장면'이 선생님께 가지 않는 이유를 알려 주고 바로 고칠 곳으로 데려간다.
 * - AI 동의가 꺼져 있으면: 장면 사진을 보내지 않아 AI 관찰 기록 자체가 생기지 않는다 → 'AI 관찰 기록' 화면으로.
 * - 동의는 켰는데 '가정의 AI 관찰 기록' 공유가 꺼져 있으면: 기록은 생기지만 선생님은 못 본다 → '선생님 연결 관리'로.
 * 디자인 개편으로 AI 켜기 카드가 아이 홈에서 설정 안쪽으로 옮겨 가 찾기 어려워졌기 때문에 둔다.
 * 켜는 것은 늘 보호자가 해당 화면에서 내용을 읽고 직접 한다(여기서 대신 켜지 않는다).
 */
export default function AiShareHint({ childId, aiOn, agreed }: Props) {
  const share = useLoad(
    () => (aiOn && agreed ? api<ShareSettings>('GET', `/children/${childId}/share-settings`) : Promise.resolve(null)),
    [childId, aiOn, agreed],
  );
  if (!aiOn || agreed == null) return null;

  if (!agreed) {
    return (
      <Link to={`/p/children/${childId}/ai`} className="ai-hint" data-demo="record-ai-hint">
        <span className="ai-hint-text">
          <strong>AI 관찰 기록이 꺼져 있어요</strong>
          <span>켜면 장면 사진으로 관찰 기록을 만들고, 원하면 선생님께 '가정에서 본 장면'으로 전할 수 있어요.</span>
        </span>
        <span className="ai-hint-go">
          켜러 가기
          <ChevronIcon size={16} />
        </span>
      </Link>
    );
  }

  if (share.data && !share.data.aiObservations) {
    return (
      <Link to={`/p/children/${childId}/share`} className="ai-hint" data-demo="record-share-hint">
        <span className="ai-hint-text">
          <strong>선생님께는 아직 보이지 않아요</strong>
          <span>'가정의 AI 관찰 기록' 공유를 켜면 선생님 화면의 '가정에서 본 장면'에 나와요.</span>
        </span>
        <span className="ai-hint-go">
          공유 설정
          <ChevronIcon size={16} />
        </span>
      </Link>
    );
  }
  return null;
}
