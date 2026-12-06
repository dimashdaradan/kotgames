package com.blockblast.app;

import android.app.Activity;
import android.net.wifi.WifiManager;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Native LAN multiplayer for Block Blast:
 *  - hosting: UDP broadcast advertisement (port 47478) + TCP server (port 47477)
 *  - joining: UDP listen for advertisements + TCP client
 *  - messages: newline-delimited JSON over the TCP socket
 * All events are delivered to JS via window.bbNetEvent(json).
 */
public class LanService {

    private static final String TAG = "BlockBlastNet";
    private static final int TCP_PORT = 47477;
    private static final int UDP_PORT = 47478;
    private static final long HOST_ADV_INTERVAL_MS = 1000;
    private static final long HOST_TTL_MS = 4000;

    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());

    private WifiManager.MulticastLock multicastLock;

    private volatile boolean hosting = false;
    private volatile boolean discovering = false;
    private volatile boolean running = true;

    private volatile String displayName = "Игрок";

    /* active TCP connection (either side) */
    private volatile Socket sock;
    private volatile BufferedWriter sockOut;
    private volatile ServerSocket serverSocket;
    private Thread hostAdvThread, discoverThread, acceptThread, readerThread;

    /* discovered hosts: ip -> {name, port, lastSeen} */
    private final Map<String, HostInfo> hosts = new LinkedHashMap<>();

    private static class HostInfo {
        String name;
        String ip;
        int port;
        long lastSeen;
    }

    public LanService(Activity activity) {
        this.activity = activity;
        acquireMulticastLock();
    }

    private void acquireMulticastLock() {
        try {
            WifiManager wm = (WifiManager) activity.getApplicationContext()
                .getSystemService(android.content.Context.WIFI_SERVICE);
            if (wm != null) {
                multicastLock = wm.createMulticastLock("blockblast");
                multicastLock.setReferenceCounted(false);
                multicastLock.acquire();
            }
        } catch (Exception e) {
            Log.w(TAG, "multicast lock failed: " + e);
        }
    }

    /* ---------------- JS events ---------------- */

    private void emit(JSONObject ev) {
        final String json = ev.toString();
        Log.d(TAG, "emit->JS: " + json);
        main.post(() -> {
            if (webView() == null) { Log.d(TAG, "emit skipped: no webview"); return; }
            webView().evaluateJavascript("bbNetEvent(" + org.json.JSONObject.quote(json) + ")", null);
        });
    }

    private android.webkit.WebView webView() {
        if (activity instanceof MainActivity) {
            return ((MainActivity) activity).webView;
        }
        return null;
    }

    private void emitEvent(String type) {
        try { emit(new JSONObject().put("ev", type)); } catch (Exception ignored) {}
    }

    private void emitError(String msg) {
        try { emit(new JSONObject().put("ev", "error").put("message", msg)); } catch (Exception ignored) {}
    }

    private void emitDiscovered() {
        try {
            JSONArray arr = new JSONArray();
            long now = System.currentTimeMillis();
            synchronized (hosts) {
                Iterator<Map.Entry<String, HostInfo>> it = hosts.entrySet().iterator();
                while (it.hasNext()) {
                    HostInfo h = it.next().getValue();
                    if (now - h.lastSeen > HOST_TTL_MS) { it.remove(); continue; }
                    JSONObject o = new JSONObject();
                    o.put("name", h.name);
                    o.put("ip", h.ip);
                    o.put("port", h.port);
                    arr.put(o);
                }
            }
            JSONObject ev = new JSONObject().put("ev", "discovered").put("hosts", arr);
            emit(ev);
        } catch (Exception ignored) {}
    }

    /* ---------------- hosting ---------------- */

    public synchronized void startHost(final String name) {
        stopAll(); // clean slate
        displayName = (name == null || name.isEmpty()) ? "Игрок" : name;
        hosting = true;

        /* UDP advertisement broadcaster */
        hostAdvThread = new Thread(() -> {
            DatagramSocket ds = null;
            try {
                ds = new DatagramSocket();
                ds.setBroadcast(true);
                while (running && hosting && sock == null) {
                    try {
                        JSONObject adv = new JSONObject()
                            .put("t", "bb_adv")
                            .put("name", displayName)
                            .put("port", TCP_PORT);
                        byte[] data = adv.toString().getBytes("UTF-8");
                        ds.send(new DatagramPacket(data, data.length,
                            InetAddress.getByName("255.255.255.255"), UDP_PORT));
                    } catch (Exception e) {
                        Log.d(TAG, "adv: " + e);
                    }
                    Thread.sleep(HOST_ADV_INTERVAL_MS);
                }
            } catch (Exception e) {
                Log.d(TAG, "adv thread: " + e);
            } finally {
                if (ds != null) ds.close();
            }
        }, "bb-host-adv");
        hostAdvThread.start();

        /* TCP server: accept ONE opponent */
        acceptThread = new Thread(() -> {
            ServerSocket ss = null;
            try {
                ss = new ServerSocket(TCP_PORT);
                ss.setReuseAddress(true);
                synchronized (this) { serverSocket = ss; }
                while (running && hosting && sock == null) {
                    Socket client = ss.accept();
                    if (sock != null) { try { client.close(); } catch (Exception ignored) {} continue; }
                    synchronized (this) {
                        sock = client;
                        sockOut = new BufferedWriter(new OutputStreamWriter(client.getOutputStream(), "UTF-8"));
                    }
                    hosting = false; // stop advertising
                    startReader(client);
                    try {
                        emit(new JSONObject().put("ev", "connected")
                            .put("role", "host").put("peer", displayName));
                    } catch (Exception ignored) {}
                }
            } catch (Exception e) {
                if (running && hosting) emitError("Не удалось открыть порт: " + e);
            } finally {
                try { if (ss != null) ss.close(); } catch (Exception ignored) {}
                synchronized (this) { serverSocket = null; }
            }
        }, "bb-accept");
        acceptThread.start();

        Log.i(TAG, "hosting as " + displayName);
        emitEvent("host_started");
    }

    /* ---------------- discovery ---------------- */

    public synchronized void startDiscovery() {
        if (discovering) return;
        discovering = true;
        discoverThread = new Thread(() -> {
            DatagramSocket ds = null;
            byte[] buf = new byte[2048];
            try {
                ds = new DatagramSocket(null);
                ds.setReuseAddress(true);
                ds.bind(new InetSocketAddress(UDP_PORT));
                ds.setBroadcast(true);
                ds.setSoTimeout(1500);
                while (running && discovering) {
                    try {
                        DatagramPacket p = new DatagramPacket(buf, buf.length);
                        ds.receive(p);
                        String s = new String(p.getData(), p.getOffset(), p.getLength(), "UTF-8");
                        JSONObject o = new JSONObject(s);
                        if (!"bb_adv".equals(o.optString("t"))) continue;
                        String ip = p.getAddress().getHostAddress();
                        synchronized (hosts) {
                            HostInfo h = hosts.get(ip);
                            if (h == null) {
                                h = new HostInfo();
                                h.ip = ip;
                                h.name = o.optString("name", "Игрок");
                                h.port = o.optInt("port", TCP_PORT);
                                hosts.put(ip, h);
                                Log.i(TAG, "discovered host: " + h.name + " @" + ip);
                            }
                            h.lastSeen = System.currentTimeMillis();
                        }
                        emitDiscovered();
                    } catch (java.net.SocketTimeoutException te) {
                        emitDiscovered(); // refresh TTL list
                    } catch (Exception ignored) {}
                }
            } catch (Exception e) {
                Log.d(TAG, "discovery: " + e);
            } finally {
                if (ds != null) ds.close();
            }
        }, "bb-discover");
        discoverThread.start();
        emitDiscovered();
    }

    public synchronized void stopDiscovery() {
        discovering = false;
        synchronized (hosts) { hosts.clear(); }
        emitDiscovered();
    }

    /* ---------------- client connect ---------------- */

    public synchronized void connect(final String ip, final int port, final String name) {
        stopAll();
        displayName = (name == null || name.isEmpty()) ? "Игрок" : name;
        new Thread(() -> {
            try {
                Socket s = new Socket();
                s.connect(new InetSocketAddress(ip, port <= 0 ? TCP_PORT : port), 5000);
                synchronized (this) {
                    sock = s;
                    sockOut = new BufferedWriter(new OutputStreamWriter(s.getOutputStream(), "UTF-8"));
                }
                startReader(s);
                try {
                    emit(new JSONObject().put("ev", "connected").put("role", "client").put("peer", ip));
                } catch (Exception ignored) {}
            } catch (Exception e) {
                emitError("Не удалось подключиться: " + e);
            }
        }, "bb-connect").start();
    }

    /* ---------------- messaging ---------------- */

    private void startReader(final Socket s) {
        readerThread = new Thread(() -> {
            try {
                BufferedReader in = new BufferedReader(new InputStreamReader(s.getInputStream(), "UTF-8"));
                String line;
                while (running && (line = in.readLine()) != null) {
                    if (line.isEmpty()) continue;
                    Log.d(TAG, "recv: " + line);
                    try {
                        JSONObject ev = new JSONObject()
                            .put("ev", "message")
                            .put("data", new JSONObject(line));
                        emit(ev);
                    } catch (Exception e) {
                        Log.d(TAG, "bad line: " + line);
                    }
                }
            } catch (Exception e) {
                Log.d(TAG, "reader: " + e);
            } finally {
                onDisconnected();
            }
        }, "bb-reader");
        readerThread.start();
    }

    public void send(final String json) {
        final BufferedWriter out = sockOut;
        Log.d(TAG, "send: " + (out == null ? "NO CONNECTION" : json));
        if (out == null) return;
        new Thread(() -> {
            try {
                synchronized (out) {
                    out.write(json);
                    out.write("\n");
                    out.flush();
                }
            } catch (Exception e) {
                Log.d(TAG, "send: " + e);
            }
        }, "bb-send").start();
    }

    private void onDisconnected() {
        closeSocket();
        if (running) {
            try {
                emit(new JSONObject().put("ev", "disconnected").put("message", "Соперник отключился"));
            } catch (Exception ignored) {}
        }
    }

    private void closeSocket() {
        try { if (sock != null) sock.close(); } catch (Exception ignored) {}
        sock = null;
        sockOut = null;
    }

    /* ---------------- lifecycle ---------------- */

    public synchronized void stopAll() {
        hosting = false;
        discovering = false;
        closeSocket();
        closeServer();
        interruptThreads();
        synchronized (hosts) { hosts.clear(); }
    }

    private void closeServer() {
        try { if (serverSocket != null) serverSocket.close(); } catch (Exception ignored) {}
        serverSocket = null;
    }

    private void interruptThreads() {
        Thread[] ts = { hostAdvThread, acceptThread, discoverThread, readerThread };
        for (Thread t : ts) if (t != null && t.isAlive()) t.interrupt();
    }

    public void shutdown() {
        running = false;
        stopAll();
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
    }
}
