package com.standoff2.game;

import android.content.res.AssetManager;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * STANDOFF 2 game server embedded in the Android app.
 * Serves the game files AND relays LAN multiplayer (WebSocket).
 * This is a Java port of server.rb — the phone itself becomes
 * http://<phone-ip>:8767 and laptops join in a browser. No PC needed.
 */
public class LanServer {

    private static final String TAG = "LanSrv";
    private static final int PORT = 8767;
    private static final String WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    private static final double MAX_MOVE_SPEED = 16.0;

    private volatile boolean running = false;
    private ServerSocket serverSocket;

    private final ConcurrentHashMap<Socket, Member> members = new ConcurrentHashMap<>();

    public static class Member {
        String id = "";
        String name = "";
        String room = "";
        String map = "sandstone";
        double lx = Double.NaN;
        double lz = Double.NaN;
        double lt = 0;
        int violations = 0;
        long lastSeen = System.currentTimeMillis();
        volatile StringBuilder frameBuf = new StringBuilder();
    }

    public LanServer() { this(null); }

    public void start() {
        if (running) {
            Log.i(TAG, "embedded server already running on port " + PORT + " — reusing it");
            return;
        }
        running = true;
        Thread accept = new Thread(this::acceptLoop, "LanSrv-accept");
        accept.setDaemon(true);
        accept.start();
        Thread sweep = new Thread(this::sweepLoop, "LanSrv-sweep");
        sweep.setDaemon(true);
        sweep.start();
        startDiscoveryResponder();
        Log.i(TAG, "embedded LAN server starting on port " + PORT);
    }

    public void stop() {
        running = false;
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) {}
        for (Socket s : members.keySet().toArray(new Socket[0])) close(s);
        members.clear();
    }

    // ---------------- connection entry ----------------
    private void handleConnection(Socket socket) {
        try {
            StringBuilder head = new StringBuilder();
            while (running) {
                int b = socket.getInputStream().read();
                if (b < 0) { close(socket); return; }
                head.append((char) b);
                if (head.length() >= 4
                    && head.charAt(head.length() - 4) == '\r'
                    && head.charAt(head.length() - 3) == '\n'
                    && head.charAt(head.length() - 2) == '\r'
                    && head.charAt(head.length() - 1) == '\n') break;
                if (head.length() > 16384) { close(socket); return; }
            }
            String req = head.toString();
            boolean isWs = req.regionMatches(true, 0, "GET /ws", 0, 7)
                && req.toLowerCase().contains("upgrade: websocket");
            if (isWs) {
                if (!wsHandshake(socket, req)) { close(socket); return; }
                Member me = new Member();
                me.id = "";
                me.lastSeen = System.currentTimeMillis();
                members.put(socket, me);
                Log.i(TAG, "ws client connected (in rooms: " + members.size() + ")");
                wsLoop(socket, me);
            } else {
                serveHttp(socket, req);
                close(socket);
            }
        } catch (Throwable t) {
            Log.w(TAG, "conn: " + t);
            close(socket);
        }
    }

    private void acceptLoop() {
        // bind with retries a quick activity restart can race the OS releasing the port
        boolean bound = false;
        int attempt = 0;
        while (running && !bound && attempt < 10) {
            try {
                serverSocket = new ServerSocket();
                serverSocket.setReuseAddress(true);
                serverSocket.bind(new java.net.InetSocketAddress(8767));
                bound = true;
            } catch (IOException e) {
                attempt++;
                Log.w(TAG, "bind attempt " + attempt + " failed: " + e.getMessage());
                try { Thread.sleep(600); } catch (InterruptedException ie) { return; }
            }
        }
        if (!bound) {
            Log.e(TAG, "bind permanently failed");
            running = false;
            return;
        }
        while (running) {
            try {
                final Socket socket = serverSocket.accept();
                socket.setTcpNoDelay(true);
                Thread t = new Thread(new Runnable() {
                    @Override public void run() { handleConnection(socket); }
                });
                t.setDaemon(true);
                t.start();
            } catch (IOException e) {
                if (running) Log.w(TAG, "accept: " + e.getMessage());
            }
        }
    }

    // ---------------- HTTP: serve game files from assets ----------------
    private String contentType(String ext) {
        switch (ext) {
            case ".html": return "text/html; charset=utf-8";
            case ".js": return "application/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".png": return "image/png";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".svg": return "image/svg+xml";
            case ".json": return "application/json";
            default: return "application/octet-stream";
        }
    }

    private void serveHttp(Socket socket, String request) throws IOException {
        String path = request.split(" ")[1];
        int q = path.indexOf('?');
        if (q >= 0) path = path.substring(0, q);
        if (path.equals("/")) path = "/index.html";
        while (path.startsWith("/")) path = path.substring(1);
        byte[] body = null;
        try {
            InputStream is = assets.open(path);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] chunk = new byte[65536];
            int n;
            while ((n = is.read(chunk)) > 0) bos.write(chunk, 0, n);
            is.close();
            bos.close();
            body = bos.toByteArray();
        } catch (IOException missing) {
            body = "Not found".getBytes(StandardCharsets.UTF_8);
            OutputStream out = socket.getOutputStream();
            out.write("HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.UTF_8));
            out.write(body);
            out.flush();
            return;
        }
        String ext = "";
        int dot = path.lastIndexOf('.');
        if (dot >= 0) ext = path.substring(dot).toLowerCase();
        OutputStream out = socket.getOutputStream();
        out.write(("HTTP/1.1 200 OK\r\nContent-Type: " + contentType(ext)
            + "\r\nContent-Length: " + body.length
            + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(body);
        out.flush();
    }

    // ---------------- WebSocket (RFC 6455 minimal) ----------------
    private boolean wsHandshake(Socket socket, String request) {
        try {
            String key = null;
            for (String line : request.split("\r\n")) {
                String lower = line.toLowerCase();
                if (lower.startsWith("sec-websocket-key:")) {
                    key = line.substring(line.indexOf(':') + 1).trim();
                    break;
                }
            }
            if (key == null) return false;
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] acc = md.digest((key + WS_GUID).getBytes(StandardCharsets.UTF_8));
            String accept = Base64.getEncoder().encodeToString(acc);
            String resp = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n";
            socket.getOutputStream().write(resp.getBytes(StandardCharsets.UTF_8));
            socket.getOutputStream().flush();
            return true;
        } catch (Throwable t) {
            Log.w(TAG, "handshake: " + t);
            return false;
        }
    }

    private synchronized boolean wsSend(Socket socket, int op, String text) {
        try {
            if (socket.isClosed()) return false;
            byte[] payload = text.getBytes(StandardCharsets.UTF_8);
            int len = payload.length;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            out.write(op | 0x80); // FIN
            if (len < 126) {
                out.write(len);
            } else if (len < 65536) {
                out.write(126);
                out.write((len >> 8) & 0xFF);
                out.write(len & 0xFF);
            } else {
                out.write(127);
                for (int i = 7; i >= 0; i--) out.write((len >> (8 * i)) & 0xFF);
            }
            out.write(payload);
            OutputStream os = socket.getOutputStream();
            os.write(out.toByteArray());
            os.flush();
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    // one complete frame: [opcode, payload], null when incomplete
    private Object[] parseFrame(StringBuilder buf) {
        if (buf.length() < 2) return null;
        int b0 = buf.charAt(0) & 0xFF;
        int b1 = buf.charAt(1) & 0xFF;
        int op = b0 & 0x0F;
        boolean masked = (b1 & 0x80) != 0;
        int len = b1 & 0x7F;
        int offset = 2;
        if (len == 126) {
            if (buf.length() < 4) return null;
            len = ((buf.charAt(2) & 0xFF) << 8) | (buf.charAt(3) & 0xFF);
            offset = 4;
        } else if (len == 127) {
            if (buf.length() < 10) return null;
            long l = 0;
            for (int i = 2; i < 10; i++) l = (l << 8) | (buf.charAt(i) & 0xFF);
            len = (int) Math.min(l, 1048576);
            offset = 10;
        }
        int maskLen = masked ? 4 : 0;
        int total = offset + maskLen + len;
        if (buf.length() < total) return null;
        char[] payload = new char[len];
        if (masked) {
            int k0 = buf.charAt(offset) & 0xFF;
            int k1 = buf.charAt(offset + 1) & 0xFF;
            int k2 = buf.charAt(offset + 2) & 0xFF;
            int k3 = buf.charAt(offset + 3) & 0xFF;
            for (int i = 0; i < len; i++) {
                int key = new int[]{k0, k1, k2, k3}[i % 4];
                payload[i] = (char) ((buf.charAt(offset + 4 + i) & 0xFF) ^ key);
            }
        } else {
            for (int i = 0; i < len; i++) payload[i] = (char) (buf.charAt(offset + i) & 0xFF);
        }
        buf.delete(0, total);
        return new Object[]{ op, new String(payload) };
    }

    private void wsLoop(final Socket socket, final Member me) {
        try {
            InputStream in = socket.getInputStream();
            while (running) {
                int b = in.read();
                if (b < 0) { dropSocket(socket, me, "EOF"); return; }
                me.frameBuf.append((char) b);
                if (me.frameBuf.length() > 2097152) { dropSocket(socket, me, "flood"); return; }
                Object[] frame;
                while ((frame = parseFrame(me.frameBuf)) != null) {
                    int op = (Integer) frame[0];
                    String payload = (String) frame[1];
                    if (op == 8) { dropSocket(socket, me, "close-frame"); return; }
                    else if (op == 9) { wsSend(socket, 10, payload); }
                    else if (op == 10) { me.lastSeen = System.currentTimeMillis(); }
                    else { me.lastSeen = System.currentTimeMillis(); handleText(socket, me, payload); }
                    if (!members.containsKey(socket)) return;
                }
            }
        } catch (IOException e) {
            dropSocket(socket, me, "io");
        } catch (Throwable t) {
            dropSocket(socket, me, t.getClass().getSimpleName());
        }
    }

    private void dropSocket(Socket socket, Member me, String reason) {
        try { members.remove(socket); } catch (Throwable ignored) {}
        try { socket.close(); } catch (Throwable ignored) {}
        Log.i(TAG, "dropped socket (" + reason + ")");
        if (me != null && me.room.length() > 0) {
            String bye = "{\"t\":\"left\",\"i\":\"" + jesc(me.id) + "\",\"n\":\"" + jesc(me.name) + "\"}";
            broadcastRoom(me.room, bye);
        }
    }

    // ---------------- relay + AI SECURE ----------------
    private void handleText(Socket socket, Member me, String payload) {
        Map<String, Object> msg = MiniJson.parse(payload);
        if (msg == null) return;
        String type = msg.containsKey("t") ? String.valueOf(msg.get("t")) : "";

        if (me.room.length() == 0 && (type.equals("join") || type.equals("s"))) {
            me.room = str(msg.get("r"));
            me.id = str(msg.get("i"));
            me.name = str(msg.get("n"));
            String mm = str(msg.get("m"));
            me.map = mm.length() > 0 ? mm : "sandstone";
            Log.i(TAG, "player joined room " + me.room + " (" + shortId(me.id) + ", map " + me.map + ")");
        }
        me.lastSeen = System.currentTimeMillis();

        if (type.equals("s")) {
            // AI SECURE: speed-hack clamp + hp clamp
            double now = System.currentTimeMillis() / 1000.0;
            double x = num(msg.get("x"));
            double z = num(msg.get("z"));
            double dt = Math.max(now - me.lt, 0.03);
            if (me.lt > 0) {
                double dist = Math.hypot(Math.abs(x - me.lx), Math.abs(z - me.lz));
                double speed = dist / dt;
                if (speed > MAX_MOVE_SPEED && dt < 0.6) {
                    msg.put("x", me.lx);
                    double curY = num(msg.get("y"));
                    msg.put("y", Math.max(0.0, Math.min(30.0, curY)));
                    msg.put("z", me.lz);
                    me.violations++;
                }
                if (me.violations >= 60) {
                    Log.w(TAG, "anticheat kick: " + shortId(me.id) + " (" + me.violations + " violations)");
                    msg = null;
                    dropSocket(socket, me, "anticheat-kick");
                    String bye = "{\"t\":\"left\",\"i\":\"" + jesc(me.id) + "\",\"n\":\"" + jesc(me.name) + "\"}";
                    broadcastRoom(me.room, bye);
                    return;
                }
            }
            me.lx = x;
            me.lz = z;
            me.lt = now;
            msg.put("hp", Math.max(0.0, Math.min(100.0, num(msg.get("hp")))));
        } else if (type.equals("dmg")) {
            msg.put("d", Math.max(0.0, Math.min(95.0, num(msg.get("d")))));
        } else if (type.equals("meta")) {
            String n = str(msg.get("n"));
            if (n.length() > 0) {
                me.name = n;
                Log.i(TAG, "meta: " + shortId(me.id) + " -> " + n);
            }
        } else if (type.equals("map")) {
            String mm = str(msg.get("m"));
            if (mm.length() > 0 && !mm.equals(me.map)) {
                me.map = mm;
                Log.i(TAG, "room " + me.room + " map -> " + mm);
            }
            broadcastRoom(me.room, "{\"t\":\"members\",\"list\":" + membersJson(me.room) + "}");
            return;
        }

        // relay to the entire room INCLUDING the sender (clients filter their own echo)
        String out = MiniJson.write(msg);
        broadcastRoom(me.room, out);
    }

    private String membersJson(String room) {
        StringBuilder list = new StringBuilder("[");
        boolean first = true;
        for (Member m : members.values()) {
            if (!m.room.equals(room)) continue;
            if (!first) list.append(',');
            first = false;
            list.append("{\"i\":\"").append(jesc(m.id)).append("\",\"n\":\"").append(jesc(m.name))
                .append("\",\"m\":\"").append(jesc(m.map)).append("\"}");
        }
        return list.append(']').toString();
    }

    private void broadcastRoom(String room, String text) {
        for (Socket s : members.keySet().toArray(new Socket[0])) {
            Member m = members.get(s);
            if (m == null || !m.room.equals(room)) continue;
            boolean ok = wsSend(s, 1, text);
            if (!ok) { members.remove(s); try { s.close(); } catch (Throwable ignored) {} }
        }
    }


    // ---------------- UDP discovery (LAN friends find this phone) ----------------
    private volatile boolean discoveryRunning = true;

    private void startDiscoveryResponder() {
        Thread t = new Thread(new Runnable() {
            @Override public void run() {
                try {
                    java.net.DatagramSocket ds = new java.net.DatagramSocket(null);
                    ds.setReuseAddress(true);
                    ds.bind(new java.net.InetSocketAddress(8768));
                    byte[] buf = new byte[256];
                    java.net.DatagramPacket pkt = new java.net.DatagramPacket(buf, buf.length);
                    Log.i(TAG, "UDP discovery responder on :8768");
                    while (running && discoveryRunning) {
                        ds.receive(pkt);
                        String msg = new String(pkt.getData(), 0, pkt.getLength(), StandardCharsets.UTF_8);
                        if (!msg.startsWith("SO2DISCOVER")) continue;
                        StringBuilder list = new StringBuilder();
                        boolean first = true;
                        for (Member m : members.values()) {
                            if (!first) list.append(',');
                            first = false;
                            list.append("{\"r\":\"").append(jesc(m.room)).append("\",\"n\":\"").append(jesc(m.name))
                                .append("\",\"p\":").append(countMembers(m.room)).append("}");
                        }
                        String reply = "SO2HERE|" + lanAddress() + ":8767|" + list;
                        byte[] data = reply.getBytes(StandardCharsets.UTF_8);
                        java.net.DatagramPacket out = new java.net.DatagramPacket(
                            data, data.length, pkt.getAddress(), pkt.getPort());
                        ds.send(out);
                    }
                    ds.close();
                } catch (Throwable t) {
                    Log.w(TAG, "discovery responder stopped: " + t);
                }
            }
        }, "LanSrv-discover");
        t.setDaemon(true);
        t.start();
    }

    private int countMembers(String room) {
        int n = 0;
        for (Member m : members.values()) if (m.room.equals(room)) n++;
        return n;
    }

    private void sweepLoop() {
        while (running) {
            try {
                Thread.sleep(3000);
            } catch (InterruptedException ignored) { return; }
            long now = System.currentTimeMillis();
            // 1) heartbeat pings (browsers auto-reply pong)
            for (Socket s : members.keySet().toArray(new Socket[0])) {
                Member m = members.get(s);
                if (m == null) continue;
                boolean ok = wsSend(s, 9, "hb");
                if (!ok) dropSocket(s, m, "ping-fail");
            }
            // 2) drop silent clients (25s without any frame/pong)
            for (Socket s : members.keySet().toArray(new Socket[0])) {
                Member m = members.get(s);
                if (m == null) continue;
                if (now - m.lastSeen > 25000) {
                    Log.i(TAG, "heartbeat timeout " + shortId(m.id));
                    dropSocket(s, m, "no-answer");
                }
            }
            // 3) keep names in sync across rooms (roster broadcast)
            broadcastRosters();
        }
    }

    private void broadcastRosters() {
        HashMap<String, StringBuilder> rooms = new HashMap<>();
        for (Member m : members.values()) {
            StringBuilder list = rooms.get(m.room);
            if (list == null) { list = new StringBuilder(); rooms.put(m.room, list); }
            if (list.length() > 0) list.append(',');
            list.append("{\"i\":\"").append(jesc(m.id)).append("\",\"n\":\"").append(jesc(m.name))
                .append("\",\"m\":\"").append(jesc(m.map)).append("\"}");
        }
        for (Map.Entry<String, StringBuilder> e : rooms.entrySet()) {
            String payload = "{\"t\":\"members\",\"list\":[" + e.getValue() + "]}";
            for (Socket s : members.keySet().toArray(new Socket[0])) {
                Member m = members.get(s);
                if (m != null && m.room.equals(e.getKey())) wsSend(s, 1, payload);
            }
        }
    }

    private void close(Socket s) {
        try { s.close(); } catch (Throwable ignored) {}
    }

    private static String shortId(String id) { return id.length() > 14 ? id.substring(0, 14) : id; }
    // the phone's own Wi-Fi IPv4 (used in discovery replies)
    private String lanAddress() {
        try {
            java.util.Enumeration<java.net.NetworkInterface> nis = java.net.NetworkInterface.getNetworkInterfaces();
            while (nis.hasMoreElements()) {
                java.net.NetworkInterface ni = nis.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                java.util.Enumeration<java.net.InetAddress> addrs = ni.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    java.net.InetAddress a = addrs.nextElement();
                    if (!a.isLoopbackAddress() && a.getAddress().length == 4) return a.getHostAddress();
                }
            }
        } catch (Throwable ignored) {}
        return "127.0.0.1";
    }

    static String jesc(String s) { return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\""); }
    private static String str(Object o) { return o == null ? "" : o.toString(); }
    private static double num(Object o) {        if (o == null) return 0;
        try { return Double.parseDouble(o.toString()); } catch (NumberFormatException e) { return 0; }
    }

    private static AssetManager assets;   // refreshed on each activity restart
    private static LanServer instance;    // process-wide singleton: one server per app

    /** returns the process singleton — many activity restarts, one embedded server */
    public static synchronized LanServer getInstance(AssetManager am) {
        if (instance == null) instance = new LanServer(am);
        instance.assets = am;
        return instance;
    }

    private LanServer(AssetManager assets) {
        this.assets = assets;
    }
}

/** tiny JSON reader/writer — no external dependencies (game JSON uses only numbers + strings) */
final class MiniJson {

    static Map<String, Object> parse(String s) {
        HashMap<String, Object> out = new HashMap<>();
        if (s == null || s.length() < 2) return out;
        int i = 0;
        while (i < s.length() && s.charAt(i) != '{') i++;
        i++;
        while (i < s.length()) {
            char ch = s.charAt(i);
            if (ch == '}') break;
            if (ch != '"') { i++; continue; }
            int j = i + 1;
            while (j < s.length() && s.charAt(j) != '"') {
                if (s.charAt(j) == '\\') j++;
                j++;
            }
            if (j >= s.length()) break;
            String key = s.substring(i + 1, j);
            i = j + 1;
            while (i < s.length() && s.charAt(i) != ':') i++;
            i++;
            while (i < s.length() && s.charAt(i) == ' ') i++;
            Object val;
            if (i < s.length() && s.charAt(i) == '"') {
                j = i + 1;
                while (j < s.length() && s.charAt(j) != '"') {
                    if (s.charAt(j) == '\\') j++;
                    j++;
                }
                val = s.substring(i + 1, j);
                i = j;
            } else {
                j = i;
                while (j < s.length() && "0123456789.-+eE".indexOf(s.charAt(j)) >= 0) j++;
                if (j > i) val = Double.parseDouble(s.substring(i, j));
                else val = 0.0;
                i = j;
            }
            out.put(key, val);
            while (i < s.length() && s.charAt(i) != ',') i++;
            i++;
        }
        return out;
    }

    static String write(Map<String, Object> map) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, Object> e : map.entrySet()) {
            if (!first) sb.append(',');
            first = false;
            Object v = e.getValue();
            if (v instanceof Double || v instanceof Float || v instanceof Integer || v instanceof Long) {
                sb.append('"').append(LanServer.jesc(e.getKey())).append("\":").append(v);
            } else {
                sb.append('"').append(LanServer.jesc(e.getKey())).append("\":\"").append(LanServer.jesc(String.valueOf(v))).append('"');
            }
        }
        return sb.append('}').toString();
    }
}
