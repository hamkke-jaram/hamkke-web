import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { setSession } from '../api/client';
import { currentServerOrigins, normalizeOrigin, parseServerInput, saveServerOverride, serverSwitchEnabled } from '../api/origin';
import { forgetDemoLogin } from '../auth/demoLogin';
import { forgetGuest } from '../auth/guest';
import SubHead from '../components/SubHead';
import { Field } from '../components/feedback';

/**
 * 안드로이드 앱 전용 '서버 주소'(/app/server). iOS 앱의 '서버 주소 바꾸기'와 같은 뜻이다.
 * USB 없이 실제 휴대폰에서 쓸 때, 같은 와이파이의 PC 개발 서버(npm run dev:lan의 http://PC주소:5173)나
 * 배포한 서비스 주소(https://…)를 넣는다. 그 주소의 /api·/ai로 요청을 보낸다(src/api/origin.ts).
 * 연결 확인은 /api/v1/policies(필수)와 /ai/v1/health(AI 기능)만 묻고, 로그인 정보는 보내지 않는다.
 */

/** 어느 주소를 확인한 결과인지 함께 둔다(확인하는 사이 칸을 고치면 그 결과로 저장하지 않게). */
type Check = { origin: string; api: boolean; ai: boolean } | null;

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
  const run = useRef(0);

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
    if (checking) return;
    const origin = parseServerInput(text);
    setResult(null);
    if (!origin) {
      setError('주소를 확인해 주세요. 예: 192.168.0.10:5173 또는 https://서비스주소');
      return;
    }
    setError(null);
    setChecking(true);
    const mine = ++run.current;
    try {
      const reached = await checkServer(origin);
      // 확인하는 사이 칸을 고쳤으면(새 확인이 시작됐거나 칸이 바뀜) 이 결과는 버린다.
      if (mine === run.current) setResult({ origin, ...reached });
    } finally {
      if (mine === run.current) setChecking(false);
    }
  }

  /** 저장하면 실제로 쓰게 될 서비스 서버 주소(되돌리기면 빌드 때 정한 기본값). */
  const targetOf = (origin: string | null) => origin ?? normalizeOrigin(import.meta.env.VITE_API_ORIGIN);

  function apply(origin: string | null) {
    const switching = targetOf(origin) !== now.api;
    saveServerOverride(origin);
    // 다른 서버로 바꾸면: 로그인 정보와 이 기기의 체험·게스트 계정은 이전 서버의 것이라 새 서버로 토큰·비밀번호가 가지 않게 지운다.
    // 같은 서버면 그대로 둔다(지우면 그 서버의 체험 계정을 이 기기에서 다시 쓰거나 지울 수 없게 된다).
    if (switching) {
      setSession(null);
      forgetDemoLogin();
      forgetGuest();
    }
    // fetch는 앱을 시작할 때 한 번 감싸므로 다시 연다. 처음 화면부터 시작한다.
    window.location.replace('/');
  }

  const origin = parseServerInput(text);
  const confirmed = !!origin && result?.origin === origin && result.api;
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
            type="text"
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
              // 확인 중이었으면 그 결과를 버리고 다시 확인할 수 있게 한다.
              run.current += 1;
              setChecking(false);
            }}
          />
          <button type="submit" className="btn block secondary" aria-disabled={checking || undefined}>
            {checking ? '확인하는 중…' : '연결 확인'}
          </button>
        </form>
        {/* 읽기 프로그램이 결과를 읽도록 안내 영역은 늘 두고 내용만 바꾼다. */}
        <div role="status" className="stack">
          {result && <>
            <p style={{ margin: 0 }}>{result.api ? '✓ 서비스 서버에 닿았어요.' : '✗ 서비스 서버에 닿지 못했어요. 주소와 와이파이, PC의 서버가 켜져 있는지 확인해 주세요.'}</p>
            <p style={{ margin: 0 }} className="muted">{result.ai ? '✓ AI 서버에도 닿았어요.' : 'AI 서버에는 닿지 못했어요. 영상 기록은 되지만 AI 관찰 기록은 쓸 수 없어요.'}</p>
          </>}
        </div>
        {confirmed && targetOf(origin) !== now.api && (
          <p className="muted" style={{ margin: 0 }}>다른 서버로 바꾸면 로그아웃되고, 이 휴대폰에 저장된 체험 계정 정보도 지워져요.</p>
        )}
        <button type="button" className="btn block" disabled={!confirmed} onClick={() => apply(origin)}>
          이 주소로 저장하고 다시 열기
        </button>
        {now.overridden && targetOf(null) !== now.api && (
          <p className="muted" style={{ margin: 0 }}>기본값으로 되돌리면 로그아웃되고, 이 휴대폰에 저장된 체험 계정 정보도 지워져요.</p>
        )}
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
