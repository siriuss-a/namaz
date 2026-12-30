// Автотест «пройти по всем экранам»: открывает приложение в настоящем браузере (Chromium, размер iPhone),
// по очереди показывает каждую вкладку и каждый подэкран и падает, если где-то случилась ошибка JS.
//   node tools/smoke.js
// Файлы отдаются прямо с диска; внешний интернет (Telegram, шрифты, карты, API) отрезан —
// заодно проверяем, что без сети приложение не ломается.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HOST = 'https://app.test/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.css': 'text/css', '.svg': 'image/svg+xml' };

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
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
  page.on('pageerror', e => errors.push('[' + where + '] ' + (e.stack || e.message).split('\n').slice(0, 9).join(' | ')));
  let where = 'запуск';
  await page.goto(HOST + 'index.html');
  // первый запуск: экран условий и выбор мазхаба должны открыться без ошибок
  await page.waitForTimeout(1200);
  const assert = require('node:assert/strict');
  await page.waitForSelector('#continueApp',{timeout:5000});
  await page.click('#sheet [data-v="privacy.html"]',{timeout:3000});
  await page.frameLocator('dialog iframe').locator('h1').filter({hasText:'Политика конфиденциальности Mihrab'}).last().waitFor({timeout:4000});
  await page.click('dialog button');
  assert.equal(await page.locator('.mihrab-check').count(),2);
  assert.ok(await page.locator('#continueApp').isDisabled());
  assert.ok(!(await page.locator('#sheet').innerText()).includes('18 лет'));
  await page.locator('#check0').check();
  assert.ok(await page.locator('#continueApp').isDisabled());
  await page.locator('#check1').check();
  assert.ok(await page.locator('#continueApp').isEnabled());
  await page.evaluate(()=>{S.onboarded=true; S.tourDone=1;});
  await page.click('#continueApp');
  await page.waitForTimeout(500);
  await page.evaluate(()=>{go('profile');});
  await page.click('[data-a="vault"]',{timeout:4000});
  await page.fill('#vaultPass','test-only-Mihrab');
  await page.click('#vaultMake');
  await page.waitForSelector('#vaultSave:visible',{timeout:5000});
  assert.ok((await page.inputValue('#vaultCode')).startsWith('MIHRAB1.'));
  await page.fill('#vaultPass','test-only-Mihrab');
  await page.click('#vaultRestore');
  await page.waitForSelector('#vaultConfirm:visible',{timeout:5000});
  await page.click('#vaultConfirm');
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(()=>S.agreements.privacyRead&&!('adult' in S.agreements)&&!CONFIG.apiUrl&&!TABS.some(t=>t[0]==='gaza')));
  await page.evaluate(() => { S.tourDone = 1; S.onboarded = true; S.agreements = { v: CONFIG.docsV, ts: Date.now() }; S.seenV = APPV; save(); });
  where = 'перезапуск';
  await page.reload();
  await page.waitForTimeout(800);

  // ежесекундная проверка (азан, смена темы) обычно идёт раз в 15 с — вызываем сразу
  where = 'тик';
  await page.evaluate(() => tick());

  where = 'возврат из фона и быстрые переходы';
  await page.evaluate(async () => {
    const original = render;
    let count = 0;
    render = () => { count++; original(); };
    try {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      tick();
      if (count) throw Error('Перерисовка в фоне');
      // Имитируем возврат через минуту, когда раньше срабатывали оба обработчика.
      const now = performance.now();
      performance.now = () => now + 61000;
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
      if (count !== 1) throw Error('Ожидалась одна перерисовка при возврате');
      delete performance.now;
      count = 0;
      go('azkar'); go('profile'); go('tasbih');
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (count !== 1 || !document.querySelector('#view #tb-n') ||
          document.querySelector('#tabs [aria-current="page"]')?.dataset.v !== 'tasbih')
        throw Error('При быстрых переходах нужен только последний экран');
    } finally {
      delete performance.now;
      delete document.hidden;
      render = original;
    }
  });
  where = 'уменьшенное движение';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(async () => {
    go('home');
    await new Promise(resolve => requestAnimationFrame(resolve));
    openDrawer();
    for (const selector of ['#view', '#tabs .tfab', '#drawer .dp']) {
      if (document.querySelector(selector).getAnimations().length) throw Error('Лишняя анимация ' + selector);
    }
    closeDrawer();
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  where = 'зикры, счётчик и поправки';
  await page.evaluate(async () => {
    const assert = (ok, msg) => { if (!ok) throw Error(msg); };
    const tb = S.tasbih;
    const number = () => Number(document.getElementById('tb-n').textContent);
    go('tasbih');
    await new Promise(resolve => requestAnimationFrame(resolve));
    for (const boundary of [33, 66, 99]) {
      tb.n = 32;
      document.querySelector('.tbring').click();
      assert(number() === boundary, 'Ошибка счёта на ' + boundary);
      render();
      assert(number() === boundary, 'Сброс после перерисовки');
    }
    tbFull();
    document.getElementById('tbfs').dispatchEvent(new PointerEvent('pointerdown'));
    assert(number() === 1 && document.getElementById('fsN').textContent === '1', 'Следующий круг');
    document.querySelector('#tbfs .x').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
    assert(!document.getElementById('tbfs'),'Выход из полноэкранного тасбиха');
    tb.custom = [{ ru: 'Первый', n: 4 }, { ru: 'Второй', n: 6 }];
    A.useCustom('1');
    A.countBead();
    const total = tb.total;
    const remove = () => document.querySelector('.zikdel').click();
    const confirm = () => document.querySelector('[data-a="deleteZikr"]').click();
    remove(); closeSheet(true);
    assert(tb.custom.length === 2, 'Отмена удаления');
    remove(); confirm();
    assert(tb.customSel === 0 && tb.custom[0].n === 7 && tb.n === 1, 'Удаление соседнего зикра');
    remove(); confirm();
    assert(!tb.custom.length && tb.customSel === null && tb.total === total, 'Удаление активного зикра');
    const base = prayerPreview({}).asr;
    offsetSheet('asr');
    document.getElementById('localTime').value = hm(base - 38/60);
    document.getElementById('offsetForm').requestSubmit();
    assert(S.adj.asr === -38, 'Ввод времени Асра');
    A.resetOffset('asr');
    assert(S.adj.asr === 0, 'Сброс поправки');
    closeSheet(true);
  });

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
  await page.evaluate(()=>{go_t('profile');});
  const audioSwitch=page.locator('#view [data-v="sound"]');
  assert.equal(await audioSwitch.count(),1);
  assert.equal(await page.locator('[data-a="beadSheet"],[data-a="sounds"],[data-v="soundSilent"]').count(),0);
  await audioSwitch.click();
  assert.equal(await page.evaluate(()=>{snd('bead');return !S.sound&&!uiVoices.size;}),true);
  await audioSwitch.click();
  await page.waitForFunction(()=>uiAudio?.state==='running');
  assert.ok(await page.evaluate(async()=>{await snd('swipeIn');return S.sound&&uiVoices.size>0;}));
  for (const a of ['city', 'drawer', 'feedback']) {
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
