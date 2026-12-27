// Draws the README banners and the social card from the real app: node scripts/make-banners.mjs
// The game is the recorded one the browser tests use (tests/e2e/fixtures); only team logos come from the network.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { build, preview } from 'vite';

const root = new URL('../', import.meta.url);
const file = (path) => fileURLToPath(new URL(path, root));
const GAME = '401810362';

const TEXT = {
  tr: {
    title: 'Canlı basketbol skorları ve istatistikleri',
    body: 'EuroLeague’den NBA’e box score, maç akışı, şut haritası, puan durumu ve haberler.',
    more: '+ 3 lig daha',
    live: 'Canlı maçlar 5 saniyede bir yenilenir · Türkçe ve İngilizce',
  },
  en: {
    title: 'Live basketball scores and stats',
    body: 'Box scores, play-by-play, shot charts, standings and news, from EuroLeague to the NBA.',
    more: '+ 3 more',
    live: 'Live games refresh every 5 seconds · Turkish and English',
  },
};
const LEAGUES = ['EuroLeague', 'EuroCup', 'NBA', 'WNBA', 'NCAA', 'NBL'];

const font = (subset) => readFileSync(file(`node_modules/@fontsource-variable/archivo/files/archivo-${subset}-wdth-normal.woff2`)).toString('base64');
const face = (subset, range) =>
  `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${font(subset)});font-weight:100 900;font-stretch:62% 125%;unicode-range:${range}}`;
const mark = readFileSync(file('public/favicon.svg'), 'utf8');

const html = (t, desktop, phone) => `<!doctype html><meta charset="utf-8"><style>
${face('latin', 'U+0000-00FF, U+0131, U+2000-206F')}${face('latin-ext', 'U+0100-0130, U+0132-02BA')}
*{margin:0;box-sizing:border-box}
body{width:1280px;height:640px;position:relative;overflow:hidden;background:#101318;color:#fff;font-family:Archivo}
main{position:absolute;left:72px;top:0;bottom:0;width:460px;display:flex;flex-direction:column;justify-content:center}
header{display:flex;align-items:center;gap:18px;font-size:62px;font-weight:800;font-stretch:87%;letter-spacing:-.02em}
header svg{width:62px;height:62px}
h1{font-size:45px;line-height:1.08;font-weight:800;font-stretch:87%;margin-top:22px}
p{font-size:19px;line-height:1.5;color:#b3bac6;margin-top:18px}
ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}
li{font-size:15px;font-weight:600;padding:6px 13px;border:1px solid #333b47;border-radius:99px;background:#1a1f27}
small{display:flex;align-items:center;gap:10px;font-size:15px;color:#d4d9e1;margin-top:20px}
small::before{content:"";flex:none;width:9px;height:9px;border-radius:50%;background:#f87171}
img{position:absolute;display:block;border:1px solid #333b47;box-shadow:0 24px 60px #0009}
.d{left:610px;top:62px;width:840px;border-radius:14px}
.p{left:548px;top:196px;width:236px;border-radius:28px;border:6px solid #05070a;outline:1px solid #3d4653}
</style><main><header>${mark}Pota</header><h1>${t.title}</h1><p>${t.body}</p><ul>${[...LEAGUES, t.more].map((l) => `<li>${l}</li>`).join('')}</ul><small>${t.live}</small></main>
<img class="d" src="data:image/png;base64,${desktop}"><img class="p" src="data:image/png;base64,${phone}">`;

const outDir = file('dist-e2e');
await build({ root: file('.'), logLevel: 'warn', build: { outDir, emptyOutDir: true } });
const server = await preview({ root: file('.'), logLevel: 'warn', build: { outDir }, preview: { port: 4173, strictPort: true } });
const browser = await chromium.launch();
try {
  const shoot = async (lang, viewport, path) => {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: 'dark', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', reducedMotion: 'reduce' });
    await context.addInitScript((l) => localStorage.setItem('pota:settings', JSON.stringify({ theme: 'dark', lang: l, hideScores: false })), lang);
    const page = await context.newPage();
    await page.route((url) => url.hostname !== 'localhost', (route) => (new URL(route.request().url()).hostname.endsWith('espncdn.com') ? route.continue() : route.abort()));
    await page.route('**/{proxy,api}/**', (route) =>
      new URL(route.request().url()).searchParams.get('event') === GAME
        ? route.fulfill({ contentType: 'application/json', body: readFileSync(file('tests/e2e/fixtures/game.json')) })
        : route.fulfill({ status: 404, body: '' }));
    await page.clock.setFixedTime(new Date('2026-01-06T09:00:00Z'));
    await page.goto(`http://localhost:4173/mac/nba/${GAME}${path}`);
    await page.locator('main h1').waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(600);
    const shot = (await page.screenshot()).toString('base64');
    await context.close();
    return shot;
  };

  const draw = async (lang, scale, out) => {
    const [desktop, phone] = await Promise.all([
      shoot(lang, { width: 1180, height: 760 }, '/sut-haritasi'),
      shoot(lang, { width: 390, height: 780 }, ''),
    ]);
    const page = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: scale });
    await page.setContent(html(TEXT[lang], desktop, phone));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file(out) });
    await page.close();
  };
  await draw('en', 1.5, 'docs/assets/banner.png');
  await draw('tr', 1.5, 'docs/assets/banner-tr.png');
  await draw('en', 1, 'docs/assets/social.png');
} finally {
  await browser.close();
  await server.close();
}
