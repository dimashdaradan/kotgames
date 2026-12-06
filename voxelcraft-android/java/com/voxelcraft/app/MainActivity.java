package com.voxelcraft.app;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.view.WindowManager;

/**
 * Block Blast — autonomous WebView shell.
 * The whole game ships as local assets (no server needed).
 * LAN multiplayer (UDP discovery + TCP) is provided natively
 * by LanService and exposed to JS as window.BlockBlastBridge.
 */
public class MainActivity extends Activity {

    /* package-private: LanService posts events through it */
    WebView webView;
    private LanService lan;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        webView = new WebView(this);
        setContentView(webView);
        // allow JS inspection / automated testing via chrome devtools (adb)
        WebView.setWebContentsDebuggingEnabled(true);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                android.util.Log.d("BlockBlastJS", "[" + m.messageLevel() + "] " + m.message());
                return true;
            }
        });

        lan = new LanService(this);
        webView.addJavascriptInterface(new Bridge(), "BlockBlastBridge");

        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onDestroy() {
        if (lan != null) lan.stopAll();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        // ask the web UI first; exit only when it can't handle it
        webView.evaluateJavascript(
            "window.__onAndroidBack ? String(window.__onAndroidBack()) : 'false'",
            (result) -> {
                if (!"\"true\"".equals(result)) runOnUiThread(this::finish);
            });
    }

    /** JS bridge: window.BlockBlastBridge */
    private class Bridge {
        @JavascriptInterface
        public void exit() {
            runOnUiThread(() -> finish());
        }

        @JavascriptInterface
        public void startHost(final String name) {
            lan.startHost(name);
        }

        @JavascriptInterface
        public void startDiscovery() {
            lan.startDiscovery();
        }

        @JavascriptInterface
        public void stopDiscovery() {
            lan.stopDiscovery();
        }

        @JavascriptInterface
        public void connect(final String ip, final int port, final String name) {
            lan.connect(ip, port, name);
        }

        @JavascriptInterface
        public void send(final String json) {
            lan.send(json);
        }

        @JavascriptInterface
        public void stopAll() {
            lan.stopAll();
        }
    }
}
