import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoRequest, SEED_OFFLINE, SeedError } from './seed';

describe('체험 데이터 요청(demoRequest)의 오류 문구', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('연결이 끊기면 브라우저 원문(Failed to fetch) 대신 다시 누르라는 안내를 준다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(demoRequest(null, 'GET', '/me')).rejects.toMatchObject({ status: 0, message: SEED_OFFLINE });
  });

  it('응답 본문을 받다가 끊겨도 같은 안내를 준다', async () => {
    const broken = { ok: true, status: 200, text: async () => Promise.reject(new TypeError('network error')) };
    vi.stubGlobal('fetch', vi.fn(async () => broken));
    await expect(demoRequest(null, 'GET', '/me')).rejects.toMatchObject({ status: 0, message: SEED_OFFLINE });
  });

  it('서버 메시지 없는 5xx(서버가 꺼져 개발 서버 프록시가 돌려준 것)는 연결 안내로 바꾼다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500, headers: { 'Content-Type': 'text/plain' } })));
    const error = await demoRequest(null, 'GET', '/me').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SeedError);
    expect((error as SeedError).message).toBe(`${SEED_OFFLINE} (500)`);
  });

  it('서버가 보낸 메시지는 그대로 보여 준다', async () => {
    const body = JSON.stringify({ message: '이미 쓰고 있는 이메일이에요.' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 409, headers: { 'Content-Type': 'application/json' } })));
    await expect(demoRequest(null, 'POST', '/auth/signup', {})).rejects.toMatchObject({ status: 409, message: '이미 쓰고 있는 이메일이에요. (409)' });
  });
});
