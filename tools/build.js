// Сборка: склеивает js/*.js в один app.js и проставляет версию в index.html и sw.js.
//   node tools/build.js          — собрать
//   node tools/build.js --check  — проверить, что app.js собран из текущих js/ (для GitHub Actions)
// Зачем один файл: Telegram на iPhone и GitHub Pages кэшируют страницу до 10 минут, и старая страница
// из кэша должна найти свой скрипт. Поэтому имя app.js не меняется никогда, а ?v=… отсекает старый кэш.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const ORDER = ['errlog', 'calc', 'config', 'state', 'backup', 'account', 'sound', 'core', 'screens', 'more', 'actions', 'quran', 'extras', 'start'];
const head = '/* СОБРАНО из папки js/ командой `node tools/build.js` — не правь этот файл вручную, правь js/. */\n';
const body = ORDER.map(n => fs.readFileSync(path.join(ROOT, 'js', n + '.js'), 'utf8')
  .replace(/^if\(typeof module!=='undefined'\).*\n?/m, '')   // экспорт для тестов в браузере не нужен
  .replace(/\n*$/, '\n')).join('');
const app = head + body;
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
// версия зависит и от кода, и от разметки/стилей (без самой метки версии), чтобы правка одного index.html тоже обновляла кэш
const ver = crypto.createHash('sha1').update(app).update(read('index.html').replace(/app\.js\?v=[0-9a-f]+/, 'app.js')).digest('hex').slice(0, 10);
const html = read('index.html').replace(/<script src="app\.js(\?v=[0-9a-f]+)?"><\/script>/, `<script src="app.js?v=${ver}"></script>`);
const release = app.match(/const APPV='([0-9.]+)'/)[1];
const sw = read('sw.js').replace(/\/\/ Mihrab [0-9.]+/, '// Mihrab '+release).replace(/const V='[^']*'/, `const V='namaz-${ver}'`);
if (!html.includes(`app.js?v=${ver}`)) throw new Error('index.html: не найден <script src="app.js">');
if (process.argv.includes('--check')) {
  const bad = [['app.js', app], ['index.html', html], ['sw.js', sw]].filter(([f, c]) => read(f) !== c).map(([f]) => f);
  if (bad.length) { console.error('Не пересобрано: ' + bad.join(', ') + '. Запусти node tools/build.js и закоммить.'); process.exit(1); }
  console.log('app.js собран из актуальных js/ (' + ver + ')');
} else {
  fs.writeFileSync(path.join(ROOT, 'app.js'), app); fs.writeFileSync(path.join(ROOT, 'index.html'), html); fs.writeFileSync(path.join(ROOT, 'sw.js'), sw);
  console.log('собрано: app.js ' + (app.length / 1024).toFixed(0) + ' КБ, версия ' + ver);
}
