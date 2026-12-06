#!/usr/bin/env ruby
# ============================================================
# STANDOFF 2 — Web Edition — LAN server
# Serves the game files AND relays multiplayer WebSocket
# messages between players on the same Wi-Fi (no internet).
#
#   start:  ruby server.rb
#   open:   http://<this-machine-LAN-IP>:8765
# ============================================================
require 'socket'
require 'cgi'
require 'digest'
require 'base64'
require 'json'

$stdout.sync = true
ROOT = File.expand_path(__dir__)
PORT = (ENV['PORT'] || 8765).to_i
WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

CONTENT_TYPES = {
  '.html' => 'text/html; charset=utf-8',
  '.js'   => 'application/javascript; charset=utf-8',
  '.css'  => 'text/css; charset=utf-8',
  '.png'  => 'image/png',
  '.jpg'  => 'image/jpeg',
  '.jpeg' => 'image/jpeg',
  '.svg'  => 'image/svg+xml',
  '.ico'  => 'image/x-icon',
  '.webp' => 'image/webp',
  '.mp3'  => 'audio/mpeg',
  '.ogg'  => 'audio/ogg',
  '.json' => 'application/json',
  '.txt'  => 'text/plain; charset=utf-8'
}.freeze

def s_key(s)
  s.object_id
end

def log(msg)
  puts "[#{Time.now.strftime('%H:%M:%S')}] #{msg}"
end

def safe_path(uri_path)
  path = uri_path.to_s.split('?').first
  path = CGI.unescape(path) rescue path
  file = File.expand_path(File.join(ROOT, path.sub(%r{^/+}, '')))
  return nil unless file.start_with?(ROOT)
  file = File.join(file, 'index.html') if File.directory?(file)
  return nil unless File.file?(file)
  file
rescue StandardError
  nil
end

def serve_http(sock, raw)
  first_line = raw.lines.first.to_s.strip
  path = first_line.split(' ')[1] || '/'
  file = safe_path(path)
  if file
    if file.end_with?('.html') || file.end_with?('.css') || file.end_with?('.js')
      body = File.read(file)
      ext = File.extname(file).downcase
      type = CONTENT_TYPES[ext] || 'application/octet-stream'
      sock.write("HTTP/1.1 200 OK\r\nContent-Type: #{type}\r\nContent-Length: #{body.bytesize}\r\nConnection: close\r\nCache-Control: no-cache\r\n\r\n")
      sock.write(body)
      log "GET #{path} -> 200 (#{body.bytesize}b)"
    else
      body = File.binread(file)
      ext = File.extname(file).downcase
      type = CONTENT_TYPES[ext] || 'application/octet-stream'
      sock.write("HTTP/1.1 200 OK\r\nContent-Type: #{type}\r\nContent-Length: #{body.bytesize}\r\nConnection: close\r\n\r\n")
      sock.write(body)
      log "GET #{path} -> 200 (#{body.bytesize}b)"
    end
  else
    sock.write("HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: 9\r\nConnection: close\r\n\r\nNot found")
    log "GET #{path} -> 404"
  end
rescue StandardError => e
  log "http error: #{e.message}"
end

# ---------- WebSocket (RFC 6455 minimal) ----------
def ws_accept_key(key)
  Base64.strict_encode64(Digest::SHA1.digest(key + WS_GUID))
end

def ws_handshake(sock, raw)
  key = nil
  raw.lines.each do |l|
    m = l.match(/^Sec-WebSocket-Key:\s*(\S+)/i)
    key = m[1] if m
  end
  return false unless key
  resp = "HTTP/1.1 101 Switching Protocols\r\n" \
         "Upgrade: websocket\r\nConnection: Upgrade\r\n" \
         "Sec-WebSocket-Accept: #{ws_accept_key(key)}\r\n\r\n"
  sock.write(resp)
  true
end

def ws_send_frame(sock, op, text)
  payload = text.b
  len = payload.bytesize
  op |= 0x80            # FIN bit — single complete frame
  header = if len < 126
             [op, len].pack('CC')
           elsif len < 65_536
             [op, 126, len].pack('CCn')
           else
             [op, 127, len].pack('CCQ>')
           end
  sock.write(header + payload)
  true
rescue StandardError
  false
end

# Return [opcode, data, consumed] or nil when incomplete
def ws_parse_frame(buffer)
  return nil if buffer.bytesize < 2
  b0, b1 = buffer.unpack('C2')
  op = b0 & 0x0f
  masked = (b1 & 0x80) != 0
  len = b1 & 0x7f
  offset = 2
  if len == 126
    return nil if buffer.bytesize < 4
    len = buffer[2, 2].unpack('n').first
    offset = 4
  elsif len == 127
    return nil if buffer.bytesize < 10
    len = buffer[2, 8].unpack('Q>').first
    offset = 10
  end
  mask_len = masked ? 4 : 0
  total = offset + mask_len + len
  return nil if buffer.bytesize < total
  data = buffer[offset, total - offset]
  consumed = total
  if masked && mask_len.positive?
    key = data[0, 4]
    payload = data[4, len]
    out = payload.bytes.each_with_index.map { |byte, i| byte ^ key.bytes[i % 4] }
    data = out.pack('C*')
  end
  [op, data, consumed]
end

def drop_socket(sock, members, bufs, sockets, reason = :unknown)
  msg = nil
  log "dropping socket (#{reason}, #{members[sock] ? members[sock][:id].to_s.slice(0, 20) : 'not-in-room'})"
  if members[sock] && members[sock][:violations].to_i >= 60
    log "  (ANTICHEAT: #{members[sock][:violations]} violations from this player)"
  end
  if members[sock]
    msg = JSON.generate({ t: 'left', id: members[sock][:id], n: members[sock][:name] })
    members.delete(sock)
  end
  bufs.delete(sock)
  sockets.delete(sock)
  begin
    sock.close
  rescue StandardError
  end
  log 'disconnect'
  msg
end

members = {}                    # socket -> {room:, id:, name:, buffer:'', last_seen:, last_ping:, violations:}
http_bufs = Hash.new { |h, k| h[k] = +'' }
sockets = []

server = TCPServer.new('0.0.0.0', PORT)
log "STANDOFF 2 — LAN server running on port #{PORT}"
Socket.ip_address_list.each do |i|
  next if i.ipv4_loopback? || i.ipv6?
  log "  open from your phone / laptop:  http://#{i.ip_address}:#{PORT}"
end

# ---------- AI SECURE: heartbeat sweep ----------
# pings every client; players who stop answering (crashed tabs / force-killed
# apps / vpn ghosts) are dropped — this used to leave "ghost" scoreboard entries
last_sweep = Process.clock_gettime(Process::CLOCK_MONOTONIC)
def sweep(members, bufs, socks)
  now = Process.clock_gettime(Process::CLOCK_MONOTONIC)
  members.each do |s, m|
    ls = m[:last_seen] || Time.now
    if (Time.now - ls) > 25
      log "heartbeat timeout: #{m[:id].to_s.slice(0, 18)}"
      bye = drop_socket(s, members, bufs, socks, 'dead-connection')
      relay(members, s, bye) if bye
    end
  end
end

def broadcast_members(members, room)
  list = members.select { |_s, m| m[:room] == room }
                .map { |_s, m| { i: m[:id], n: m[:name], m: m[:m] } }
  payload = JSON.generate({ t: 'members', list: list })
  members.each do |s, m|
    next unless m[:room] == room
    begin
      ws_send_frame(s, 1, payload)
    rescue StandardError
    end
  end
end

MAX_MOVE_SPEED = 16.0   # m/s — anything faster is a speedhack (clamp, not kick)

def relay(members, from_sock, text)
  room = members.dig(from_sock, :room)
  return unless room
  rec = members[from_sock]
  rec[:last_seen] = Time.now if rec
  # ------- AI SECURE: validate every state update before relaying -------
  payload = text
  begin
    msg = JSON.parse(payload)
    if msg.is_a?(Hash)
      case msg['t']
      when 's'
        now = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        if rec[:lt]
          dt = [now - rec[:lt], 0.03].max
          dx = (msg['x'].to_f - rec[:lx].to_f).abs
          dz = (msg['z'].to_f - rec[:lz].to_f).abs
          speed = Math.sqrt(dx * dx + dz * dz) / dt
          if speed > MAX_MOVE_SPEED && dt < 0.6
            # teleport/speedhack → freeze them in place for this tick
            msg['x'] = rec[:lx]
            msg['y'] = rec[:ly]
            msg['z'] = rec[:lz]
            rec[:violations] = rec[:violations].to_i + 1
            log "ANTICHEAT ⛔ speed clamp #{rec[:id].to_s.slice(0, 18)} (#{speed.round(1)} m/s, violations #{rec[:violations]})"
            if rec[:violations] >= 60
              log "ANTICHEAT 🚫 kicking #{rec[:id].to_s.slice(0, 18)} — 60+ violations"
              bye = drop_socket(sock, members, http_bufs, sockets, 'anticheat-kick')
              relay(members, sock, bye) if bye
              return   # exiting the relay method (break is only valid in loops)
            end
          end
        end
        rec[:lx] = msg['x'].to_f
        rec[:ly] = msg['y'].to_f.clamp(0.0, 30.0)
        rec[:lz] = msg['z'].to_f
        rec[:lt] = now
        msg['hp'] = msg['hp'].to_f.clamp(0.0, 100.0) if msg['hp']
        payload = JSON.generate(msg)
      when 'dmg'
        msg['d'] = msg['d'].to_f.clamp(0.0, 95.0) if msg['d']
        payload = JSON.generate(msg)
      when 'meta'
        rec[:name] = msg['n'].to_s.slice(0, 24) if msg['n']
        unless rec[:name].to_s.empty?
          log "meta update #{rec[:id].to_s.slice(0, 12)} -> #{rec[:name]}"
          broadcast_members(members, room)
        end
        return
      when 'map'
        new_m = msg['m'].to_s
        if rec[:m] != new_m
          rec[:m] = new_m
          log "room #{room} map choice -> #{new_m} (#{rec[:id].to_s.slice(0, 14)})"
          broadcast_members(members, room)
        end
        return   # clients learn map changes via the members broadcast
      when 'join'
        rec[:m] = msg['m'].to_s unless msg['m'].to_s.empty?
      end
    end
  rescue StandardError
    # not JSON we understand — relay raw
  end

  members.each do |s, m|
    next if m[:room] != room
    begin
      ws_send_frame(s, 1, payload)   # send to everyone INCLUDING the sender
    rescue StandardError
    end
  end
end

disc_thread = Thread.new do
  begin
    require 'socket'
    udp = UDPSocket.new
    udp.setsockopt(Socket::IPPROTO_TCP, Socket::SO_REUSEADDR, 1) rescue nil
    udp.setsockopt(Socket::SOL_SOCKET, Socket::SO_BROADCAST, true)
    udp.bind('0.0.0.0', 8768)
    log 'UDP discovery responder on :8768'
    buffer = +''
    loop do
      data, addr = udp.recvfrom(2048)
      next unless data.start_with?('SO2DISCOVER')
      room_list = members.values.uniq { |m| m[:room] }.map do |m|
        count = members.count { |_s, mm| mm[:room] == m[:room] }
        "{\"r\":\"#{m[:room]}\",\"p\":#{count}}"
      end
      reply = "SO2HERE|#{local_lan_ip}:#{PORT}|[#{room_list.join(',')}]"
      begin
        udp.send(reply, 0, addr[2], addr[1])
      rescue StandardError
      end
    end
  rescue StandardError => e
    log "discovery responder: #{e.message}"
  end
end

def local_lan_ip
  Socket.ip_address_list.each do |i|
    next if i.ipv4_loopback? || i.ipv6?
    return i.ip_address
  end
  '127.0.0.1'
end

def count_members_in(members, room)
  members.count { |_s, mm| mm[:room] == room }
end

loop do
  # heartbeat + ghost sweep every 3 seconds
  now_t = Process.clock_gettime(Process::CLOCK_MONOTONIC)
  if now_t - last_sweep > 3
    last_sweep = now_t
    members.keys.dup.each do |s|
      m = members[s]
      next unless m
      begin
        ws_send_frame(s, 9, 'hb')   # websocket ping — browsers reply pong automatically
      rescue StandardError, EOFError
        bye = drop_socket(s, members, http_bufs, sockets, 'ping-fail')
        relay(members, s, bye) if bye
        next
      end
      last_seen_t = m[:last_seen]
      idle = last_seen_t ? (Time.now - last_seen_t) : 0
      if idle > 30
        bye = drop_socket(s, members, http_bufs, sockets, 'no-answer')
        relay(members, s, bye) if bye
      end
    end
  end

  ready = IO.select([server, *sockets], nil, nil, 1.5)
  next unless ready
  ready[0].each do |sock|
    if sock == server
      begin
        client, _addr = server.accept
        sockets << client
        log 'connection opened'
      rescue StandardError => e
        log "accept error: #{e.message}"
      end
      next
    end

    data = begin
      sock.read_nonblock(65_536)
    rescue IO::WaitReadable
      next
    rescue StandardError, EOFError
      :closed
    end
    if data == :closed || data.nil?
      bye = drop_socket(sock, members, http_bufs, sockets, data == :closed ? 'EOF' : 'nil-read')
      relay(members, sock, bye) if bye
      next
    end

    rec = members[sock]
    if rec
      rec[:buffer] << data
      loop do
        frame = ws_parse_frame(rec[:buffer])
        break unless frame
        op, payload, consumed = frame
        rec[:buffer] = rec[:buffer][consumed..] || +''
        if op == 8
          bye = drop_socket(sock, members, http_bufs, sockets, 'close-frame')
          relay(members, sock, bye) if bye
          break
        elsif op == 9
          ws_send_frame(sock, 10, payload)
        elsif op == 10
          rec[:last_seen] = Time.now   # pong received — client is alive
        elsif op == 1
          rec[:last_seen] = Time.now   # any data frame = heartbeat too
          if rec[:room].nil?
            begin
              msg = JSON.parse(payload)
              rec[:room] = msg['r'].to_s
              rec[:id] = (msg['i'] || msg['id']).to_s
              rec[:name] = msg['n'].to_s
              rec[:m] = msg['m'].to_s
              rec[:m] = 'sandstone' if rec[:m].empty?
              rec[:violations] = 0
              rec[:lx] = nil
              # dedupe: if another live socket already claims this id, replace it
              clash = members.select { |s, m| s != sock && m[:id] == rec[:id] && !m[:id].to_s.empty? }
              if clash.any?
                log "duplicate id #{rec[:id].slice(0, 14)} — replacing the previous socket"
                clash.each_key do |s|
                  bye2 = drop_socket(s, members, http_bufs, sockets, 'duplicate-id')
                  relay(members, s, bye2) if bye2
                end
              end
              rec[:last_seen] = Process.clock_gettime(Process::CLOCK_MONOTONIC)
              rec[:last_ping] = rec[:last_seen]
              log "player joined room #{rec[:room]} (#{rec[:id].slice(0, 18)}, map #{rec[:m]})"
              broadcast_members(members, rec[:room])
            rescue StandardError => e
              log "register error: #{e.class}: #{e.message}"
            end
          end
          relay(members, sock, payload)
        end
      end
      next
    end

    http_bufs[sock] << data
    next unless http_bufs[sock].include?("\r\n\r\n")
    raw = http_bufs.delete(sock)
    if raw =~ /Upgrade:\s*websocket/i && raw =~ %r{^GET\s+([^\s]+)}
      if ws_handshake(sock, raw)
        members[sock] = { room: nil, id: nil, name: nil, buffer: +'' }
        log 'websocket client connected'
        next
      end
    end
    serve_http(sock, raw)
    sockets.delete(sock)
    begin
      sock.close
    rescue StandardError
    end
    log 'http request served'
  end
end
