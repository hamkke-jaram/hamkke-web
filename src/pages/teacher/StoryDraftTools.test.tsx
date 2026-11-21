import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { StoryDraftTools } from './StoryDraftTools';

it.each(['', ' \n\t'])('빈 본문에서 첫 문장 추천을 요청할 수 있다', (memo) => {
  const html = renderToStaticMarkup(
    <StoryDraftTools childId={7} memo={memo} title="" sending={false} onApply={vi.fn()} />,
  );

  expect(html).toMatch(/<button type="button" [^>]*>AI로 첫 문장 추천받기<\/button>/);
  expect(html).not.toContain('disabled');
  expect(html).toContain('아이의 기록을 사용하지 않고');
});
