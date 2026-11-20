import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import AiShareHint from './AiShareHint';

// 공유 설정은 동의가 켜져 있을 때만 부른다. 여기서는 부르지 않는지(혹은 기다리는 중인지)만 본다.
const api = vi.fn(() => new Promise(() => {}));
vi.mock('../../api/client', () => ({ api: (...a: unknown[]) => api(...(a as [])) }));

const html = (props: Parameters<typeof AiShareHint>[0]) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <AiShareHint {...props} />
    </MemoryRouter>,
  );

it('AI 동의가 꺼져 있으면 AI 관찰 기록 화면으로 가는 안내를 보인다', () => {
  const out = html({ childId: 7, aiOn: true, agreed: false });
  expect(out).toContain('AI 관찰 기록이 꺼져 있어요');
  expect(out).toContain('href="/p/children/7/ai"');
  expect(api).not.toHaveBeenCalled();
});

it('동의 상태를 모르거나 운영 정책상 AI가 꺼져 있으면 아무것도 보이지 않는다', () => {
  expect(html({ childId: 7, aiOn: true, agreed: null })).toBe('');
  expect(html({ childId: 7, aiOn: false, agreed: false })).toBe('');
});

it('동의가 켜져 있으면 공유 설정을 확인하기 전에는 안내를 띄우지 않는다', () => {
  expect(html({ childId: 7, aiOn: true, agreed: true })).toBe('');
});
