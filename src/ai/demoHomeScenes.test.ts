import { describe, expect, it } from 'vitest';
import { ADULT_RESPONSE_LABEL, CHILD_STATE_LABEL } from './labels';
import { demoHomeScenes } from './demoHomeScenes';

// 예시도 실제 선생님용 두 줄과 같은 규칙을 지킨다(hamkke-ai acceptLine, hamkke-api ObservationContentParser.line).
describe('체험 계정 예시 장면', () => {
  const scenes = demoHomeScenes();

  it('실제 기록과 id가 겹치지 않고, 보내지 않기·검토 대기가 아니다', () => {
    for (const s of scenes) {
      expect(s.id).toBeLessThan(0);
      expect(s.hiddenFromTeacher).toBe(false);
      expect(s.reviewStatus).toBeNull();
    }
  });

  it('두 줄은 주인공으로 시작하는 한 문장, 40자 이하, 숫자 없음', () => {
    for (const s of scenes) {
      for (const [line, subject] of [[s.childLine, '아이'], [s.parentLine, '어른']] as const) {
        expect(line).toMatch(new RegExp(`^${subject}(가|이|는|은|도) `));
        expect(line!.length).toBeLessThanOrEqual(40);
        expect(line).not.toMatch(/\d/);
        expect(line!.slice(0, -1)).not.toMatch(/[.!?…]/);
      }
    }
  });

  it('태그는 화면에 이름이 있는 것만 쓴다', () => {
    for (const s of scenes) {
      for (const t of s.childStates) expect(CHILD_STATE_LABEL[t as keyof typeof CHILD_STATE_LABEL]).toBeTruthy();
      for (const t of s.adultResponses) expect(ADULT_RESPONSE_LABEL[t as keyof typeof ADULT_RESPONSE_LABEL]).toBeTruthy();
    }
  });
});
