package com.sherifgun.game;

import android.content.res.AssetManager;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * SHERIFGUN1 embedded game server.
 *
 * The phone IS the server: it serves the game files over HTTP and relays the
 * LAN multiplayer WebSocket on the same port. Friends on the same Wi-Fi can
 * open http://<phone-ip>:8787 in a browser, or join from their own app.
 * No PC / no external server required.
 *
 * Protocol (matches web/game.js lanConnect):
 *   join  {t:"join", id, room, name, host}
 *   state {t:"state", id, x,y,z, yaw, role, alive}
 *   start {t:"start", map}
 * Broadcasts:
 *   welcome {t:"welcome", room}
 *   players {t:"players", players:{id:{name,host}}}
 *   state   {t:"state", id, x,y,z, yaw, role, alive}
 *   start   {t:"start", map}
 */
public class LanServer {

    private static final String TAG = "SG1Lan";
    public static final int PORT = 8787;
    private static final String WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

    private volatile boolean running = false;
    private ServerSocket serverSocket;
    private AssetManager assets;
    private static LanServer instance;

    private final ConcurrentHashMap<Socket, Member> members = new ConcurrentHashMap<>();

    public static class Member {
        String id = "";
        String name = "Player";
        String room = "";
        boolean host = false;
        long lastSeen = System.currentTimeMillis();
        StringBuilder frameBuf = new StringBuilder();
        double lx = Double.NaN, lz = Double.NaN, lt = 0;
        int violations = 0;
    }

    private LanServer(AssetManager assets) { this.assets = assets; }

    public static synchronized LanServer getInstance(AssetManager assets) {
        if (instance == null) instance = new LanServer(assets);
        return instance;
    }

    public void start() {
        if (running) { Log.i(TAG, "already running on :" + PORT); return; }
        running = true;
        Thread accept = new Thread(this::acceptLoop, "SG1-accept");
        accept.setDaemon(true);
        accept.start();
        Thread sweep = new Thread(this::sweepLoop, "SG1-sweep");
        sweep.setDaemon(true);
        sweep.start();
        Log.i(TAG, "embedded server starting on :" + PORT);
    }

    public void stop() {
        running = false;
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) {}
        for (Socket s : members.keySet().toArray(new Socket[0])) close(s);
        members.clear();
    }

    /* ---------------- accept loop ---------------- */
    private void acceptLoop() {
        boolean bound = false;
        int attempt = 0;
        while (running && !bound && attempt < 10) {
            try {
                serverSocket = new ServerSocket();
                serverSocket.setReuseAddress(true);
                serverSocket.bind(new InetSocketAddress(PORT));
                bound = true;
            } catch (IOException e) {
                attempt++;
                Log.w(TAG, "bind attempt " + attempt + " failed: " + e.getMessage());
                try { Thread.sleep(600); } catch (InterruptedException ie) { return; }
            }
        }
        if (!bound) { Log.e(TAG, "bind failed permanently"); running = false; return; }

        while (running) {
            try {
                final Socket socket = serverSocket.accept();
                socket.setTcpNoDelay(true);
                Thread t = new Thread(() -> handleConnection(socket));
                t.setDaemon(true);
                t.start();
            } catch (IOException e) {
                if (running) Log.w(TAG, "accept: " + e.getMessage());
            }
        }
    }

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
                if (head.length() > 32768) { close(socket); return; }
            }
            String req = head.toString();
            boolean isWs = req.regionMatches(true, 0, "GET /ws", 0, 7)
                    && req.toLowerCase().contains("upgrade: websocket");
            if (isWs) {
                if (!wsHandshake(socket, req)) { close(socket); return; }
                Member me = new Member();
                members.put(socket, me);
                wsLoop(socket, me);
            } else {
                serveHttp(socket, req);
                close(socket);
            }
        } catch (Throwable t) {
            close(socket);
        }
    }

    /* ---------------- static game files ---------------- */
    private String contentType(String ext) {
        switch (ext) {
            case ".html": return "text/html; charset=utf-8";
            case ".js":   return "application/javascript; charset=utf-8";
            case ".css":  return "text/css; charset=utf-8";
            case ".png":  return "image/png";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".svg":  return "image/svg+xml";
            case ".json": return "application/json";
            case ".ico":  return "image/x-icon";
            default:      return "application/octet-stream";
        }
    }

    private void serveHttp(Socket socket, String request) throws IOException {
        String[] parts = request.split(" ");
        String path = parts.length > 1 ? parts[1] : "/";
        int q = path.indexOf('?');
        if (q >= 0) path = path.substring(0, q);
        if (path.equals("/") || path.isEmpty()) path = "/index.html";
        while (path.startsWith("/")) path = path.substring(1);

        byte[] body;
        try {
            InputStream is = assets.open("game/" + path);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] chunk = new byte[65536];
            int n;
            while ((n = is.read(chunk)) > 0) bos.write(chunk, 0, n);
            is.close();
            body = bos.toByteArray();
        } catch (IOException missing) {
            String s = "404 Not Found";
            OutputStream out = socket.getOutputStream();
            out.write(("HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: "
                    + s.length() + "\r\nConnection: close\r\n\r\n" + s).getBytes(StandardCharsets.UTF_8));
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

    /* ---------------- WebSocket handshake + frames ---------------- */
    private boolean wsHandshake(Socket socket, String request) {
        try {
            String key = null;
            for (String line : request.split("\r\n")) {
                if (line.toLowerCase().startsWith("sec-websocket-key:")) {
                    key = line.substring(line.indexOf(':') + 1).trim();
                    break;
                }
            }
            if (key == null) return false;
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] acc = md.digest((key + WS_GUID).getBytes(StandardCharsets.UTF_8));
            String accept = Base64.getEncoder().encodeToString(acc);
            String resp = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                    + "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
            socket.getOutputStream().write(resp.getBytes(StandardCharsets.UTF_8));
            socket.getOutputStream().flush();
            return true;
        } catch (Throwable t) {
            return false;
        }
    }

    private synchronized boolean wsSend(Socket socket, int op, String text) {
        try {
            if (socket.isClosed()) return false;
            byte[] payload = text.getBytes(StandardCharsets.UTF_8);
            int len = payload.length;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            out.write(op | 0x80);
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

        byte[] dec = new byte[len];
        if (masked) {
            int k0 = buf.charAt(offset) & 0xFF;
            int k1 = buf.charAt(offset + 1) & 0xFF;
            int k2 = buf.charAt(offset + 2) & 0xFF;
            int k3 = buf.charAt(offset + 3) & 0xFF;
            for (int i = 0; i < len; i++) {
                int k = new int[]{k0, k1, k2, k3}[i % 4];
                dec[i] = (byte) ((buf.charAt(offset + 4 + i) & 0xFF) ^ k);
            }
        } else {
            for (int i = 0; i < len; i++) dec[i] = (byte) (buf.charAt(offset + i) & 0xFF);
        }
        buf.delete(0, total);
        return new Object[]{op, new String(dec, StandardCharsets.UTF_8)};
    }

    private void wsLoop(Socket socket, Member me) {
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
                    if (op == 8) { dropSocket(socket, me, "close"); return; }
                    else if (op == 9) wsSend(socket, 10, payload);
                    else if (op == 10) me.lastSeen = System.currentTimeMillis();
                    else { me.lastSeen = System.currentTimeMillis(); handleText(socket, me, payload); }
                    if (!members.containsKey(socket)) return;
                }
            }
        } catch (Throwable t) {
            dropSocket(socket, me, "io");
        }
    }

    private void dropSocket(Socket socket, Member me, String reason) {
        members.remove(socket);
        close(socket);
        if (me != null && !me.room.isEmpty()) broadcastPlayers(me.room);
    }

    /* ---------------- game messages (matches web/game.js) ---------------- */
    private void handleText(Socket socket, Member me, String payload) {
        Map<String, Object> msg = MiniJson.parse(payload);
        if (msg == null) return;
        String type = str(msg.get("t"));

        if (type.equals("join")) {
            me.id = str(msg.get("id"));
            me.name = empty(str(msg.get("name")), "Player");
            me.room = empty(str(msg.get("room")), "SHERIFGUN1");
            Object h = msg.get("host");
            me.host = h instanceof Boolean ? (Boolean) h : "true".equals(String.valueOf(h));
            wsSend(socket, 1, "{\"t\":\"welcome\",\"room\":\"" + jesc(me.room) + "\"}");
            broadcastPlayers(me.room);
            Log.i(TAG, "join " + me.name + " -> " + me.room);
            return;
        }
        if (me.room.isEmpty()) return;

        if (type.equals("state")) {
            // light anti-cheat: clamp wild jumps / teleports
            double now = System.currentTimeMillis() / 1000.0;
            double x = num(msg.get("x")), z = num(msg.get("z"));
            double dt = Math.max(now - me.lt, 0.03);
            if (me.lt > 0 && dt < 0.6) {
                double dist = Math.hypot(x - me.lx, z - me.lz);
                if (dist / dt > 30.0) { me.violations++; if (me.violations > 40) { dropSocket(socket, me, "teleport"); return; } }
            }
            me.lx = x; me.lz = z; me.lt = now;
            broadcast(me.room, "{\"t\":\"state\",\"id\":\"" + jesc(me.id) + "\""
                    + ",\"x\":" + num(msg.get("x")) + ",\"y\":" + num(msg.get("y"))
                    + ",\"z\":" + num(msg.get("z")) + ",\"yaw\":" + num(msg.get("yaw"))
                    + ",\"role\":\"" + jesc(str(msg.get("role"))) + "\""
                    + ",\"alive\":" + ("true".equals(String.valueOf(msg.get("alive")))) + "}", socket);
            return;
        }
        if (type.equals("start")) {
            broadcast(me.room, "{\"t\":\"start\",\"map\":\"" + jesc(str(msg.get("map"))) + "\"}", null);
            return;
        }
        if (type.equals("meta")) {
            String n = str(msg.get("n"));
            if (!n.isEmpty()) { me.name = n; broadcastPlayers(me.room); }
            return;
        }
    }

    private void broadcastPlayers(String room) {
        broadcast(room, "{\"t\":\"players\",\"players\":" + playersJson(room) + "}", null);
    }

    private String playersJson(String room) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Member m : members.values()) {
            if (!m.room.equals(room) || m.id.isEmpty()) continue;
            if (!first) sb.append(',');
            first = false;
            sb.append('"').append(jesc(m.id)).append("\":{\"name\":\"").append(jesc(m.name))
              .append("\",\"host\":").append(m.host).append('}');
        }
        return sb.append('}').toString();
    }

    private void broadcast(String room, String text, Socket except) {
        for (Socket s : members.keySet().toArray(new Socket[0])) {
            Member m = members.get(s);
            if (m == null || !m.room.equals(room) || s == except) continue;
            if (!wsSend(s, 1, text)) { members.remove(s); close(s); }
        }
    }

    private void sweepLoop() {
        while (running) {
            try { Thread.sleep(5000); } catch (InterruptedException e) { return; }
            long now = System.currentTimeMillis();
            for (Socket s : members.keySet().toArray(new Socket[0])) {
                Member m = members.get(s);
                if (m == null) continue;
                if (!wsSend(s, 9, "hb")) { dropSocket(s, m, "ping"); continue; }
                if (now - m.lastSeen > 30000) dropSocket(s, m, "timeout");
            }
        }
    }

    private void close(Socket s) { try { s.close(); } catch (Throwable ignored) {} }

    /* ---------------- helpers ---------------- */
    static String str(Object o) { return o == null ? "" : String.valueOf(o); }
    static String empty(String s, String def) { return s == null || s.isEmpty() ? def : s; }
    static double num(Object o) {
        if (o instanceof Number) return ((Number) o).doubleValue();
        try { return Double.parseDouble(String.valueOf(o)); } catch (Throwable t) { return 0; }
    }
    static String jesc(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ").replace("\r", " ");
    }

    /* Minimal JSON reader/writer — no external dependencies. */
    static class MiniJson {
        private final String s;
        private int i = 0;
        private MiniJson(String s) { this.s = s; }

        static Map<String, Object> parse(String s) {
            try {
                MiniJson p = new MiniJson(s);
                p.ws();
                Object v = p.value();
                return v instanceof Map ? castMap(v) : null;
            } catch (Throwable t) { return null; }
        }

        @SuppressWarnings("unchecked")
        private static Map<String, Object> castMap(Object o) { return (Map<String, Object>) o; }

        private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }

        private Object value() {
            ws();
            if (i >= s.length()) return null;
            char c = s.charAt(i);
            if (c == '{') return object();
            if (c == '[') return array();
            if (c == '"') return string();
            if (c == 't') { i += 4; return Boolean.TRUE; }
            if (c == 'f') { i += 5; return Boolean.FALSE; }
            if (c == 'n') { i += 4; return null; }
            return number();
        }

        private Map<String, Object> object() {
            Map<String, Object> m = new HashMap<>();
            i++; ws();
            if (i < s.length() && s.charAt(i) == '}') { i++; return m; }
            while (i < s.length()) {
                ws();
                String k = string(); ws();
                if (i < s.length() && s.charAt(i) == ':') i++;
                ws();
                m.put(k, value()); ws();
                if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
                if (i < s.length() && s.charAt(i) == '}') { i++; break; }
                break;
            }
            return m;
        }

        private Object[] array() {
            java.util.List<Object> list = new java.util.ArrayList<>();
            i++; ws();
            if (i < s.length() && s.charAt(i) == ']') { i++; return list.toArray(); }
            while (i < s.length()) {
                list.add(value()); ws();
                if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
                if (i < s.length() && s.charAt(i) == ']') { i++; break; }
                break;
            }
            return list.toArray();
        }

        private String string() {
            StringBuilder sb = new StringBuilder();
            if (i < s.length() && s.charAt(i) == '"') i++;
            while (i < s.length()) {
                char c = s.charAt(i++);
                if (c == '"') break;
                if (c == '\\' && i < s.length()) {
                    char e = s.charAt(i++);
                    if (e == 'n') sb.append('\n');
                    else if (e == 't') sb.append('\t');
                    else if (e == 'r') sb.append('\r');
                    else if (e == 'u' && i + 4 <= s.length()) {
                        try { sb.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); } catch (Throwable ignored) {}
                        i += 4;
                    } else sb.append(e);
                } else sb.append(c);
            }
            return sb.toString();
        }

        private Object number() {
            int start = i;
            while (i < s.length() && "-+.eE0123456789".indexOf(s.charAt(i)) >= 0) i++;
            try { return Double.parseDouble(s.substring(start, i)); } catch (Throwable t) { return 0; }
        }
    }
}
