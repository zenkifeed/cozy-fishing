#!/usr/bin/env python3
"""Tiny no-cache static server for the prototype dev loop.

`python3 -m http.server` sends no Cache-Control, so browsers aggressively cache
the ES modules (game/js/*.js) and a plain reload keeps serving stale code — the
"phải hard refresh" pain. This server forces revalidation on every request so a
normal reload always picks up edits. Same default port/behaviour otherwise.

Usage:  python3 tools/devserver.py [port]   (run from the dir you want to serve)
"""
import sys
import http.server
import socketserver

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8137


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()


socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('', PORT), NoCacheHandler) as httpd:
    print(f'no-cache dev server serving on http://localhost:{PORT}')
    httpd.serve_forever()
