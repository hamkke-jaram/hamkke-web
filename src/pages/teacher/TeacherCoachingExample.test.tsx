import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import TeacherCoachingExample from './TeacherCoachingExample';

vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 9, role: 'TEACHER' } }) }));
vi.mock('../../auth/demoLogin', () => ({
  isDemoWorkspaceChild: () => true,
  publishedDemoReview: () => ({ summary: '아이가 블록을 쌓아요.', includeAction: false }),
  publishDemoReview: vi.fn(),
}));

it('검토한 체험 결과를 보호자 설정의 AI 관찰 기록에서 찾도록 안내한다', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={['/t/children/2/coaching/example']}>
      <Routes><Route path="/t/children/:childId/coaching/example" element={<TeacherCoachingExample />} /></Routes>
    </MemoryRouter>,
  );
  expect(html).toContain('설정에서 AI 관찰 기록을 열고');
});
