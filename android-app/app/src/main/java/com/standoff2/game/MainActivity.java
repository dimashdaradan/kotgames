package com.standoff2.game;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Enumeration;

public class MainActivity extends Activity {

    private WebView webView;
    private LanServer lanServer;

    // ---------------- LAN discovery client (UDP broadcast) ----------------
    // scammers scan the LAN, results are pushed into the game UI as window.LAN_HOSTS
    private static final String DISC_REQ = "SO2DISCOVER";
    private volatile boolean discovering = true;

    private void startLanDiscovery() {
        Thread t = new Thread(new Runnable() {
            @Override public void run() {
                java.net.DatagramSocket udp = null;
                try {
                    udp = new java.net.DatagramSocket();
                    udp.setBroadcast(true);
                    udp.setSoTimeout(1500);
                    java.net.InetAddress bcast = java.net.InetAddress.getByName("255.255.255.255");
                    String myId = String.valueOf(android.os.Process.myPid());
                    while (discovering) {
                        try {
                            byte[] req = DISC_REQ.getBytes("UTF-8");
                            udp.send(new java.net.DatagramPacket(req, req.length, bcast, 8768));
                        } catch (Throwable se) { }
                        long deadline = System.currentTimeMillis() + 2000;
                        StringBuilder found = new StringBuilder("[");
                        boolean any = false;
                        while (System.currentTimeMillis() < deadline) {
                            byte[] buf = new byte[1024];
                            java.net.DatagramPacket pkt = new java.net.DatagramPacket(buf, buf.length);
                            try {
                                udp.receive(pkt);
                            } catch (java.net.SocketTimeoutException to) { break; }
                            String reply = new String(pkt.getData(), 0, pkt.getLength(), "UTF-8");
                            if (!reply.startsWith("SO2HERE|")) continue;
                            String[] parts = reply.split("\\|");
                            if (parts.length < 3) continue;
                            if (any) found.append(',');
                            any = true;
                            found.append("{\"host\":\"").append(parts[1].replace("\"", ""))
                                 .append("\",\"rooms\":\"").append(parts.length > 2 ? parts[2].replace("\\\"", "'").replace("\"", "") : "")
                                 .append("\"}");
                        }
                        final String jsList = found.append(']').toString();
                        if (webView != null) {
                            runOnUiThread(new Runnable() {
                                @Override public void run() {
                                    if (webView != null) {
                                        webView.evaluateJavascript("window.LAN_HOSTS=" + jsList + "; if(window.onLanHosts)window.onLanHosts();", null);
                                    }
                                }
                            });
                        }
                    }
                } catch (Throwable t) {
                    android.util.Log.w("LanDisc", "discovery client: " + t);
                } finally {
                    if (udp != null) udp.close();
                }
            }
        }, "LanDisc");
        t.setDaemon(true);
        t.start();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Start the embedded game server: the phone itself becomes http://<phone-ip>:8767
        // (serves the game to laptops in the browser channel and relays LAN multiplayer)
        lanServer = LanServer.getInstance(getAssets()); // process-based singleton server
        lanServer.start();
        startLanDiscovery();

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                // tell the game JS about the phone's own server address
                view.evaluateJavascript("window.APP_SELF_HOST='" + lanAddress() + ":8767';", null);
            }
        });
        webView.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        setContentView(webView);

        String url = "file:///android_asset/index.html";
        Intent intent = getIntent();
        Uri data = intent != null ? intent.getData() : null;
        if (data != null && "standoff2".equals(data.getScheme()) && data.getLastPathSegment() != null) {
            url += "#j=" + data.getLastPathSegment().toUpperCase();
        }
        webView.loadUrl(url);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        Uri data = intent != null ? intent.getData() : null;
        if (data != null && "standoff2".equals(data.getScheme()) && data.getLastPathSegment() != null) {
            webView.loadUrl("file:///android_asset/index.html#j="
                + data.getLastPathSegment().toUpperCase());
        }
    }

    private String lanAddress() {
        try {
            Enumeration<NetworkInterface> nis = NetworkInterface.getNetworkInterfaces();
            while (nis.hasMoreElements()) {
                NetworkInterface ni = nis.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                Enumeration<InetAddress> addrs = ni.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress a = addrs.nextElement();
                    if (!a.isLoopbackAddress() && a.getAddress().length == 4) {
                        return a.getHostAddress();
                    }
                }
            }
        } catch (Throwable ignored) {}
        return "127.0.0.1";
    }

    @Override
    protected void onDestroy() {
        if (lanServer != null && isFinishing()) lanServer.stop();   // keep serving across rotations
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
