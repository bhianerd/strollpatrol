#!/usr/bin/env python3
"""Tiny local server for the scripted month run: GET /day?d=YYYY-MM-DD writes sp-today.txt into the
Messages extension's container on the given simulator, so the Debug build's GameWeb.today() reads it.
Also logs each step's time for the video markers.  Usage: dayserver.py <udid> <port> <markers.jsonl>"""
import glob, json, os, plistlib, re, sys, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse

UDID, PORT, MARKS = sys.argv[1], int(sys.argv[2]), sys.argv[3]
EXT = "com.abhikamboji.strollpatrol.messages"
START = time.time()

def container():
    base = os.path.expanduser(f"~/Library/Developer/CoreSimulator/Devices/{UDID}/data/Containers/Data/PluginKitPlugin")
    for meta in glob.glob(base + "/*/.com.apple.mobile_container_manager.metadata.plist"):
        with open(meta, "rb") as f:
            if plistlib.load(f).get("MCMMetadataIdentifier") == EXT:
                return os.path.dirname(meta)
    return None

class H(BaseHTTPRequestHandler):
    def do_GET(self):
        u = urlparse(self.path); q = parse_qs(u.query); body = "ok"
        if u.path == "/day":
            d = q.get("d", [""])[0]; c = container()
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) or not c:
                self.send_response(400); self.end_headers(); self.wfile.write(b"no container or bad date"); return
            os.makedirs(c + "/Documents", exist_ok=True)
            with open(c + "/Documents/sp-today.txt", "w") as f: f.write(d)
        if u.path in ("/day", "/mark"):
            with open(MARKS, "a") as f: f.write(json.dumps({"t": round(time.time() - START, 1), "path": u.path, **{k: v[0] for k, v in q.items()}}) + "\n")
        self.send_response(200); self.end_headers(); self.wfile.write(body.encode())
    def log_message(self, *a): pass

HTTPServer(("127.0.0.1", PORT), H).serve_forever()
