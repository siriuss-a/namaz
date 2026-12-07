// Тесты расчёта времени намаза. Запуск: npm install && npm test
// Сверяемся с независимой библиотекой adhan (github.com/batoulapps/adhan-js) и проверяем правила ДУМ.
const test = require('node:test');
const assert = require('node:assert/strict');
const adhan = require('adhan');
const { calcTimes, autoMethod, METHODS } = require('../js/calc.js');

const P5 = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const hm = h => { let t = Math.round(h * 60); t = ((t % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const days = (fn) => { for (let m = 1; m <= 12; m++) for (const d of [1, 8, 15, 22]) fn(2026, m, d); };

// Приложение добавляет к Зухру и Магрибу 1 минуту запаса — для сверки убираем
const raw = (t, k) => t[k] - ((k === 'dhuhr' || k === 'maghrib') ? 1 / 60 : 0);

function reference(L, y, m, d, fajrAngle, ishaAngle, opts = {}) {
  const p = new adhan.CalculationParameters('Other', fajrAngle, ishaAngle || 0);
  if (opts.ishaMin) p.ishaInterval = opts.ishaMin;
  p.madhab = opts.hanafi ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  p.highLatitudeRule = adhan.HighLatitudeRule.TwilightAngle;
  const pt = new adhan.PrayerTimes(new adhan.Coordinates(L.lat, L.lng), new Date(y, m - 1, d), p);
  const out = {};
  for (const k of P5) out[k] = (pt[k].getTime() - Date.UTC(y, m - 1, d)) / 3600e3 + L.tz;
  return out;
}

const CITIES = {
  'Москва': { lat: 55.756, lng: 37.617, tz: 3 },
  'Санкт-Петербург': { lat: 59.939, lng: 30.316, tz: 3 },
  'Грозный': { lat: 43.318, lng: 45.692, tz: 3 },
  'Уфа': { lat: 54.735, lng: 55.959, tz: 5 },
  'Новосибирск': { lat: 55.008, lng: 82.935, tz: 7 },
  'Мекка': { lat: 21.389, lng: 39.858, tz: 3 },
  'Стамбул': { lat: 41.01, lng: 28.98, tz: 3 },
  'Джакарта': { lat: -6.2, lng: 106.85, tz: 7 },
};

// Расхождение до 3 минут: adhan округляет до минуты, а PrayTimes делает одну итерацию
const TOL = 3;

for (const [method, fa, ia] of [['MWL', 18, 17], ['RU', 16, 15], ['ISNA', 15, 15], ['EG', 19.5, 17.5], ['KAR', 18, 18]]) {
  test(`${method}: совпадает с adhan в пределах ${TOL} мин`, () => {
    for (const [name, L] of Object.entries(CITIES)) days((y, m, d) => {
      for (const hanafi of [false, true]) {
        const t = calcTimes(y, m, d, L, { method, madhab: hanafi ? 'hanafi' : 'shafii' });
        const r = reference(L, y, m, d, fa, ia, { hanafi });
        for (const k of P5) {
          const diff = Math.abs(raw(t, k) - r[k]) * 60;
          assert.ok(diff <= TOL, `${name} ${y}-${m}-${d} ${k} (${hanafi ? 'ханафи' : 'шафии'}): приложение ${hm(raw(t, k))}, adhan ${hm(r[k])}`);
        }
      }
    });
  });
}

test('Умм аль-Кура: Иша через 90 минут после заката', () => {
  const L = CITIES['Мекка'];
  days((y, m, d) => {
    const t = calcTimes(y, m, d, L, { method: 'UQ' });
    const r = reference(L, y, m, d, 18.5, 0, { ishaMin: 90 });
    assert.ok(Math.abs(t.fajr - r.fajr) * 60 <= TOL, `${y}-${m}-${d} Фаджр ${hm(t.fajr)} / ${hm(r.fajr)}`);
    assert.equal(Math.round((t.isha - t.sunset) * 60), 90);
  });
});

test('ДУМ РТ: зимой Фаджр за 2 ч до восхода и Иша через 1,5 ч после заката, летом — угловой расчёт ДУМ РФ', () => {
  const kazan = { lat: 55.796, lng: 49.106, tz: 3 };
  for (const [m, d] of [[1, 15], [3, 1], [10, 10], [12, 31], [8, 8]]) {
    const t = calcTimes(2026, m, d, kazan, { method: 'RT' });
    assert.equal(Math.round((t.sunrise - t.fajr) * 60), 120, `${m}/${d}`);
    assert.equal(Math.round((t.isha - t.sunset) * 60), 90, `${m}/${d}`);
  }
  for (const [m, d] of [[5, 1], [6, 21], [7, 31], [8, 7]]) {
    const rt = calcTimes(2026, m, d, kazan, { method: 'RT' }), ru = calcTimes(2026, m, d, kazan, { method: 'RU' });
    for (const k of P5) assert.equal(rt[k], ru[k], `${m}/${d} ${k}`);
  }
});

test('ДУМ РД: поправки к ДУМ РФ', () => {
  const L = { lat: 42.983, lng: 47.504, tz: 3 };
  days((y, m, d) => {
    const rd = calcTimes(y, m, d, L, { method: 'RD' }), ru = calcTimes(y, m, d, L, { method: 'RU' });
    for (const k of P5) assert.equal(Math.round((rd[k] - ru[k]) * 60), METHODS.RD.off[k] || 0, `${y}-${m}-${d} ${k}`);
  });
});

test('Метод по региону', () => {
  const cases = [
    ['Казань', 55.796, 49.106, 'RT'], ['Набережные Челны', 55.743, 52.396, 'RT'],
    ['Махачкала', 42.983, 47.504, 'RD'], ['Дербент', 42.058, 48.29, 'RD'], ['Хасавюрт', 43.25, 46.588, 'RD'],
    ['Грозный', 43.318, 45.692, 'RU'], ['Москва', 55.756, 37.617, 'RU'], ['Уфа', 54.735, 55.959, 'RU'],
    ['Мекка', 21.389, 39.858, 'UQ'], ['Эр-Рияд', 24.71, 46.67, 'UQ'],
    ['Стамбул', 41.01, 28.98, 'TR'], ['Анкара', 39.93, 32.86, 'TR'], ['Баку', 40.41, 49.87, 'RU'],
  ];
  for (const [n, lat, lng, m] of cases) assert.equal(autoMethod({ lat, lng }), m, n);
  assert.equal(autoMethod({ lat: 55.796, lng: 49.106, m: 'MWL' }), 'MWL', 'метод, заданный у города, важнее региона');
});

test('Ханафитский Аср позже шафиитского', () => {
  const L = CITIES['Москва'];
  days((y, m, d) => {
    const h = calcTimes(y, m, d, L, { madhab: 'hanafi' }), s = calcTimes(y, m, d, L, { madhab: 'shafii' });
    assert.ok(h.asr > s.asr, `${y}-${m}-${d}`);
  });
});

test('Ручные поправки пользователя прибавляются в минутах', () => {
  const L = CITIES['Москва'];
  const a = calcTimes(2026, 3, 1, L, { method: 'RU' });
  const b = calcTimes(2026, 3, 1, L, { method: 'RU', adj: { fajr: -5, isha: 10 } });
  assert.equal(Math.round((b.fajr - a.fajr) * 60), -5);
  assert.equal(Math.round((b.isha - a.isha) * 60), 10);
  assert.equal(b.dhuhr, a.dhuhr);
});

test('Везде и всегда: числа конечные, порядок намазов не нарушен (включая полярные широты)', () => {
  const places = { ...CITIES, 'Мурманск': { lat: 68.97, lng: 33.07, tz: 3 }, 'Норильск': { lat: 69.35, lng: 88.2, tz: 7 },
    'Кейптаун': { lat: -33.92, lng: 18.42, tz: 2 }, 'Казань': { lat: 55.796, lng: 49.106, tz: 3 } };
  for (const [name, L] of Object.entries(places)) for (const method of ['auto', 'RU', 'RT', 'MWL', 'UQ', 'ISNA'])
    for (let doy = 0; doy < 366; doy += 3) {
      const dt = new Date(Date.UTC(2028, 0, 1 + doy)), y = dt.getUTCFullYear(), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
      const t = calcTimes(y, m, d, L, { method, madhab: 'hanafi' });
      for (const k of P5) assert.ok(Number.isFinite(t[k]), `${name} ${method} ${y}-${m}-${d} ${k} = ${t[k]}`);
      for (let i = 1; i < P5.length; i++)
        assert.ok(t[P5[i]] > t[P5[i - 1]], `${name} ${method} ${y}-${m}-${d}: ${P5[i - 1]} ${hm(t[P5[i - 1]])} не раньше ${P5[i]} ${hm(t[P5[i]])}`);
    }
});

// Значения на 7 декабря 2026 (перед выносом расчёта в js/calc.js) сверены с timeanddate.com по восходу и закату.
// Если тест упал после правки алгоритма — убедись, что изменение намеренное, и обнови значения.
test('Контрольные значения не изменились', () => {
  const golden = {
    'moscow 2026-1-15': [{ lat: 55.756, lng: 37.617, tz: 3 }, { fajr: '06:49', sunrise: '08:50', dhuhr: '12:40', asr: '14:39', maghrib: '16:30', isha: '18:22' }],
    'moscow 2026-6-21': [{ lat: 55.756, lng: 37.617, tz: 3 }, { fajr: '02:02', sunrise: '03:45', dhuhr: '12:32', asr: '18:20', maghrib: '21:19', isha: '22:55' }],
    'kazan 2026-1-15': [{ lat: 55.796, lng: 49.106, tz: 3, m: 'RT' }, { fajr: '06:04', sunrise: '08:04', dhuhr: '11:54', asr: '13:53', maghrib: '15:44', isha: '17:13' }],
    'kazan 2026-6-21': [{ lat: 55.796, lng: 49.106, tz: 3, m: 'RT' }, { fajr: '01:15', sunrise: '02:58', dhuhr: '11:46', asr: '17:34', maghrib: '20:33', isha: '22:09' }],
    'makhachkala 2026-1-15': [{ lat: 42.983, lng: 47.504, tz: 3 }, { fajr: '05:41', sunrise: '07:19', dhuhr: '12:04', asr: '14:59', maghrib: '16:46', isha: '18:04' }],
    'makhachkala 2026-6-21': [{ lat: 42.983, lng: 47.504, tz: 3 }, { fajr: '02:06', sunrise: '04:11', dhuhr: '11:57', asr: '17:12', maghrib: '19:38', isha: '21:20' }],
  };
  for (const [key, [L, exp]] of Object.entries(golden)) {
    const [y, m, d] = key.split(' ')[1].split('-').map(Number);
    const t = calcTimes(y, m, d, L, { method: 'auto', madhab: 'hanafi' });
    for (const k of P5) assert.equal(hm(t[k]), exp[k], `${key} ${k}`);
  }
});
