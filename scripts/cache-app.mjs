import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const assets = readdirSync('.next/static', {recursive:true})
  .filter(file => /\.(js|css|woff2)$/.test(file))
  .map(file => '/_next/static/' + file);
const id = readFileSync('.next/BUILD_ID','utf8').trim();
writeFileSync('public/sw.js', 'const version = "brmusic-' + id + '";\nconst assets = ' +
  JSON.stringify(['/', '/orb.svg', '/manifest.webmanifest', ...assets]) + ';\n' +
  readFileSync('scripts/worker.js','utf8'));
