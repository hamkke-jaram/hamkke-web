import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { currentServerOrigins, parseServerInput, saveServerOverride, serverSwitchEnabled } from '../api/origin';
import SubHead from '../components/SubHead';
import { Field } from '../components/feedback';

/**
 * 안드로이드 앱 전용 '서버 주소'(/app/server). iOS 앱의 '서버 주소 바꾸기'와 같은 뜻이다.
 * USB 없이 실제 휴대폰에서 쓸 때, 같은 와이파이의 PC 개발 서버(npm run dev:lan의 http://PC주소:5173)나
 * 배포한 서비스 주소(https://…)를 넣는다. 그 주소의 /api·/ai로 요청을 보낸다(src/api/origin.ts).
 * 연결 확인은 /api/v1/policies(필수)와 /ai/v1/health(AI 기능)만 묻고, 로그인 정보는 보내지 않는다.
 */

type Check = { api: boolean; ai: boolean } | null;

const TIMEOUT_MS = 8000;

async function reachable(url: string, ok: (res: Response) => Promise<boolean>): Promise<boolean> {
  try {
    const res = await Promise.race([
      fetch(url, { method: 'GET', cache: 'no-store', headers: { Accept: 'application/json' } }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ]);
    return await ok(res);
  } catch {
    return false;
  }
}

export async function checkServer(origin: string): Promise<{ api: boolean; ai: boolean }> {
  const [api, ai] = await Promise.all([
    reachable(`${origin}/api/v1/policies`, async (res) => res.ok && typeof (await res.json())?.termsVersion === 'string'),
    reachable(`${origin}/ai/v1/health`, async (res) => res.ok),
  ]);
  return { api, ai };
}

export default function ServerSettings() {
  const now = currentServerOrigins();
  const [text, setText] = useState(now.overridden ? now.api : '');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Check>(null);

  if (!serverSwitchEnabled()) {
    return (
      <div>
        <SubHead title="서버 주소" />
        <p className="muted">안드로이드 앱(개발·시연 빌드)에서만 쓰는 설정이에요.</p>
        <Link to="/" className="btn block secondary">처음 화면으로</Link>
      </div>
    );
  }

  async function check(event?: FormEvent) {
    event?.preventDefault();
    const origin = parseServerInput(text);
    setResult(null);
    if (!origin) {
      setError('주소를 확인해 주세요. 예: 192.168.0.10:5173 또는 https://서비스주소');
      return;
    }
    setError(null);
    setChecking(true);
    try {
      setResult(await checkServer(origin));
    } finally {
      setChecking(false);
    }
  }

  function apply(origin: string | null) {
    saveServerOverride(origin);
    // fetch는 앱을 시작할 때 한 번 감싸므로 다시 연다. 로그인 정보는 서버마다 달라서 처음 화면부터 시작한다.
    window.location.replace('/');
  }

  const origin = parseServerInput(text);
  return (
    <div>
      <SubHead title="서버 주소" />
      <p className="lead">USB로 연결하지 않은 휴대폰에서 쓸 때 서버 주소를 넣어 주세요. 이 휴대폰에만 저장돼요.</p>
      <section className="card stack">
        <p className="muted" style={{ margin: 0 }}>
          지금: {now.overridden ? now.api : `기본값(USB·에뮬레이터용 이 기기 주소 ${now.api || '없음'})`}
        </p>
        <form onSubmit={check} noValidate className="stack">
          <Field
            id="server-origin"
            label="서버 주소"
            placeholder="192.168.0.10:5173"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={text}
            error={error}
            hint="같은 와이파이의 PC에서 npm run dev:lan을 켜면 나오는 주소(:5173), 또는 배포한 https 주소예요."
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
              setResult(null);
            }}
          />
          <button type="submit" className="btn block secondary" aria-disabled={checking || undefined}>
            {checking ? '확인하는 중…' : '연결 확인'}
          </button>
        </form>
        {result && (
          <div role="status" className="stack">
            <p style={{ margin: 0 }}>{result.api ? '✓ 서비스 서버에 닿았어요.' : '✗ 서비스 서버에 닿지 못했어요. 주소와 와이파이, PC의 서버가 켜져 있는지 확인해 주세요.'}</p>
            <p style={{ margin: 0 }} className="muted">{result.ai ? '✓ AI 서버에도 닿았어요.' : 'AI 서버에는 닿지 못했어요. 영상 기록은 되지만 AI 관찰 기록은 쓸 수 없어요.'}</p>
          </div>
        )}
        <button type="button" className="btn block" disabled={!origin || !result?.api} onClick={() => apply(origin)}>
          이 주소로 저장하고 다시 열기
        </button>
        {now.overridden && (
          <button type="button" className="btn block ghost" onClick={() => apply(null)}>
            기본값으로 되돌리기
          </button>
        )}
      </section>
      <p className="muted">학교·회사 와이파이는 기기끼리 연결을 막기도 해요. 그럴 때는 휴대폰 핫스팟에 PC와 휴대폰을 함께 연결해 주세요.</p>
    </div>
  );
}
