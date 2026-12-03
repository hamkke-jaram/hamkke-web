import { afterEach, describe, expect, it, vi } from 'vitest';
import { canSaveNatively, saveTextFile, savedMessage } from './nativeFiles';

function stubApp(nativePromise: (plugin: string, method: string, options: object) => Promise<unknown>, available = true) {
  vi.stubGlobal('window', {
    Capacitor: { isNativePlatform: () => true, isPluginAvailable: (n: string) => available && n === 'FileSave', nativePromise },
    setTimeout,
  });
}

describe('파일로 내려받기(브라우저·안드로이드 앱)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('안드로이드 앱에서는 앱 안 플러그인으로 다운로드 폴더에 저장한다', async () => {
    const call = vi.fn(async () => ({ saved: true, shared: false }));
    stubApp(call);
    expect(canSaveNatively()).toBe(true);
    await expect(saveTextFile('{"a":1}', 'hamkke-jaram-export.json')).resolves.toEqual({ how: 'downloads', name: 'hamkke-jaram-export.json' });
    expect(call).toHaveBeenCalledWith('FileSave', 'saveText', { name: 'hamkke-jaram-export.json', mimeType: 'application/json', text: '{"a":1}' });
  });

  it('오래된 안드로이드에서는 공유 창으로 저장할 곳을 고르게 한다', async () => {
    stubApp(async () => ({ saved: false, shared: true }));
    await expect(saveTextFile('x', 'a.json')).resolves.toEqual({ how: 'shared', name: 'a.json' });
  });

  it('같은 이름 파일이 있어 휴대폰이 이름을 바꾸면 바뀐 이름으로 알린다', async () => {
    stubApp(async () => ({ saved: true, shared: false, name: 'hamkke-jaram-export (1).json' }));
    const saved = await saveTextFile('{}', 'hamkke-jaram-export.json');
    expect(saved).toEqual({ how: 'downloads', name: 'hamkke-jaram-export (1).json' });
    expect(savedMessage(saved)).toContain('hamkke-jaram-export (1).json');
  });

  it('앱에서 저장하지 못하면 오류를 던져 화면이 알리게 한다(내려받았다고 하지 않는다)', async () => {
    stubApp(async () => Promise.reject(new Error('파일을 저장하지 못했어요.')));
    await expect(saveTextFile('x', 'a.json')).rejects.toThrow('파일을 저장하지 못했어요.');
    stubApp(async () => ({}));
    await expect(saveTextFile('x', 'a.json')).rejects.toThrow();
  });

  it('브라우저(또는 플러그인이 없는 앱)에서는 링크로 내려받는다', async () => {
    const clicked: string[] = [];
    const anchor = { href: '', download: '', rel: '', click: () => clicked.push(anchor.download), remove: vi.fn() };
    vi.stubGlobal('window', { setTimeout: vi.fn() });
    vi.stubGlobal('document', { createElement: () => anchor, body: { appendChild: vi.fn() } });
    const createObjectURL = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(Object.create(URL), { createObjectURL, revokeObjectURL: vi.fn() }));
    await expect(saveTextFile('{}', 'hamkke-jaram-export.json')).resolves.toEqual({ how: 'browser', name: 'hamkke-jaram-export.json' });
    expect(clicked).toEqual(['hamkke-jaram-export.json']);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
  });

  it('플러그인이 없는 앱(예전 APK)은 브라우저 방식으로 둔다', () => {
    stubApp(async () => ({ saved: true }), false);
    expect(canSaveNatively()).toBe(false);
  });

  it('저장 결과에 맞게 안내한다', () => {
    expect(savedMessage({ how: 'downloads', name: 'f.json' })).toContain("'다운로드' 폴더");
    expect(savedMessage({ how: 'downloads', name: 'f.json' })).toContain('f.json');
    expect(savedMessage({ how: 'shared', name: 'f.json' })).toContain('저장할 곳');
    expect(savedMessage({ how: 'browser', name: 'f.json' })).toContain('내려받았어요');
  });
});
