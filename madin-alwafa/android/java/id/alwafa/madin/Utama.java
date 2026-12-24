package id.alwafa.madin;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.File;

/**
 * Aplikasi Android Madin Al Wafa’: menampilkan aplikasi web madrasah dalam jendela sendiri. Alamat.URL diisi oleh
 * deploy/buat-apk.sh saat APK dibuat.
 */
public class Utama extends Activity {
    private static final int PILIH_BERKAS = 7;
    private static final int TOSCA = Color.rgb(5, 43, 45);
    private static final String GALAT =
            "<meta name=viewport content='width=device-width'><body style='margin:0;height:100vh;display:grid;place-content:center;"
                    + "gap:14px;text-align:center;padding:24px;box-sizing:border-box;background:#052b2d;color:#e6f3f0;font:16px/1.5 sans-serif'>"
                    + "<b style='font-size:20px'>Tidak bisa terhubung</b>Periksa koneksi internet Anda, lalu coba lagi."
                    + "<a href='madin:ulang' style='justify-self:center;background:#cfab6e;color:#1d1609;padding:12px 22px;"
                    + "border-radius:12px;font-weight:700;text-decoration:none'>Coba lagi</a>";

    private WebView web;
    private ValueCallback<Uri[]> tujuan;
    private Uri fotoKamera;
    private String terakhir = Alamat.URL;

    @Override
    protected void onCreate(Bundle simpanan) {
        super.onCreate(simpanan);
        web = new WebView(this);
        web.setBackgroundColor(TOSCA);
        FrameLayout bingkai = new FrameLayout(this);
        bingkai.setBackgroundColor(TOSCA);
        bingkai.addView(web);
        // Android 15 ke atas menggambar sampai ke balik bilah sistem; beri jarak agar isi dan papan ketik tidak tertutup.
        if (Build.VERSION.SDK_INT >= 30) {
            bingkai.setOnApplyWindowInsetsListener(
                    (v, sisi) -> {
                        android.graphics.Insets i =
                                sisi.getInsets(
                                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                        v.setPadding(i.left, i.top, i.right, i.bottom);
                        return WindowInsets.CONSUMED;
                    });
            getWindow().setDecorFitsSystemWindows(false);
        }
        setContentView(bingkai);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(Alamat.URL.startsWith("file:"));
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " MadinAndroid/" + Alamat.VERSI);

        web.addJavascriptInterface(new Cetak(), "MadinAndroid");
        web.setWebViewClient(new Klien());
        web.setWebChromeClient(new Jendela());
        if (simpanan == null || web.restoreState(simpanan) == null) web.loadUrl(Alamat.URL);
    }

    private static boolean milikSendiri(Uri u) {
        Uri a = Uri.parse(Alamat.URL);
        return String.valueOf(a.getScheme()).equals(u.getScheme()) && String.valueOf(a.getAuthority()).equals(String.valueOf(u.getAuthority()));
    }

    private class Klien extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("madin".equals(u.getScheme())) {
                v.loadUrl(terakhir);
                return true;
            }
            if (milikSendiri(u)) return false;
            bukaLuar(u);
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            // window.print() tidak ada di WebView: sambungkan ke layanan cetak Android (termasuk "Simpan sebagai PDF").
            if (milikSendiri(Uri.parse(url))) v.evaluateJavascript("window.print=function(){MadinAndroid.cetak()}", null);
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame()) return;
            if (milikSendiri(r.getUrl())) terakhir = r.getUrl().toString();
            v.loadDataWithBaseURL(null, GALAT, "text/html", "UTF-8", null);
        }
    }

    /** Tautan luar (WhatsApp, situs lain) dibuka di aplikasinya masing-masing, hanya lewat skema yang dikenal. */
    private void bukaLuar(Uri u) {
        if (!String.valueOf(u.getScheme()).matches("https?|whatsapp|tel|mailto")) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Tidak ada aplikasi untuk membuka tautan ini.", Toast.LENGTH_LONG).show();
        }
    }

    private class Jendela extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> balas, FileChooserParams p) {
            if (tujuan != null) tujuan.onReceiveValue(null);
            tujuan = balas;
            fotoKamera = null;
            Intent galeri = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
            if (p.isCaptureEnabled() && bukaKamera()) return true;
            try {
                startActivityForResult(galeri, PILIH_BERKAS);
                return true;
            } catch (ActivityNotFoundException e) {
                tujuan = null;
                return false;
            }
        }
    }

    private boolean bukaKamera() {
        File f = BerkasFoto.berkas(this);
        if (f.exists() && !f.delete()) return false;
        Uri u = Uri.parse("content://" + getPackageName() + ".foto/foto.jpg");
        Intent i =
                new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                        .putExtra(MediaStore.EXTRA_OUTPUT, u)
                        .putExtra("android.intent.extras.CAMERA_FACING", 1)
                        .putExtra("android.intent.extra.USE_FRONT_CAMERA", true)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("", u));
        try {
            startActivityForResult(i, PILIH_BERKAS);
            fotoKamera = u;
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    @Override
    protected void onActivityResult(int kode, int hasil, Intent data) {
        if (kode != PILIH_BERKAS || tujuan == null) return;
        Uri[] pilihan = null;
        if (hasil == RESULT_OK) {
            if (fotoKamera != null && BerkasFoto.berkas(this).length() > 0) pilihan = new Uri[] {fotoKamera};
            else if (data != null && data.getData() != null) pilihan = new Uri[] {data.getData()};
        }
        tujuan.onReceiveValue(pilihan);
        tujuan = null;
        fotoKamera = null;
    }

    private class Cetak {
        @JavascriptInterface
        public void cetak() {
            runOnUiThread(
                    () -> {
                        PrintManager m = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        PrintAttributes a = new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build();
                        m.print("Madin Al Wafa", web.createPrintDocumentAdapter("Madin Al Wafa"), a);
                    });
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        web.saveState(b);
    }

    @Override
    protected void onPause() {
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
