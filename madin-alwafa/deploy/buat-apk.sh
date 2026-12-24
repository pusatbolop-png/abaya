#!/usr/bin/env bash
# Membuat aplikasi Android (APK) Madin Al Wafa’, tanpa Android Studio.
#
#   bash deploy/buat-apk.sh https://madin.alwafa.sch.id     # aplikasi sungguhan: membuka server madrasah
#   bash deploy/buat-apk.sh demo                            # aplikasi contoh: berjalan tanpa server
#
# Hasil: dist/apk/*.apk. Butuh Java 17 (sudo apt install openjdk-17-jdk-headless), curl, unzip, dan zip.
# KUNCI TANDA TANGAN dibuat sekali di deploy/kunci/ (tidak masuk git). Simpan salinannya: tanpa kunci yang sama,
# pembaruan APK tidak bisa dipasang di atas versi lama.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

SASARAN="${1:-}"
VERSI="${VERSI:-$(date +%y%m%d%H)}"
SDK="${SDK:-$HOME/.cache/madin-android}"
KUNCI="${KUNCI:-deploy/kunci/madin-alwafa.p12}"

case "$SASARAN" in
  https://*) URL="${SASARAN%/}/"; NAMA=madin-alwafa; PAKET=id.alwafa.madin ;;
  # Aplikasi contoh punya identitas sendiri, sehingga bisa terpasang berdampingan dengan yang asli.
  demo) URL="file:///android_asset/index.html"; NAMA=madin-alwafa-demo; PAKET=id.alwafa.madin.demo ;;
  *) echo "Pakai: bash deploy/buat-apk.sh https://domain-madrasah   (atau: demo)"; exit 1 ;;
esac
[[ "$URL" =~ ^[A-Za-z0-9:/._-]+$ ]] || { echo "Alamat tidak valid: $URL"; exit 1; }
for alat in javac keytool curl unzip zip; do
  command -v "$alat" >/dev/null || { echo "Butuh '$alat'. Pasang: sudo apt install openjdk-17-jdk-headless curl unzip zip"; exit 1; }
done

KERJA=$(mktemp -d -t madin-apk.XXXXXX)
trap 'rm -rf "${KERJA:?}"' EXIT

unduh() { # keterangan, nama arsip, folder hasil
  if [ -d "$SDK/$3" ]; then return; fi
  echo "▶ Mengunduh $1 (sekali saja)"
  curl -fsSL "https://dl.google.com/android/repository/$2" -o "$KERJA/$2"
  unzip -q "$KERJA/$2" -d "$KERJA/$3"
  mkdir -p "$SDK"
  mv "$KERJA/$3" "$SDK/$3"
}
unduh "Android build-tools" build-tools_r35_linux.zip build-tools-35
unduh "Android platform" platform-35_r02.zip platform-35
BT=$(dirname "$(find "$SDK/build-tools-35" -name aapt2 -type f | head -1)")
JAR=$(find "$SDK/platform-35" -name android.jar -type f | head -1)
[ -x "$BT/aapt2" ] && [ -f "$JAR" ] || { echo "Alat Android di $SDK tidak lengkap. Hapus folder itu lalu coba lagi."; exit 1; }

echo "▶ Menyusun $NAMA → $URL"
cp -r android/res android/java "$KERJA/"
cp public/ikon-192.png "$KERJA/res/mipmap-xxhdpi/ikon.png"
cp android/ikon_depan.png "$KERJA/res/mipmap-xxhdpi/ikon_depan.png"
sed "s/package=\"id.alwafa.madin\"/package=\"$PAKET\"/; s/\${paket}/$PAKET/" android/AndroidManifest.xml > "$KERJA/AndroidManifest.xml"
ASET=()
if [ "$SASARAN" = demo ]; then
  [ -f dist/pratinjau/madin-alwafa-pratinjau.html ] || { echo "Jalankan dulu: npm run pratinjau"; exit 1; }
  sed -i 's/>Al Wafa’</>Al Wafa’ Demo</' "$KERJA/res/values/nilai.xml"
  mkdir "$KERJA/aset"
  cp dist/pratinjau/madin-alwafa-pratinjau.html "$KERJA/aset/index.html"
  ASET=(-A "$KERJA/aset")
fi
cat > "$KERJA/java/id/alwafa/madin/Alamat.java" <<JAVA
package id.alwafa.madin;

final class Alamat {
    static final String URL = "$URL";
    static final String VERSI = "$VERSI";
}
JAVA

"$BT/aapt2" compile --dir "$KERJA/res" -o "$KERJA/res.zip"
"$BT/aapt2" link -o "$KERJA/dasar.apk" -I "$JAR" --manifest "$KERJA/AndroidManifest.xml" --min-sdk-version 24 --target-sdk-version 35 \
  --version-code "$VERSI" --version-name "1.0.$VERSI" "${ASET[@]}" "$KERJA/res.zip"
mkdir "$KERJA/kelas" "$KERJA/dex"
javac -nowarn -Xlint:-options -source 11 -target 11 -classpath "$JAR" -d "$KERJA/kelas" "$KERJA"/java/id/alwafa/madin/*.java
find "$KERJA/kelas" -name '*.class' -print0 | xargs -0 "$BT/d8" --release --min-api 24 --lib "$JAR" --output "$KERJA/dex"
(cd "$KERJA/dex" && zip -q "$KERJA/dasar.apk" classes.dex)
"$BT/zipalign" -f 4 "$KERJA/dasar.apk" "$KERJA/rata.apk"

if [ ! -f "$KUNCI" ]; then
  echo "▶ Membuat kunci tanda tangan baru: $KUNCI"
  mkdir -p "$(dirname "$KUNCI")"
  chmod 700 "$(dirname "$KUNCI")"
  (umask 077 && head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$KUNCI.sandi")
  keytool -genkeypair -storetype PKCS12 -keystore "$KUNCI" -storepass:file "$KUNCI.sandi" -alias madin -keyalg RSA -keysize 3072 \
    -validity 12000 -dname "CN=Madin Al Wafa, L=Bangil, C=ID"
  chmod 600 "$KUNCI"
fi
mkdir -p dist/apk
"$BT/apksigner" sign --v4-signing-enabled false --ks "$KUNCI" --ks-pass "file:$KUNCI.sandi" --out "dist/apk/$NAMA.apk" "$KERJA/rata.apk"
"$BT/apksigner" verify "dist/apk/$NAMA.apk"

echo "✓ dist/apk/$NAMA.apk ($(du -h "dist/apk/$NAMA.apk" | cut -f1))"
if [ "$SASARAN" != demo ]; then
  echo "  Taruh di server agar bisa diunduh: sudo cp dist/apk/$NAMA.apk /var/lib/madin-alwafa/madin-alwafa.apk"
  echo "  Alamat unduhan: ${URL}unduh/madin-alwafa.apk"
fi
echo "  PENTING: simpan salinan folder $(dirname "$KUNCI") di tempat aman."
