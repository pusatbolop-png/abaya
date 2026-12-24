// Memasang aplikasi ke layar utama ponsel/laptop (PWA), dan memuat ulang bila versi baru sudah terbit.
import { useSyncExternalStore } from 'react';
import { PRATINJAU } from './pratinjau';

interface AjakanPasang extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let ajakan: AjakanPasang | null = null;
let terpasang = false;
const pendengar = new Set<() => void>();
const kabari = () => pendengar.forEach((f) => f());

export const berjalanTerpasang = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true || /MadinAndroid/.test(navigator.userAgent);

/** Dipanggil sekali di awal, karena peramban hanya menawarkan pemasangan satu kali saat halaman dimuat. */
export function siapkanPemasangan() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ajakan = e as AjakanPasang;
    kabari();
  });
  addEventListener('appinstalled', () => {
    ajakan = null;
    terpasang = true;
    kabari();
  });
  // Aplikasi diperbarui saat halaman lama masih terbuka: potongan kode lama sudah tidak ada, jadi muat ulang sekali.
  addEventListener('vite:preloadError', (e) => {
    try {
      const terakhir = Number(sessionStorage.getItem('madin:muat-ulang') ?? 0);
      if (Date.now() - terakhir < 30_000) return;
      sessionStorage.setItem('madin:muat-ulang', String(Date.now()));
    } catch {
      return;
    }
    e.preventDefault();
    location.reload();
  });
  // Pratinjau tertanam (artefak, berkas lokal) tidak punya manifes; versi demo di Firebase punya.
  const bisaDipasang = !PRATINJAU || !!document.querySelector('link[rel="manifest"]');
  if (import.meta.env.PROD && bisaDipasang && 'serviceWorker' in navigator && /^http/.test(location.protocol)) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
  }
}

export type CaraPasang = 'langsung' | 'iphone' | 'android' | 'dalam-aplikasi' | 'laptop';

function cara(): CaraPasang | null {
  // Perlu alamat https dan manifes; di pratinjau tertanam keduanya tidak tersedia.
  if (terpasang || berjalanTerpasang() || !isSecureContext || !document.querySelector('link[rel="manifest"]')) return null;
  if (ajakan) return 'langsung';
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|Instagram|Line\/|; wv\)/.test(ua)) return 'dalam-aplikasi';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(ua) ? 'android' : 'laptop';
}

export const useCaraPasang = () =>
  useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    cara,
    () => null,
  );

export async function tawarkanPasang() {
  const a = ajakan;
  if (!a) return;
  await a.prompt();
  await a.userChoice.catch(() => undefined);
  ajakan = null; // satu ajakan hanya bisa dipakai sekali
  kabari();
}

/** Arahkan manifes ke pintu yang sedang dipakai, agar aplikasi yang dipasang guru terbuka di ruang guru. */
export function manifesUntuk(pintu: 'wali' | 'guru' | 'pengurus') {
  const el = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const href = pintu === 'wali' ? '/manifest.webmanifest' : `/manifest-${pintu}.webmanifest`;
  if (el && !el.dataset.tetap && el.getAttribute('href') !== href) el.setAttribute('href', href);
}
