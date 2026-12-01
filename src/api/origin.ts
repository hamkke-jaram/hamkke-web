/**
 * 서버 주소. 웹은 같은 출처의 `/api`·`/ai`(vite·nginx 프록시)로 부르고, 이 파일은 아무 일도 하지 않는다.
 * 안드로이드 앱(Capacitor)은 화면이 `https://localhost`(기기 안의 파일)에서 열려 프록시가 없으므로,
 * 빌드 때 `VITE_API_ORIGIN`·`VITE_AI_ORIGIN`으로 서버 주소를 정해 주면 `/api/…`·`/ai/…` 요청을 그 주소로 보낸다.
 *
 * 요청을 만드는 코드(api/client.ts, ai/aiClient.ts, demo/…)는 고치지 않는다 — 앱을 시작할 때 fetch를 한 번 감싼다.
 * 앱에서는 Capacitor가 이미 fetch를 네이티브 요청으로 바꿔 두므로(CapacitorHttp), 교차 출처·혼합 콘텐츠 규칙에 걸리지 않는다.
 */

/** 'http://localhost:8080/' → 'http://localhost:8080'. 주소 모양이 아니면 빈 문자열(= 바꾸지 않음). */
export function normalizeOrigin(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/\s]+$/i.test(trimmed) ? trimmed : '';
}

/** `/api/…`는 API 서버로, `/ai/…`는 AI 서버로. 그 밖의 주소(화면 파일, 이미 완전한 주소)는 그대로 둔다. */
export function rewriteUrl(url: string, apiOrigin: string, aiOrigin: string): string {
  if (apiOrigin && url.startsWith('/api/')) return apiOrigin + url;
  if (aiOrigin && url.startsWith('/ai/')) return aiOrigin + url;
  return url;
}

function abortError() {
  return typeof DOMException === 'function' ? new DOMException('The operation was aborted.', 'AbortError') : Object.assign(new Error('aborted'), { name: 'AbortError' });
}

/**
 * 주소를 바꿔 보내는 fetch를 만든다.
 * 네이티브로 가는 요청은 AbortSignal을 모르므로, 멈춤 신호가 오면 여기서 기다리기를 끝낸다(브라우저의 fetch와 같은 AbortError).
 */
export function withServerOrigins(base: typeof fetch, apiOrigin: string, aiOrigin: string): typeof fetch {
  return (input, init) => {
    if (typeof input !== 'string') return base(input, init);
    const url = rewriteUrl(input, apiOrigin, aiOrigin);
    if (url === input) return base(input, init);
    const signal = init?.signal;
    if (!signal) return base(url, init);
    if (signal.aborted) return Promise.reject(abortError());
    return new Promise<Response>((resolve, reject) => {
      const onAbort = () => reject(abortError());
      signal.addEventListener('abort', onAbort, { once: true });
      base(url, init)
        .then(resolve, reject)
        .finally(() => signal.removeEventListener('abort', onAbort));
    });
  };
}

/**
 * 안드로이드 앱 안 '서버 주소'(iOS 앱의 '서버 주소 바꾸기'와 같은 뜻). 이 기기에만 저장한다.
 * 웹앱 주소 하나를 넣으면 `/api`·`/ai`를 모두 그 주소로 보낸다:
 *   - 같은 와이파이의 PC 개발 서버(`npm run dev:lan`이 알려 주는 http://PC주소:5173) — vite가 API·AI 서버로 넘긴다
 *   - 배포한 서비스 주소(https://…) — nginx가 넘긴다
 * 비어 있으면 빌드 때 정한 VITE_API_ORIGIN·VITE_AI_ORIGIN(USB·에뮬레이터용 localhost)을 쓴다.
 * 앱 빌드에 VITE_SERVER_SWITCH=true 가 있을 때만 쓴다(정식 배포 빌드는 끄고 배포 주소를 넣어 빌드한다).
 */
export const SERVER_OVERRIDE_KEY = 'hj.serverOrigin';

type CapacitorLike = { isNativePlatform?: () => boolean };

/** 안드로이드 앱(Capacitor) 안에서 열렸는지. */
export function inNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (window as Window & { Capacitor?: CapacitorLike }).Capacitor?.isNativePlatform?.() === true;
}

/** 앱 안에서 서버 주소를 바꿀 수 있는지. */
export function serverSwitchEnabled(env: Record<string, unknown> = import.meta.env): boolean {
  return inNativeApp() && env.VITE_SERVER_SWITCH === 'true';
}

/** 사람이 입력한 주소 → 출처. 'http://'가 없으면 붙이고, 경로·물음표 뒤는 뗀다. 주소 모양이 아니면 ''. */
export function parseServerInput(text: string): string {
  let t = text.trim();
  if (!t) return '';
  // ftp:// 같은 다른 방식은 거절한다(http://를 붙이면 'http://ftp'처럼 엉뚱한 주소가 된다). localhost:5173처럼 방식 없이 쓴 것은 받는다.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t) && !/^https?:\/\//i.test(t)) return '';
  if (!/^https?:\/\//i.test(t)) t = `http://${t}`;
  try {
    const u = new URL(t);
    if (!u.hostname || u.username || u.password) return '';
    return normalizeOrigin(`${u.protocol}//${u.host}`);
  } catch {
    return '';
  }
}

export function readServerOverride(): string {
  try {
    return normalizeOrigin(localStorage.getItem(SERVER_OVERRIDE_KEY));
  } catch {
    return '';
  }
}

/** 저장한다(null이면 지워 기본값으로). 다시 열어야 적용된다(fetch는 시작할 때 한 번 감싼다). */
export function saveServerOverride(origin: string | null): void {
  try {
    if (origin) localStorage.setItem(SERVER_OVERRIDE_KEY, origin);
    else localStorage.removeItem(SERVER_OVERRIDE_KEY);
  } catch {
    /* 저장소를 쓸 수 없으면 기본값을 쓴다 */
  }
}

/** 지금 쓰는 서버 주소. 앱에서 바꾼 주소가 있으면 그 주소로 /api·/ai를 모두 보낸다. */
export function currentServerOrigins(env: Record<string, unknown> = import.meta.env): { api: string; ai: string; overridden: boolean } {
  const override = serverSwitchEnabled(env) ? readServerOverride() : '';
  if (override) return { api: override, ai: override, overridden: true };
  return { api: normalizeOrigin(env.VITE_API_ORIGIN), ai: normalizeOrigin(env.VITE_AI_ORIGIN), overridden: false };
}

/** 앱을 시작할 때 한 번 부른다. 주소가 하나도 정해지지 않았으면(웹) fetch를 건드리지 않는다. */
export function installServerOrigins(env: Record<string, unknown> = import.meta.env): void {
  const { api: apiOrigin, ai: aiOrigin } = currentServerOrigins(env);
  if (!apiOrigin && !aiOrigin) return;
  const base = window.fetch.bind(window);
  window.fetch = withServerOrigins(base, apiOrigin, aiOrigin);
}
