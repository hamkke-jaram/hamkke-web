import { describe, expect, it } from 'vitest';
import { parentReviewPath, reviewShareUrl } from './reviewLinks';

const path = parentReviewPath(23, 74);

describe('published review link', () => {
  it('contains only the review path and identifiers on the web origin', () => {
    expect(reviewShareUrl(path, 'https://sinabro.example', {}))
      .toBe('https://sinabro.example/p/children/23/ai-observations/74');
  });

  it('uses the configured public origin from a native bundle', () => {
    expect(reviewShareUrl(path, 'https://localhost', {
      VITE_PUBLIC_URL: 'https://sinabro.example/',
      VITE_API_ORIGIN: 'https://api.example',
    })).toBe('https://sinabro.example' + path);
    expect(reviewShareUrl(path, 'https://localhost', { VITE_API_ORIGIN: 'https://sinabro.example' }))
      .toBe('https://sinabro.example' + path);
    for (const origin of ['capacitor://localhost', 'null']) {
      expect(reviewShareUrl(path, origin, { VITE_PUBLIC_URL: 'https://sinabro.example' })).toBe('https://sinabro.example' + path);
      expect(reviewShareUrl(path, origin, {})).toBeNull();
    }
    expect(reviewShareUrl(path, 'https://device-host', {}, true)).toBeNull();
    expect(reviewShareUrl(path, 'https://device-host', { VITE_PUBLIC_URL: 'https://sinabro.example' }, true))
      .toBe('https://sinabro.example' + path);
  });

  it('does not copy native-local, insecure or credentialed addresses', () => {
    for (const origin of ['http://localhost:8080', 'https://127.0.0.1', 'https://[::1]', 'https://user:pass@sinabro.example']) {
      expect(reviewShareUrl(path, 'https://localhost', { VITE_API_ORIGIN: origin })).toBeNull();
    }
  });
});
