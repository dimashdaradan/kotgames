# Local dev server WITHOUT caching — always serves fresh files.
# Run: python3 server.py  (serves this folder on port 8643)
import http.server
import socketserver

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

socketserver.ThreadingTCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(('0.0.0.0', 8643), NoCacheHandler) as httpd:
    print('VoxelCraft server: http://localhost:8643')
    httpd.serve_forever()
