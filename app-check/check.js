// 새 앱의 로그인이 사람 확인 상자(Cloudflare Turnstile)의 확인 표를 받는 **확인 쪽**(결정 기록 0013).
// 앱이 기본 브라우저로 이 쪽을 `?port=<포트>&pass=<확인 값>` 으로 연다. 사람이 상자를 누르면 받은 표를
// 이 PC 안 주소(http://127.0.0.1:<포트>/)로 넘긴다: 앱이 그 포트에서 기다리다 확인 값이 맞는 표만 받는다.
// 이 쪽은 이메일·비밀번호를 받지 않고, 표를 이 PC 밖으로 보내지 않는다.

// 확인 상자의 공개 사이트 키. src/data/config.js 의 CAPTCHA_SITE_KEY 와 같은 값(같은지는 tests/app-check.test.js 가 본다).
// 실제 키는 등록한 주소에서만 돌아서, 개발 서버(localhost)는 Cloudflare 시험 키(늘 통과)를 쓴다
export const CAPTCHA_SITE_KEY = /^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname) ? '1x00000000000000000000AA' : '0x4AAAAAAF4bxCw-JCQNuJHA';

// 주소에 실린 포트와 확인 값. 꼴이 틀리면 null: 앱이 연 주소가 아니면 표를 어디로도 넘기지 않는다
export function target(search) {
  const query = new URLSearchParams(search);
  const port = query.get('port') ?? '';
  const pass = query.get('pass') ?? '';
  if (!/^\d{4,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) return null;
  if (!/^[A-Za-z0-9-]{8,64}$/.test(pass)) return null;
  return { port: Number(port), pass };
}

// 표를 넘길 주소. 주인 자리는 늘 이 PC 안 주소다(주소에 실려 온 값은 포트와 확인 값뿐이다)
export function handOver({ port, pass }, ticket) {
  return `http://127.0.0.1:${port}/?pass=${encodeURIComponent(pass)}&ticket=${encodeURIComponent(ticket)}`;
}

export function start(doc = document, loc = location) {
  const show = step => { for (const section of doc.querySelectorAll('[data-step]')) section.hidden = section.dataset.step !== step; };
  const to = target(loc.search);
  if (!to) { show('none'); return; }
  show('check');
  const script = doc.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => {
    globalThis.turnstile.render(doc.getElementById('captcha'), {
      sitekey: CAPTCHA_SITE_KEY,
      language: 'ko',
      // 주소를 통째로 갈아 끼운다: 뒤로 가기로 쓴 표를 다시 넘기지 않는다
      callback: ticket => { show('done'); loc.replace(handOver(to, ticket)); },
      'error-callback': () => show('failed'),
    });
  };
  script.onerror = () => show('failed');
  doc.head.append(script);
}

if (typeof document !== 'undefined') start();
