#!/usr/bin/env node
/**
 * 안드로이드 앱(Capacitor) 빌드·설치 도우미.
 *   node scripts/android.mjs apk                 디버그 APK 만들기(gradle assembleDebug)
 *   node scripts/android.mjs install [기기]       APK 설치 + 서버 포트 잇기(adb reverse) + 앱 열기
 *
 * 필요한 것: JDK 21(JAVA_HOME), Android SDK(ANDROID_HOME 또는 ANDROID_SDK_ROOT. 윈도우는 기본 설치 위치를 스스로 찾는다).
 * 기기는 `adb devices`에 보이는 이름(예: emulator-5556). 연결된 기기가 하나뿐이면 생략해도 된다.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = join(root, 'android');
const APK = join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const APP_ID = 'kr.hamkkejaram.app';
/** 앱이 부르는 이 컴퓨터의 서버 포트(.env.android). 폰의 localhost 를 이 컴퓨터로 잇는다. */
const PORTS = [8080, 8090];
const win = process.platform === 'win32';

function sdkDir() {
  const fromEnv = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const guess = win && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : join(process.env.HOME ?? '', 'Android', 'Sdk');
  return existsSync(guess) ? guess : null;
}

function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...options });
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

/**
 * 앱에 담기 전에 dist/media 에서 화면 코드가 부르지 않는 파일을 뺀다(웹 배포·public 원본은 그대로).
 * public/media 의 안내 영상은 웹 시연용 예전 판까지 모두 dist로 복사되어 APK가 90MB를 넘었다.
 * 빌드된 js·css·html 안에 파일 이름의 줄기(확장자·'-cover'·'.ko'를 뗀 이름)가 나오는 파일만 남긴다.
 */
function pruneMedia() {
  const dist = join(root, 'dist');
  const media = join(dist, 'media');
  if (!existsSync(media)) return console.log('[prune-media] dist/media 없음 — 건너뜀');
  const texts = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|mjs|css|html|json|webmanifest)$/.test(e.name)) texts.push(readFileSync(p, 'utf8'));
    }
  };
  walk(dist);
  const all = texts.join('\n');
  const stem = (name) => name.replace(/\.(mp4|webm|webp|png|jpe?g|vtt)$/i, '').replace(/\.ko$/, '').replace(/-cover$/, '');
  let kept = 0;
  let removed = 0;
  let bytes = 0;
  for (const name of readdirSync(media)) {
    const p = join(media, name);
    if (all.includes(stem(name))) {
      kept++;
      continue;
    }
    bytes += statSync(p).size;
    rmSync(p);
    removed++;
  }
  console.log(`[prune-media] 남김 ${kept}개, 뺌 ${removed}개(${(bytes / 1024 / 1024).toFixed(1)}MB)`);
}

const [command, device] = process.argv.slice(2);
if (command === 'prune-media') {
  pruneMedia();
  process.exit(0);
}
const sdk = sdkDir();
if (!sdk) fail('Android SDK를 찾지 못했어요. ANDROID_HOME 을 SDK 폴더로 정해 주세요.');

if (command === 'apk') {
  if (!existsSync(join(androidDir, 'app', 'src', 'main', 'assets', 'public', 'index.html'))) {
    fail('앱에 담을 화면 파일이 없어요. 먼저 `npm run android:build` 를 실행해 주세요.');
  }
  const env = { ...process.env, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk };
  // 이전 APK가 있으면 Gradle이 그 파일을 고쳐 쓰는데(증분 패키징), 빠진 파일 자리를 빈 공간으로 남겨
  // 영상을 빼도 APK 크기가 줄지 않았다(94MB인데 내용은 44MB). 지우고 새로 만든다.
  rmSync(APK, { force: true });
  // gradlew.bat 은 셸을 거쳐야 실행된다(윈도우). 셸에는 인자를 따로 넘기지 않고 명령 한 줄로 준다(Node 경고 DEP0190).
  if (win) run(`"${join(androidDir, 'gradlew.bat')}" assembleDebug`, [], { cwd: androidDir, env, shell: true });
  else run('./gradlew', ['assembleDebug'], { cwd: androidDir, env });
  console.log(`\nAPK: ${APK}`);
} else if (command === 'install') {
  if (!existsSync(APK)) fail('APK가 없어요. 먼저 `npm run android:apk` 를 실행해 주세요.');
  const adb = join(sdk, 'platform-tools', win ? 'adb.exe' : 'adb');
  const target = device ? ['-s', device] : [];
  for (const port of PORTS) run(adb, [...target, 'reverse', `tcp:${port}`, `tcp:${port}`]);
  run(adb, [...target, 'install', '-r', APK]);
  run(adb, [...target, 'shell', 'am', 'start', '-n', `${APP_ID}/.MainActivity`]);
} else {
  fail('쓰임: node scripts/android.mjs apk | install [기기] | prune-media');
}
