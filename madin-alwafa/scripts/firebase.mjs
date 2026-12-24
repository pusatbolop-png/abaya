// Menyiapkan dist/firebase: versi DEMO (data contoh, berjalan di peramban) yang bisa diunduh ke layar utama ponsel.
// Dipanggil oleh `npm run firebase:siapkan`, lalu terbitkan dengan `npx firebase-tools deploy --only hosting`.
// Aplikasi sungguhan tidak ditaruh di sini: ia butuh server dan basis data sendiri (lihat deploy/pasang.sh).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KELUAR = path.resolve('dist/firebase');
fs.mkdirSync(KELUAR, { recursive: true });

const manifes = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
Object.assign(manifes, { id: '/demo', name: 'Madin Al Wafa’ (Demo)', short_name: 'Al Wafa’ Demo' });
fs.writeFileSync(path.join(KELUAR, 'manifest.webmanifest'), JSON.stringify(manifes, null, 2));

const kepala =
  '<link rel="icon" href="/favicon.png" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">' +
  '<link rel="manifest" href="/manifest.webmanifest" data-tetap="1"><meta name="robots" content="noindex">';
const html = fs.readFileSync('dist/pratinjau/madin-alwafa-pratinjau.html', 'utf8').replace('<title>', () => `${kepala}<title>`);
if (!html.includes(kepala)) throw new Error('Kepala halaman demo tidak terpasang.');
fs.writeFileSync(path.join(KELUAR, 'index.html'), html);

const versi = crypto.createHash('sha256').update(html).digest('hex').slice(0, 12);
const sw = fs
  .readFileSync('src/sw.js', 'utf8')
  .replace("'__VERSI__'", JSON.stringify(versi))
  .replace("['__INTI__']", JSON.stringify(['/', '/favicon.png', '/ikon-192.png']));
fs.writeFileSync(path.join(KELUAR, 'sw.js'), sw);
for (const f of fs.readdirSync('public').filter((n) => n.endsWith('.png'))) fs.copyFileSync(path.join('public', f), path.join(KELUAR, f));
console.log(`Demo siap di dist/firebase (${(html.length / 1024 / 1024).toFixed(1)} MB sebelum kompresi, versi ${versi}).`);
