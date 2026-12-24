// Langkah akhir build web: pekerja layanan (sw.js) berversi dan berkas terkompresi (brotli + gzip),
// sehingga server cukup mengirim berkas jadi tanpa mengompres ulang setiap permintaan.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const AKAR = path.resolve('dist/client');
const aset = fs.readdirSync(path.join(AKAR, 'assets')).filter((f) => !/\.(br|gz)$/.test(f));
const html = fs.readFileSync(path.join(AKAR, 'index.html'), 'utf8');

// Inti yang disimpan saat pertama dibuka: kerangka aplikasi dan huruf teks. Sisanya disimpan begitu dipakai.
const dariHtml = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
const pola = [/^ikon-.*\.js$/, /^plus-jakarta-sans-latin-wght.*\.woff2$/, /^cormorant-garamond-latin-600.*\.woff2$/, /^logo-emblem.*\.svg$/];
const inti = [...new Set(['/', ...dariHtml, ...aset.filter((f) => pola.some((p) => p.test(f))).map((f) => `/assets/${f}`)])];
const versi = crypto.createHash('sha256').update(html).update(aset.join()).digest('hex').slice(0, 12);
const sw = fs.readFileSync('src/sw.js', 'utf8').replace("'__VERSI__'", JSON.stringify(versi)).replace("['__INTI__']", JSON.stringify(inti));
if (sw.includes('__')) throw new Error('Penanda di src/sw.js belum terisi semua.');
fs.writeFileSync(path.join(AKAR, 'sw.js'), sw);

let asli = 0;
let kecil = 0;
for (const f of [...aset.map((f) => `assets/${f}`), 'sw.js', ...fs.readdirSync(AKAR).filter((f) => f.endsWith('.webmanifest'))]) {
  if (!/\.(js|css|svg|webmanifest)$/.test(f)) continue;
  const isi = fs.readFileSync(path.join(AKAR, f));
  const br = zlib.brotliCompressSync(isi, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } });
  asli += isi.length;
  kecil += Math.min(br.length, isi.length);
  if (br.length >= isi.length) continue;
  fs.writeFileSync(path.join(AKAR, `${f}.br`), br);
  fs.writeFileSync(path.join(AKAR, `${f}.gz`), zlib.gzipSync(isi, { level: 9 }));
}
console.log(`Web siap: ${inti.length} berkas inti, ${Math.round(asli / 1024)} KB → ${Math.round(kecil / 1024)} KB (brotli), versi ${versi}`);
