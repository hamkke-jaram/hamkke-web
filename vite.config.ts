import { createSocket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import type { AddressInfo } from 'node:net';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import QRCode from 'qrcode';

/** 휴대폰이 닿지 못하는 가상 네트워크(WSL·Hyper-V·VirtualBox·VMware·Docker·VPN). QR 주소로 고르지 않는다. */
const VIRTUAL = /vethernet|wsl|hyper-v|virtualbox|vbox|vmware|vmnet|docker|br-|veth|tailscale|zerotier|utun|tun\d|tap\d/i;
const PRIVATE = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** 바깥으로 나가는 기본 경로의 이 컴퓨터 주소. UDP는 connect만 하고 아무것도 보내지 않는다. 경로가 없으면 null. */
function defaultRouteAddress(): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = createSocket('udp4');
    const done = (value: string | null) => {
      socket.close();
      resolve(value);
    };
    socket.once('error', () => done(null));
    socket.connect(53, '1.1.1.1', () => {
      try {
        done(socket.address().address);
      } catch {
        done(null);
      }
    });
  });
}

/**
 * 개발 서버 프록시가 API·AI 서버 응답의 'Connection: close'를 휴대폰 쪽 응답에 그대로 붙이지 않게 한다.
 * 붙이면 개발 서버가 응답 직후 휴대폰과의 연결을 끊어, 와이파이로 붙은 휴대폰(QR 체험)에서 응답 끝이 잘리거나
 * (ERR_INCOMPLETE_CHUNKED_ENCODING) 다음 요청이 'Failed to fetch'로 실패했다. 휴대폰과의 연결은 개발 서버가 따로 관리한다.
 */
function keepPhoneConnection(res: { headers: Record<string, unknown> }) {
  delete res.headers.connection;
}

/**
 * 같은 와이파이의 휴대폰이 닿을 수 있는 이 컴퓨터의 주소(IPv4). 없으면 null.
 * 1) HAMKKE_LAN_HOST 로 정했으면 그 주소, 2) 기본 경로의 주소(가상 네트워크가 아니면),
 * 3) 가상 네트워크를 뺀 사설망 주소. 윈도우는 WSL·Hyper-V 가상 어댑터(172.17.x 등)가 와이파이보다 먼저 나와
 * 이름만으로 고르면 휴대폰이 열 수 없는 주소가 QR에 들어간다.
 */
async function lanAddress(): Promise<string | null> {
  const forced = process.env.HAMKKE_LAN_HOST?.trim();
  if (forced) return forced;
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, address: i.address })),
  );
  const real = all.filter((i) => !VIRTUAL.test(i.name));
  const viaRoute = await defaultRouteAddress();
  if (viaRoute && real.some((i) => i.address === viaRoute)) return viaRoute;
  return (real.find((i) => PRIVATE.test(i.address)) ?? real[0] ?? all.find((i) => PRIVATE.test(i.address)) ?? all[0])?.address ?? null;
}

/**
 * 개발 서버를 `npm run dev:lan`(vite --host)으로 띄우면 휴대폰으로 들어올 주소를 QR로 터미널에 찍고,
 * 앱의 /qr 화면이 같은 주소를 알 수 있게 /__lan 으로 알려 준다(개발 서버에서만).
 */
function phoneEntry(): Plugin {
  let announced: string | null = null;
  return {
    name: 'hamkke-phone-entry',
    apply: 'serve',
    configureServer(server) {
      // 노트북이 다른 와이파이로 옮기면 주소가 바뀐다. 시작할 때 한 번만 구하면 /qr이 닿지 않는 예전 주소를 계속 보여 주므로 매번 구한다.
      async function currentUrl(): Promise<string | null> {
        const host = server.config.server.host;
        const addr = server.httpServer?.address() as AddressInfo | null;
        if (!host || !addr || typeof addr !== 'object') return null; // localhost에서만 열었으면 휴대폰이 닿지 못한다
        const ip = await lanAddress();
        return ip ? `http://${ip}:${addr.port}/` : null;
      }
      function announce(url: string | null) {
        if (!url || url === announced) return;
        const changed = announced !== null;
        announced = url;
        const demo = `${url}experience`;
        void QRCode.toString(demo, { type: 'terminal', small: true }).then((qr) => {
          server.config.logger.info(`\n  ${changed ? '와이파이 주소가 바뀌었어요. ' : ''}휴대폰으로 데모 열기 (같은 와이파이): ${demo}\n  실제 서비스(가입·로그인): ${url}\n${qr}`);
        });
      }
      server.middlewares.use('/__lan', (_req, res) => {
        void currentUrl().catch(() => null).then((url) => {
          announce(url);
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify({ url }));
        });
      });
      server.httpServer?.once('listening', () => { void currentUrl().catch(() => null).then(announce); });
    },
  };
}

export default defineConfig({
  plugins: [react(), phoneEntry()],
  server: {
    port: 5173,
    proxy: {
      // 개발 서버가 API로 넘길 때 브라우저의 Origin을 뺀다. API(local)는 http://localhost:5173만 허용하므로,
      // 그대로 넘기면 와이파이 주소(휴대폰·QR)나 teacher.localhost(보호자·선생님 함께 보기)에서 쓰는 요청(POST 등)이 403이 된다.
      // teacher.localhost: vite는 *.localhost를 기본으로 받으므로 allowedHosts에 따로 넣지 않는다.
      // 개발 서버를 거치는 요청은 같은 컴퓨터의 API로만 가므로 Origin 검사가 필요 없다.
      '/api': {
        target: 'http://localhost:8080',
        configure: (proxy) => {
          proxy.on('proxyReq', (req) => req.removeHeader('origin'));
          // 고치기 전 휴대폰에서 API 요청이 열에 하나꼴로 끊겼다(keepPhoneConnection).
          proxy.on('proxyRes', keepPhoneConnection);
        },
      },
      // AI 관찰 기록: 장면 사진은 이 경로로만 AI 서버(hamkke-ai server)에 간다. 응답까지 1~3분 걸릴 수 있다.
      // AI 서버 응답에도 같은 'Connection: close'가 붙어, 휴대폰에서 고치기 전 요청 절반 가까이(40번 중 19번)가 끊겼다.
      '/ai/': {
        target: 'http://localhost:8090',
        timeout: 200_000,
        proxyTimeout: 200_000,
        configure: (proxy) => {
          proxy.on('proxyRes', keepPhoneConnection);
        },
      },
    },
  },
  // 오디오 분석(@hamkke-jaram/analysis/audio)은 Web Worker 안에서만 불러와 vite가 시작할 때 찾지 못한다.
  // 그러면 첫 분석 도중에 새 의존성을 발견해 화면을 통째로 다시 불러와 분석이 사라진다(QR 체험의 첫 기록). 미리 묶어 둔다.
  optimizeDeps: {
    include: ['@hamkke-jaram/analysis/audio'],
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});
