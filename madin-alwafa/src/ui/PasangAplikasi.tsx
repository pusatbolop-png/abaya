import { useEffect, useState } from 'react';
import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import { tawarkanPasang, useCaraPasang, type CaraPasang } from '../lib/pasang';
import { Modal } from './dasar';

/** Tombol "Unduh aplikasi": langsung memasang bila peramban mendukung, selain itu menampilkan langkahnya. */
export function PasangAplikasi({ className = 'tombol', ringkas }: { className?: string; ringkas?: boolean }) {
  const cara = useCaraPasang();
  const [panduan, setPanduan] = useState<CaraPasang | null>(null);
  if (!cara && !panduan) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => (cara === 'langsung' ? tawarkanPasang() : setPanduan(cara))}>
        {ringkas ? (
          <span className="stat__ikon">
            <Download />
          </span>
        ) : (
          <Download />
        )}
        {ringkas ? 'Unduh aplikasi' : <span>Unduh aplikasi</span>}
      </button>
      {panduan && <Panduan cara={panduan} tutup={() => setPanduan(null)} />}
    </>
  );
}

function Panduan({ cara, tutup }: { cara: CaraPasang; tutup: () => void }) {
  const [apk, setApk] = useState(false);
  const android = cara === 'android' || cara === 'dalam-aplikasi';
  useEffect(() => {
    if (!android) return;
    fetch('/unduh/madin-alwafa.apk', { method: 'HEAD' })
      .then((r) => setApk(r.ok && (r.headers.get('content-type') ?? '').includes('android')))
      .catch(() => undefined);
  }, [android]);
  return (
    <Modal judul="Unduh aplikasi" sub="Aplikasi akan muncul di layar utama seperti aplikasi lain, dengan ukuran kurang dari 1 MB." tutup={tutup}>
      <ol className="langkah-pasang">
        {cara === 'iphone' && (
          <>
            <li>Buka halaman ini di <b>Safari</b>.</li>
            <li>
              Ketuk tombol <b>Bagikan</b> <Share aria-hidden /> di bawah layar.
            </li>
            <li>
              Pilih <b>Tambahkan ke Layar Utama</b> <SquarePlus aria-hidden />, lalu ketuk <b>Tambah</b>.
            </li>
          </>
        )}
        {cara === 'dalam-aplikasi' && <li>Halaman ini terbuka di dalam aplikasi lain. Ketuk menu di pojok atas, lalu pilih <b>Buka di Chrome</b>.</li>}
        {android && (
          <>
            <li>
              Di <b>Chrome</b>, ketuk menu <EllipsisVertical aria-hidden /> di kanan atas.
            </li>
            <li>
              Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>, lalu ketuk <b>Instal</b>.
            </li>
          </>
        )}
        {cara === 'laptop' && (
          <li>
            Di <b>Chrome</b> atau <b>Edge</b>, klik ikon <Download aria-hidden /> di ujung kanan kolom alamat, lalu pilih <b>Instal</b>.
          </li>
        )}
      </ol>
      {apk && (
        <a className="tombol tombol--utama tombol--penuh" href="/unduh/madin-alwafa.apk" download>
          <Download /> Unduh berkas APK (Android)
        </a>
      )}
    </Modal>
  );
}
