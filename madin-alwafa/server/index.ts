import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { compress } from 'hono/compress';
import { config } from './config';
import { bukaDb, type DB } from './db';
import { buatApp } from './app';
import { ambilPengaturan } from './util';
import { detakJadwal } from './domain/pesan';

export function jalankan(db: DB, keterangan: string) {
  // Daftar santri dan nilai dalam bentuk JSON mengecil 5–10 kali; terasa di jaringan seluler.
  const app = buatApp(db, (a) => a.use('/api/*', compress()));

  // Di produksi server juga menyajikan aplikasi web hasil build. Berkas .br/.gz sudah disiapkan saat build.
  const folderWeb = path.resolve(process.env.WEB_DIR ?? 'dist/client');
  if (fs.existsSync(path.join(folderWeb, 'index.html'))) {
    const indeks = fs.readFileSync(path.join(folderWeb, 'index.html'), 'utf8');
    // Tiap pintu punya manifes sendiri, sehingga aplikasi yang dipasang guru/pengurus terbuka di pintunya.
    const halaman = (pintu: 'guru' | 'pengurus' | null) => {
      const isi = pintu ? indeks.replace('/manifest.webmanifest', `/manifest-${pintu}.webmanifest`) : indeks;
      return { isi, br: zlib.brotliCompressSync(isi), gzip: zlib.gzipSync(isi) };
    };
    const HALAMAN = { wali: halaman(null), guru: halaman('guru'), pengurus: halaman('pengurus') };
    const root = path.relative(process.cwd(), folderWeb);
    app.use('/assets/*', serveStatic({ root, precompressed: true, onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable') }));
    for (const f of fs.readdirSync(folderWeb).filter((n) => /\.(png|webmanifest)$/.test(n))) {
      app.use(`/${f}`, serveStatic({ root, precompressed: true, onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=86400') }));
    }
    app.use('/sw.js', serveStatic({ root, precompressed: true, onFound: (_p, c) => c.header('Cache-Control', 'no-cache') }));

    // Aplikasi Android (hasil deploy/buat-apk.sh) cukup ditaruh di folder data; bila tidak ada, tautannya tidak tampil.
    const apk = path.join(config.dataDir, 'madin-alwafa.apk');
    app.get('/unduh/madin-alwafa.apk', (c) => {
      if (!fs.existsSync(apk)) return c.body(null, 204);
      c.header('Content-Type', 'application/vnd.android.package-archive');
      c.header('Content-Disposition', 'attachment; filename="madin-alwafa.apk"');
      c.header('Cache-Control', 'no-cache');
      return c.body(new Uint8Array(fs.readFileSync(apk)));
    });

    app.get('*', (c) => {
      if (/^\/(api|unduh|assets)\//.test(c.req.path)) return c.notFound();
      const h = HALAMAN[c.req.path === '/guru' ? 'guru' : c.req.path === '/pengurus' ? 'pengurus' : 'wali'];
      c.header('Cache-Control', 'no-cache');
      c.header('Vary', 'Accept-Encoding');
      c.header('Content-Type', 'text/html; charset=UTF-8');
      const terima = c.req.header('accept-encoding') ?? '';
      const kode = /\bbr\b/.test(terima) ? 'br' : /\bgzip\b/.test(terima) ? 'gzip' : null;
      if (!kode) return c.body(h.isi);
      c.header('Content-Encoding', kode);
      return c.body(new Uint8Array(h[kode]));
    });
  }

  serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    console.log(`Madin Al Wafa’ berjalan di http://localhost:${info.port} (${keterangan})`);
  });

  // Laporan harian guru (18:00 WIB) dan pengingat syahriah: diperiksa setiap menit.
  if (config.penjadwal) {
    const detak = () => detakJadwal(db).catch((e) => console.error('Penjadwal pesan:', e));
    setTimeout(detak, 15_000);
    setInterval(detak, 60_000).unref();
  }
}

// Berkas ini juga diimpor oleh server/demo.ts; jalankan langsung hanya bila menjadi titik masuk.
const titikMasuk = process.argv[1] && /server[\\/]index\.(ts|js)$/.test(process.argv[1]);
if (titikMasuk) {
  const db = bukaDb();
  if (!config.demo && ambilPengaturan(db).mode === 'demo') {
    console.error(
      `Basis data di ${config.dataDir} berisi data contoh dan tidak boleh dipakai untuk data sungguhan.\n` +
        'Arahkan DATA_DIR ke folder kosong untuk memulai data madrasah yang bersih, atau jalankan `npm run demo`.',
    );
    process.exit(1);
  }
  jalankan(db, config.produksi ? 'produksi' : 'pengembangan');
}
