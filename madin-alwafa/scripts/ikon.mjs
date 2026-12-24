// Membuat ulang ikon aplikasi (public/*.png) dari src/aset/logo-emblem.svg. Pakai: node scripts/ikon.mjs
// Butuh Playwright + Chromium (sudah ada untuk uji).
import fs from 'node:fs';
import { chromium } from 'playwright';

const emblem = `data:image/svg+xml;base64,${fs.readFileSync('src/aset/logo-emblem.svg').toString('base64')}`;
const DAFTAR = [
  // berkas, sisi, lengkung sudut (0 = penuh, dipotong oleh sistem), lebar emblem
  ['ikon-512.png', 512, 0.22, 0.84],
  ['ikon-192.png', 192, 0.22, 0.84],
  ['ikon-maskable-512.png', 512, 0, 0.68],
  ['apple-touch-icon.png', 180, 0, 0.82],
  ['favicon.png', 64, 0.22, 0.92],
];
const b = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' }));
const p = await b.newPage();
for (const [nama, n, sudut, isi] of DAFTAR) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<style>*{margin:0}body{background:transparent}
    div{width:${n}px;height:${n}px;border-radius:${n * sudut}px;display:grid;place-items:center;
      background:radial-gradient(90% 80% at 24% 12%,#11827c,transparent 70%),linear-gradient(160deg,#0b5b5a,#052b2d 78%)}
    img{width:${n * isi}px;height:${n * isi}px;object-fit:contain}</style><div><img src="${emblem}"></div>`);
  await p.waitForFunction(() => document.querySelector('img').complete);
  await p.screenshot({ path: `public/${nama}`, omitBackground: true });
}
// Lapisan depan ikon adaptif Android: emblem saja di atas latar transparan.
await p.setViewportSize({ width: 324, height: 324 });
await p.setContent(`<style>*{margin:0}body{width:324px;height:324px;display:grid;place-items:center;background:transparent}img{width:200px;height:200px;object-fit:contain}</style><img src="${emblem}">`);
await p.waitForFunction(() => document.querySelector('img').complete);
await p.screenshot({ path: 'android/ikon_depan.png', omitBackground: true });
await b.close();
