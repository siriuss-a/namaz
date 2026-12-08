// Автотест «пройти по всем экранам»: открывает приложение в настоящем браузере (Chromium, размер iPhone),
// по очереди показывает каждую вкладку и каждый подэкран и падает, если где-то случилась ошибка JS.
//   node tools/smoke.js
// Файлы отдаются прямо с диска; внешний интернет (Telegram, шрифты, карты, API) отрезан —
// заодно проверяем, что без сети приложение не ломается.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'http://app.test/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css', '.svg': 'image/svg+xml' };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'ru-RU', timezoneId: 'Europe/Moscow' });
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin + '/' !== HOST) return route.abort();
    let f = path.join(ROOT, decodeURIComponent(u.pathname));
    if (f.endsWith('/')) f += 'index.html';
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('[' + where + '] ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')));
  let where = 'запуск';
  await page.goto(HOST + 'index.html');
  // первый запуск: экран условий бета-теста и выбор мазхаба должны открыться без ошибок
  await page.waitForTimeout(1200);
  await page.evaluate(() => { S.onboarded = true; S.betaOK = { v: CONFIG.docsV, ts: Date.now() }; S.seenV = APPV; save(); });
  where = 'перезапуск';
  await page.reload();
  await page.waitForTimeout(800);

  // ежесекундная проверка (азан, смена темы) обычно идёт раз в 15 с — вызываем сразу
  where = 'тик';
  await page.evaluate(() => tick());

  const screens = await page.evaluate(() => ({ tabs: TABS.map(t => t[0]), subs: Object.keys(SUB) }));
  for (const t of screens.tabs) {
    where = 'вкладка ' + t;
    await page.evaluate(t => { closeSheet && closeSheet(true); go(t); }, t);
    await page.waitForTimeout(250);
  }
  for (const s of screens.subs) {
    where = 'экран ' + s;
    await page.evaluate(s => { tab = 'home'; stack = []; push(s); }, s);
    await page.waitForTimeout(200);
  }
  // шторки, которые открываются чаще всего
  for (const a of ['sounds', 'city', 'drawer', 'feedback']) {
    where = 'действие ' + a;
    await page.evaluate(a => { go('home'); const f = A[a]; if (f) f(); }, a);
    await page.waitForTimeout(300);
  }
  // шрифты лежат в fonts/ и должны грузиться без интернета (внешняя сеть в тесте отрезана)
  for (const [fam, txt] of [['Amiri', 'بِسۡمِ ٱللَّهِ'], ['Manrope', 'Намаз'], ['Cormorant Garamond', 'Намаз']]) {
    const ok = await page.evaluate(([f, t]) => document.fonts.load('20px "' + f + '"', t).then(l => l.length > 0), [fam, txt]);
    if (!ok) errors.push('[шрифты] не загрузился ' + fam);
  }
  // журнал ошибок самого приложения (то, что оно поймало через try/catch)
  const logged = await page.evaluate(() => errRecent(30));
  for (const e of logged) errors.push('[журнал: ' + e.w + '] ' + String(e.m).split('\n')[0]);
  await browser.close();

  console.log(`Проверено: ${screens.tabs.length} вкладок, ${screens.subs.length} подэкранов.`);
  if (errors.length) { console.error('Ошибки:\n' + errors.join('\n')); process.exit(1); }
  console.log('Ошибок нет.');
})().catch(e => { console.error(e); process.exit(1); });
