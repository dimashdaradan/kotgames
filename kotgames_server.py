#!/usr/bin/env python3
# ============================================================
#  kotgames SERVER — real accounts, real friends, real presence
#  Run:  python3 kotgames_server.py
#  Open: http://localhost:8777/launcher/index.html
#
#  Serves the website AND a small JSON API:
#    POST /api/register  {name, pass}
#    POST /api/login     {name, pass}          -> {token, name, admin}
#    POST /api/logout    {token}
#    GET  /api/me        ?token=
#    GET  /api/friends   ?token=               -> [{name, online, game}]
#    POST /api/addfriend {token, friend}
#    POST /api/removefriend {token, friend}
#    POST /api/heartbeat {token, game}         (call every ~10s)
#    GET  /api/online                          -> [{name, game}]
#    GET  /api/games                           -> approved games
#    POST /api/publish   {token, name, code, allowNet}
#    GET  /api/pending   ?token=               (admin only)
#    POST /api/approve   {token, id}
#    POST /api/deny      {token, id}
#    POST /api/report    {token, id}
#
#  Data is stored in kotgames_data.json next to this file.
# ============================================================

import base64
import hashlib
import hmac
import json
import os
import secrets
import threading
import time
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(ROOT, 'kotgames_data.json')
PORT = int(os.environ.get('KOTGAMES_PORT', '8777'))
ADMIN_NAME = 'helloo'
ADMIN_PASS = '12dimash3456789'
ONLINE_WINDOW = 25          # seconds without heartbeat => offline

_lock = threading.Lock()

# ---------------- storage ----------------
def load_data():
    if not os.path.exists(DATA_FILE):
        return {'users': {}, 'sessions': {}, 'friends': {}, 'games': [], 'pending': [], 'reported': []}
    try:
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            d = json.load(f)
    except Exception:
        d = {}
    for k in ('users', 'sessions', 'friends', 'games', 'pending', 'reported'):
        d.setdefault(k, {} if k in ('users', 'sessions', 'friends') else [])
    return d

def save_data(d):
    tmp = DATA_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    os.replace(tmp, DATA_FILE)

def hash_pass(password, salt=None):
    if salt is None:
        salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('ascii'), 120000)
    return salt + '$' + base64.b64encode(digest).decode('ascii')

def check_pass(password, stored):
    try:
        salt, _ = stored.split('$', 1)
    except ValueError:
        return False
    candidate = hash_pass(password, salt)
    return hmac.compare_digest(candidate, stored)

# ---------------- seed admin ----------------
def seed_admin():
    with _lock:
        d = load_data()
        if ADMIN_NAME not in d['users']:
            d['users'][ADMIN_NAME] = {
                'pass': hash_pass(ADMIN_PASS),
                'admin': True,
                'created': time.time(),
            }
            save_data(d)

# ---------------- helpers ----------------
def user_by_token(d, token):
    sess = d['sessions'].get(token)
    if not sess:
        return None
    if sess.get('admin'):
        return ADMIN_NAME
    return sess.get('name')

def online_map(d):
    now = time.time()
    out = {}
    for name, s in d['sessions'].items():
        info = s
        if now - info.get('seen', 0) <= ONLINE_WINDOW:
            nm = info.get('name')
            if nm:
                out[nm] = info.get('game') or 'Launcher'
    return out

class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    # no caching so code edits show up instantly
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    # ---------- JSON helpers ----------
    def _json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            n = 0
        if n <= 0:
            return {}
        raw = self.rfile.read(n)
        try:
            return json.loads(raw.decode('utf-8'))
        except Exception:
            return {}

    # ---------- routing ----------
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith('/api/'):
            return self.api_get(parsed)
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith('/api/'):
            return self.api_post(parsed)
        self._json({'error': 'not found'}, 404)

    def api_get(self, parsed):
        q = urllib.parse.parse_qs(parsed.query)
        token = (q.get('token') or [''])[0]
        route = parsed.path

        with _lock:
            d = load_data()

            if route == '/api/games':
                reported = set(d['reported'])
                return self._json({'games': [
                    {'id': g['id'], 'name': g['name'], 'author': g['author'],
                     'code': g['code'], 'allowNet': g.get('allowNet', False),
                     'created': g['created']}
                    for g in d['games'] if g['id'] not in reported
                ]})

            if route == '/api/online':
                online = online_map(d)
                return self._json({'online': [{'name': n, 'game': g} for n, g in online.items()]})

            me = user_by_token(d, token)
            if not me:
                return self._json({'error': 'not signed in'}, 401)

            sess = d['sessions'][token]
            sess['seen'] = time.time()

            if route == '/api/me':
                return self._json({'name': me, 'admin': bool(sess.get('admin'))})

            if route == '/api/friends':
                online = online_map(d)
                out = []
                for f in d['friends'].get(me, []):
                    if f in d['users']:
                        out.append({
                            'name': f,
                            'online': f in online,
                            'game': online.get(f),
                        })
                save_data(d)
                return self._json({'friends': out})

            if route == '/api/pending':
                if not sess.get('admin'):
                    return self._json({'error': 'admin only'}, 403)
                return self._json({'pending': d['pending']})

            return self._json({'error': 'unknown endpoint'}, 404)

    def api_post(self, parsed):
        route = parsed.path
        body = self._body()
        name = (body.get('name') or '').strip()
        pw = body.get('pass') or ''
        token = body.get('token') or ''

        with _lock:
            d = load_data()

            # ---------- accounts ----------
            if route == '/api/register':
                if not (2 <= len(name) <= 16):
                    return self._json({'error': 'Name must be 2-16 characters'}, 400)
                if not all(c.isalnum() or c == '_' for c in name):
                    return self._json({'error': 'Only letters, numbers and _'}, 400)
                if len(pw) < 3:
                    return self._json({'error': 'Password must be at least 3 characters'}, 400)
                if name in d['users']:
                    return self._json({'error': 'That name is taken'}, 409)
                d['users'][name] = {'pass': hash_pass(pw), 'admin': False, 'created': time.time()}
                d['friends'].setdefault(name, [])
                tok = secrets.token_hex(24)
                d['sessions'][tok] = {'name': name, 'admin': False, 'seen': time.time(), 'game': 'Launcher'}
                save_data(d)
                return self._json({'token': tok, 'name': name, 'admin': False})

            if route == '/api/login':
                u = d['users'].get(name)
                if not u or not check_pass(pw, u['pass']):
                    return self._json({'error': 'Wrong name or password'}, 401)
                tok = secrets.token_hex(24)
                is_admin = bool(u.get('admin'))
                d['sessions'][tok] = {'name': name, 'admin': is_admin, 'seen': time.time(), 'game': 'Launcher'}
                save_data(d)
                return self._json({'token': tok, 'name': name, 'admin': is_admin})

            if route == '/api/logout':
                d['sessions'].pop(token, None)
                save_data(d)
                return self._json({'ok': True})

            # ---------- everything below needs auth ----------
            me = user_by_token(d, token)
            if not me:
                return self._json({'error': 'not signed in'}, 401)
            sess = d['sessions'][token]
            sess['seen'] = time.time()

            if route == '/api/heartbeat':
                sess['game'] = (body.get('game') or 'Launcher')[:60]
                save_data(d)
                return self._json({'ok': True})

            if route == '/api/addfriend':
                friend = (body.get('friend') or '').strip()
                if friend == me:
                    return self._json({'error': "You can't add yourself"}, 400)
                if friend not in d['users']:
                    return self._json({'error': 'No player named "%s"' % friend}, 404)
                lst = d['friends'].setdefault(me, [])
                if friend in lst:
                    return self._json({'error': 'Already friends'}, 409)
                lst.append(friend)
                save_data(d)
                return self._json({'ok': True})

            if route == '/api/removefriend':
                friend = (body.get('friend') or '').strip()
                lst = d['friends'].setdefault(me, [])
                if friend in lst:
                    lst.remove(friend)
                save_data(d)
                return self._json({'ok': True})

            # ---------- games ----------
            if route == '/api/publish':
                gname = (body.get('gameName') or '').strip()
                code = body.get('code') or ''
                if not gname:
                    return self._json({'error': 'Give your game a name'}, 400)
                if '<' not in code:
                    return self._json({'error': 'Write some HTML code first'}, 400)
                if len(code) > 400000:
                    return self._json({'error': 'Game code too large (max 400 KB)'}, 413)
                gid = str(int(time.time() * 1000)) + '-' + secrets.token_hex(3)
                game = {
                    'id': gid,
                    'name': gname[:40],
                    'author': me,
                    'code': code,
                    'allowNet': bool(body.get('allowNet')),
                    'created': time.time(),
                }
                if sess.get('admin'):
                    game['approved'] = True
                    d['games'].append(game)
                    save_data(d)
                    return self._json({'ok': True, 'approved': True, 'id': gid})
                game['approved'] = False
                d['pending'].append(game)
                save_data(d)
                return self._json({'ok': True, 'approved': False, 'id': gid})

            if route == '/api/approve':
                if not sess.get('admin'):
                    return self._json({'error': 'admin only'}, 403)
                gid = body.get('id')
                item = next((g for g in d['pending'] if g['id'] == gid), None)
                if not item:
                    return self._json({'error': 'not in queue'}, 404)
                d['pending'] = [g for g in d['pending'] if g['id'] != gid]
                item['approved'] = True
                d['games'].append(item)
                save_data(d)
                return self._json({'ok': True})

            if route == '/api/deny':
                if not sess.get('admin'):
                    return self._json({'error': 'admin only'}, 403)
                gid = body.get('id')
                d['pending'] = [g for g in d['pending'] if g['id'] != gid]
                save_data(d)
                return self._json({'ok': True})

            if route == '/api/report':
                gid = body.get('id')
                if gid not in d['reported']:
                    d['reported'].append(gid)
                save_data(d)
                return self._json({'ok': True})

            return self._json({'error': 'unknown endpoint'}, 404)

    # quieter logs
    def log_message(self, fmt, *args):
        if '/api/' in (args[0] if args else ''):
            return
        super().log_message(fmt, *args)


def lan_ip():
    import socket as sock
    try:
        s = sock.socket(sock.AF_INET, sock.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return '127.0.0.1'


if __name__ == '__main__':
    seed_admin()
    ip = lan_ip()
    ThreadingHTTPServer.allow_reuse_address = True
    server = ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    print('=' * 58)
    print('  kotgames SERVER running — real accounts & presence')
    print('  This computer : http://localhost:%d/launcher/index.html' % PORT)
    print('  Same Wi-Fi    : http://%s:%d/launcher/index.html' % (ip, PORT))
    print('  Admin account : %s' % ADMIN_NAME)
    print('  Data file     : %s' % DATA_FILE)
    print('  Ctrl+C to stop')
    print('=' * 58)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nserver stopped')
