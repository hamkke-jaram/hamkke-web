import type { HomeScene } from '../api/types';

/** 'YYYY-MM-DD'(이 기기 날짜 기준) */
function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * 체험 계정에만 보이는 '가정에서 본 장면' 예시 두 건. 서버에 저장하지 않는다.
 * 실제 장면은 AI 서버가 서명한 영수증이 있어야만 저장되므로, 체험 계정은 영상을 올리기 전까지 이 화면이 비어 있었다.
 * 내용은 '가정 영상 검토 예시'(블록 쌓기, 장난감 던지기와 큰 소리)와 같은 장면이다. id는 실제 기록과 겹치지 않게 음수.
 */
export function demoHomeScenes(): HomeScene[] {
  return [
    {
      id: -1,
      observedOn: daysAgo(1),
      childStates: ['FOCUSED', 'PLAYING_TOGETHER'],
      adultResponses: ['WAITING', 'JOINING_PLAY'],
      childLine: '아이가 블록을 하나씩 골라 높이 쌓아요.',
      parentLine: '어른이 다음 블록을 고를 때까지 기다려 줘요.',
      reviewStatus: null,
      hiddenFromTeacher: false,
    },
    {
      id: -2,
      observedOn: daysAgo(3),
      childStates: ['THROWING_OR_HITTING', 'UPSET_CRYING'],
      adultResponses: ['COMFORTING', 'SETTING_LIMIT'],
      childLine: '아이가 장난감을 던지고 큰 소리를 내요.',
      parentLine: '어른이 곁에 앉아 차분히 달래 줘요.',
      reviewStatus: null,
      hiddenFromTeacher: false,
    },
  ];
}
