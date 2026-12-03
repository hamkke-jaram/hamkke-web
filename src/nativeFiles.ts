/**
 * 파일로 내려받기. 웹 브라우저는 blob 링크로 내려받고, 안드로이드 앱(Capacitor)은 그 방법이 WebView에서 아무 일도 하지 않으므로
 * 앱 안 플러그인(android/…/FileSavePlugin.java)으로 저장한다.
 * - 안드로이드 10 이상: 휴대폰 '다운로드' 폴더에 저장 → 'downloads'
 * - 그보다 낮으면: 공유 창에서 저장할 곳을 고르게 함 → 'shared'
 * 웹 번들에는 Capacitor 코드를 넣지 않는다(앱 안에서만 window.Capacitor가 있다).
 */

export type SaveResult = 'browser' | 'downloads' | 'shared';
/** 어떻게 저장했는지와 실제 파일 이름(다운로드 폴더에 같은 이름이 있으면 휴대폰이 'name (1).json'처럼 바꾼다). */
export type SavedFile = { how: SaveResult; name: string };

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
  nativePromise?: (plugin: string, method: string, options: object) => Promise<unknown>;
}

function capacitor(): CapacitorGlobal | undefined {
  return typeof window !== 'undefined' ? (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor : undefined;
}

/** 앱 안 저장 플러그인을 쓸 수 있는지(안드로이드 앱에서만 true). */
export function canSaveNatively(): boolean {
  const c = capacitor();
  return c?.isNativePlatform?.() === true && c.isPluginAvailable?.('FileSave') === true && typeof c.nativePromise === 'function';
}

function saveInBrowser(text: string, fileName: string, mimeType: string) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // 내려받기가 시작된 뒤에 주소를 거둔다.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** 글(JSON 등)을 파일로 저장한다. 앱에서 저장하지 못하면 오류를 던진다(호출한 화면이 알린다). */
export async function saveTextFile(text: string, fileName: string, mimeType = 'application/json'): Promise<SavedFile> {
  const c = capacitor();
  if (c && canSaveNatively()) {
    const result = (await c.nativePromise!('FileSave', 'saveText', { name: fileName, mimeType, text })) as
      { saved?: boolean; shared?: boolean; name?: unknown } | undefined;
    const name = typeof result?.name === 'string' && result.name.trim() ? result.name : fileName;
    if (result?.saved) return { how: 'downloads', name };
    if (result?.shared) return { how: 'shared', name };
    throw new Error('파일을 저장하지 못했어요.');
  }
  saveInBrowser(text, fileName, mimeType);
  return { how: 'browser', name: fileName };
}

/** 저장 결과에 맞는 안내 문구. */
export function savedMessage(saved: SavedFile): string {
  if (saved.how === 'downloads') return `휴대폰의 '다운로드' 폴더에 저장했어요. 파일 이름: ${saved.name}`;
  if (saved.how === 'shared') return '저장할 곳을 골라 주세요.';
  return '내 데이터 파일을 내려받았어요.';
}
