// Проверка кода в GitHub Actions: ловит необъявленные переменные и опечатки, из-за которых функция падает молча
// (так азан в приложении не звучал: объявление переменных случайно попало в комментарий).
const globals = require('globals');
module.exports = [
  { files: ['app.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...globals.browser, L: 'readonly' } },
    rules: { 'no-undef': 'error', 'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-const-assign': 'error',
      'no-self-assign': 'error', 'use-isnan': 'error', 'no-dupe-else-if': 'error', 'no-duplicate-case': 'error', 'valid-typeof': 'error' } },
  { files: ['sw.js'], languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: globals.serviceworker }, rules: { 'no-undef': 'error' } },
];
