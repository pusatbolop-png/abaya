// Mengunci jam uji pada hari belajar biasa (Kamis, 12 November 2026, 17.30 WIB), agar hasil uji tidak bergantung tanggal
// dijalankan. Dipakai di server lewat NODE_OPTIONS=--import, dan di peramban lewat addInitScript(geserJam, WAKTU_UJI).
export const WAKTU_UJI = process.env.WAKTU_UJI ?? '2026-11-12T10:30:00Z';

export function geserJam(waktu) {
  const Asli = Date;
  const geser = Asli.parse(waktu) - Asli.now();
  globalThis.Date = class extends Asli {
    constructor(...a) {
      if (a.length) super(...a);
      else super(Asli.now() + geser);
    }
    static now() {
      return Asli.now() + geser;
    }
  };
}

if (process.env.GESER_JAM === '1') geserJam(WAKTU_UJI);
