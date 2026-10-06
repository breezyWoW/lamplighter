// Сборка игры в один HTML-файл.
//   dist/lamplighter.html — самостоятельная страница (открывается двойным щелчком)
//   dist/artifact.html    — та же игра без обёртки <html>/<head>/<body> (для публикации артефактом)
// Запуск: node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const inline = (src) =>
  src
    .replace(/<link rel="stylesheet" href="(src\/[^"]+\.css)">/g, (_, f) => `<style>\n${fs.readFileSync(path.join(root, f), 'utf8')}\n</style>`)
    .replace(/<script src="(src\/[^"]+\.js)"><\/script>\n?/g, (_, f) => {
      const code = fs.readFileSync(path.join(root, f), 'utf8');
      if (/<\/script/i.test(code)) throw new Error(`${f}: содержит </script>`);
      return `<script>\n${code}\n</script>\n`;
    });

const full = inline(html);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/lamplighter.html'), full);

// Версия для артефакта: заголовок, шрифты, стили, разметка и скрипты без обёртки документа
const head = full.match(/<head>([\s\S]*?)<\/head>/)[1].replace(/<meta[^>]*>\n?/g, '');
const body = full.match(/<body>([\s\S]*?)<\/body>/)[1];
fs.writeFileSync(path.join(root, 'dist/artifact.html'), head.trim() + '\n' + body.trim() + '\n');

const kb = (f) => (fs.statSync(path.join(root, f)).size / 1024).toFixed(0) + ' КБ';
console.log('dist/lamplighter.html', kb('dist/lamplighter.html'));
console.log('dist/artifact.html', kb('dist/artifact.html'));
