import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Splash from './Splash';

type Phase = 'show' | 'leave' | 'gone';
type Effect = () => (() => void) | undefined;

const hooks = vi.hoisted(() => ({
  useState: vi.fn<(initial: () => Phase) => [Phase, (phase: Phase) => void]>(),
  useEffect: vi.fn<(effect: Effect, dependencies: [Phase]) => void>(),
}));
vi.mock('react', async (importOriginal) => ({ ...await importOriginal<typeof import('react')>(), ...hooks }));

// Advance the component through its renders and effect cleanups without a DOM.
function mountSplash() {
  let phase: Phase | undefined;
  let effectPhase: Phase | undefined;
  let cleanup: (() => void) | undefined;
  let element: ReturnType<typeof Splash>;

  hooks.useState.mockImplementation((initial) => {
    phase ??= initial();
    return [phase, (next) => {
      phase = next;
      element = Splash();
    }];
  });
  hooks.useEffect.mockImplementation((effect, [next]) => {
    if (effectPhase === next) return;
    cleanup?.();
    effectPhase = next;
    cleanup = effect();
  });
  element = Splash();
  return { current: () => element, unmount: () => cleanup?.() };
}

describe('splash timing', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    const flags = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => flags.get(key) ?? null, setItem: (key: string, value: string) => flags.set(key, value) });
    vi.stubGlobal('window', { setTimeout, clearTimeout });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('removes the splash after the fade and remembers the session', () => {
    const splash = mountSplash();
    expect(splash.current()?.props.className).toBe('splash');
    vi.advanceTimersByTime(1100);
    expect(splash.current()?.props.className).toBe('splash leave');
    vi.advanceTimersByTime(349);
    expect(splash.current()?.props.className).toBe('splash leave');
    vi.advanceTimersByTime(1);
    expect(splash.current()).toBeNull();
    splash.unmount();
    expect(mountSplash().current()).toBeNull();
  });

  it('cancels pending transitions when dismissed', () => {
    const splash = mountSplash();
    splash.current()?.props.onClick();
    expect(splash.current()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    vi.runAllTimers();
    expect(splash.current()).toBeNull();
  });
});
