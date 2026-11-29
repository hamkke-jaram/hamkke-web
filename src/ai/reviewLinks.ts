import { generatePath } from 'react-router-dom';

export const PARENT_REVIEW_ROUTE = '/p/children/:childId/ai-observations/:observationId';

export function parentReviewPath(childId: number, observationId: number) {
  return generatePath(PARENT_REVIEW_ROUTE, { childId: String(childId), observationId: String(observationId) });
}

function webOrigin(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

/** Android bundles run on device-local HTTPS. The shared link needs an externally reachable web origin. */
export function reviewShareUrl(path: string, origin: string, env: Record<string, unknown> = import.meta.env, isNative = false) {
  const current = webOrigin(origin);
  const configured = webOrigin(env.VITE_PUBLIC_URL);
  if (!isNative && current && origin !== 'https://localhost') {
    const publicOrigin = configured?.protocol === 'https:' ? configured.origin : current.origin;
    return new URL(path, publicOrigin).href;
  }
  const remote = configured ?? webOrigin(env.VITE_API_ORIGIN);
  return remote?.protocol === 'https:' && !/^(localhost\.?$|127\.|\[::1\]$)/i.test(remote.hostname)
    ? new URL(path, remote.origin).href : null;
}
