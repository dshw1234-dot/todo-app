// 새 앱의 로그인이 사람 확인 상자(Cloudflare Turnstile)의 확인 표를 받는 **확인 쪽**(결정 기록 0013).
// PC 의 앱은 기본 브라우저로 이 쪽을 `?port=<포트>&pass=<확인 값>` 으로 연다. 사람이 상자를 누르면 받은 표를
// 이 PC 안 주소(http://127.0.0.1:<포트>/)로 넘긴다: 앱이 그 포트에서 기다리다 확인 값이 맞는 표만 받는다.
// 폰의 앱은 뒤로 가면 듣지 못해 `?app=<앱 식별자>&pass=<확인 값>` 으로 열고, 표는 그 앱의 **앱 고유 주소**(`<앱 식별자>://check`)로 넘긴다.
// 넘기는 앱 식별자는 아래 둘뿐이다. 이 쪽은 이메일·비밀번호를 받지 않고, 표를 이 기기 밖으로 보내지 않는다.

// 확인 상자의 공개 사이트 키. src/data/config.js 의 CAPTCHA_SITE_KEY 와 같은 값(같은지는 tests/app-check.test.js 가 본다).
// 실제 키는 등록한 주소에서만 돌아서, 개발 서버(localhost)는 Cloudflare 시험 키(늘 통과)를 쓴다
export const CAPTCHA_SITE_KEY = /^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname) ? '1x00000000000000000000AA' : '0x4AAAAAAF4bxCw-JCQNuJHA';

// 앱 고유 주소로 표를 돌려받는 폰의 앱 식별자: 날마다 쓰는 판과 개발용 판(scripts/android-pack.mjs 의 APP_IDS 와 같다)
export const APP_IDS = Object.freeze(['com.dshw.checkbot', 'com.dshw.checkbot.dev']);

// 주소에 실린 돌려받을 곳(PC 는 포트, 폰은 앱 식별자)과 확인 값. 꼴이 틀리면 null: 앱이 연 주소가 아니면 표를 어디로도 넘기지 않는다
export function target(search) {
  const query = new URLSearchParams(search);
  const pass = query.get('pass') ?? '';
  if (!/^[A-Za-z0-9-]{8,64}$/.test(pass)) return null;
  if (query.has('app')) {
    const app = query.get('app');
    return APP_IDS.includes(app) && !query.has('port') ? { app, pass } : null;
  }
  const port = query.get('port') ?? '';
  if (!/^\d{4,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) return null;
  return { port: Number(port), pass };
}

// 표를 넘길 주소. 주인 자리는 늘 이 PC 안 주소이거나 두 앱 식별자의 앱 고유 주소다(주소에 실려 온 값은 포트나 앱 식별자, 확인 값뿐이다)
export function handOver({ port, app, pass }, ticket) {
  const query = `?pass=${encodeURIComponent(pass)}&ticket=${encodeURIComponent(ticket)}`;
  return app ? `${app}://check${query}` : `http://127.0.0.1:${port}/${query}`;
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
      callback: ticket => {
        const link = handOver(to, ticket);
        // 폰의 브라우저는 사람이 누르지 않은 앱 열기를 막기도 한다: 눌러서 돌아가는 단추를 함께 보인다
        const back = doc.getElementById('back');
        if (to.app && back) { back.href = link; back.hidden = false; }
        show('done');
        loc.replace(link);
      },
      'error-callback': () => show('failed'),
    });
  };
  script.onerror = () => show('failed');
  doc.head.append(script);
}

if (typeof document !== 'undefined') start();
