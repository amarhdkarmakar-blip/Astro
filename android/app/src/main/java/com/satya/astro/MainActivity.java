package com.satya.astro;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Offline native host for the Satya web assets bundled in the APK.
 *
 * Assets are served through WebViewAssetLoader on https://appassets.androidplatform.net
 * instead of file://, which gives the WebView a real origin: localStorage, the service
 * worker and relative URLs all behave exactly as they do in a browser.
 *
 * No INTERNET permission is declared, so the app physically cannot send birth data anywhere.
 */
public class MainActivity extends Activity {

    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int REQUEST_WRITE_DOWNLOADS = 41;
    private WebView web;
    private String pendingFilename;
    private String pendingContent;
    private String pendingMime;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);       // Prediction Ledger lives here
        s.setAllowFileAccess(false);        // not needed with the asset loader
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new ExportBridge(), "SatyaNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Everything is local; never navigate away from the bundled app.
                return !request.getUrl().toString().startsWith(ORIGIN);
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.loadUrl(ORIGIN + "/assets/index.html");
    }

    /** Back closes an open sheet first, then leaves the app. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript(
                "(function(){var s=document.getElementById('sheet');" +
                "return (s && !s.classList.contains('hidden')) ? 'open' : 'closed';})()",
                value -> {
                    if (value != null && value.contains("open")) {
                        web.evaluateJavascript(
                                "(function(){var s=document.getElementById('sheet');" +
                                "if(s){s.classList.add('hidden');s.innerHTML='';}})()", null);
                    } else {
                        finish();
                    }
                });
    }

    /** Lets the in-app exports write to Downloads through a native bridge. */
    private class ExportBridge {
        @JavascriptInterface
        public void saveJson(String filename, String content) {
            saveText(filename, content, "application/json");
        }

        /** Text export with an explicit extension — used for the PDF-ready kundli page. */
        @JavascriptInterface
        public void saveText(String filename, String content, String mime) {
            // Before Android 10, writing to the public Downloads directory is a
            // dangerous-permission operation. The manifest alone is not enough:
            // ask at runtime, then resume the exact export after the result.
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                    && MainActivity.this.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                pendingFilename = filename;
                pendingContent = content;
                pendingMime = mime;
                runOnUiThread(() -> MainActivity.this.requestPermissions(
                        new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQUEST_WRITE_DOWNLOADS));
                return;
            }
            MainActivity.this.saveTextNow(filename, content, mime);
        }
    }

    private void saveTextNow(String filename, String content, String mime) {
        try {
            String safeName = (filename == null || filename.trim().isEmpty())
                    ? "satya-export.txt" : filename.replaceAll("[^A-Za-z0-9._-]", "_");
            String type = (mime == null || mime.isEmpty()) ? "text/plain" : mime;
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, type);
                values.put(MediaStore.Downloads.RELATIVE_PATH,
                        Environment.DIRECTORY_DOWNLOADS + File.separator + "Satya");
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IllegalStateException("Could not create download entry");
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out == null) throw new IllegalStateException("Could not open download file");
                    out.write(bytes);
                }
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Downloads folder unavailable");
                try (FileOutputStream out = new FileOutputStream(new File(dir, safeName))) {
                    out.write(bytes);
                }
            }
            runOnUiThread(() -> Toast.makeText(MainActivity.this,
                    "Saved to Downloads/Satya: " + safeName, Toast.LENGTH_SHORT).show());
        } catch (Exception e) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this,
                    "Export failed: " + e.getMessage(), Toast.LENGTH_LONG).show());
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQUEST_WRITE_DOWNLOADS) return;

        String filename = pendingFilename;
        String content = pendingContent;
        String mime = pendingMime;
        pendingFilename = null;
        pendingContent = null;
        pendingMime = null;
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            saveTextNow(filename, content, mime);
        } else {
            Toast.makeText(this, "Storage permission is needed to export to Downloads",
                    Toast.LENGTH_LONG).show();
        }
    }
}
