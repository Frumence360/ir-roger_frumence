#!/usr/bin/env python3
"""
Serveur portfolio - Version Python (aucune installation requise si Python est installe)
Usage: python server.py
"""
import json
import os
import hashlib
import secrets
import urllib.parse
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path

PORT = 3000
ROOT = Path(__file__).parent.parent
DATA_FILE = Path(__file__).parent / "data" / "db.json"
CONFIGURED_ADMIN_PASSWORD = os.environ.get("ADMIN_DEFAULT_PASSWORD", "").strip()
if CONFIGURED_ADMIN_PASSWORD and len(CONFIGURED_ADMIN_PASSWORD) < 8:
    raise ValueError("ADMIN_DEFAULT_PASSWORD doit contenir au moins 8 caractères.")
DEFAULT_PASSWORD_GENERATED = not bool(CONFIGURED_ADMIN_PASSWORD)
DEFAULT_PASSWORD = CONFIGURED_ADMIN_PASSWORD or secrets.token_hex(12)
INITIAL_ADMIN_CREATED = False

def load_db():
    global INITIAL_ADMIN_CREATED
    DATA_FILE.parent.mkdir(exist_ok=True)
    if DATA_FILE.exists():
        with open(DATA_FILE, encoding="utf-8") as f:
            return json.load(f)
    data = {
        "content": {
            "hero": {"title": "Bonjour, je suis", "name": "Ir Frumence", "subtitle": "Administrateur Réseaux & Développeur Full Stack."},
            "about": {
                "paragraphs": [
                    "Je conçois et développe des sites web modernes, rapides et accessibles.",
                    "Mon objectif est de livrer un code maintenable et des interfaces soignées."
                ],
                "stats": [
                    {"number": "20+", "label": "Projets réalisés"},
                    {"number": "3+", "label": "Années d'expérience"},
                    {"number": "15+", "label": "Clients satisfaits"}
                ]
            },
            "projects": [
                {"title": "Création des sites webs", "description": "Création de sites web modernes, rapides et adaptés aux besoins des entreprises.", "image": "images/ecom.png", "demo": "https://kamayi-sarl.vercel.app/", "repo": "#"},
                {"title": "Dashboard Analytique", "description": "Interface de visualisation de données.", "image": "images/img2.JPG", "demo": "#", "repo": "#"},
                {"title": "Administration Réseaux", "description": "Installation et maintenance des infrastructures.", "image": "images/infra.PNG", "demo": "#", "repo": "#"}
            ],
            "skills": [
                {"name": "HTML5", "icon": "fab fa-html5", "level": 95},
                {"name": "CSS3", "icon": "fab fa-css3-alt", "level": 90},
                {"name": "JavaScript", "icon": "fab fa-js", "level": 85},
                {"name": "React", "icon": "fab fa-react", "level": 80},
                {"name": "Node.js", "icon": "fab fa-node", "level": 75},
                {"name": "Python", "icon": "fab fa-python", "level": 70}
            ],
            "contact": {"email": "rogerfrumence@gmail.com", "phone": "+243 847649171", "location": "Kolwezi - RDC"},
            "formspreeId": "xzdjwdkw"
        },
        "visitors": [],
        "admin": {"passwordHash": hashlib.sha256(DEFAULT_PASSWORD.encode()).hexdigest()},
        "sessions": []
    }
    INITIAL_ADMIN_CREATED = True
    save_db(data)
    return data

def save_db(data):
    DATA_FILE.parent.mkdir(exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def check_password(pw, h):
    return hashlib.sha256(pw.encode()).hexdigest() == h

def hash_password(pw):
    return hashlib.sha256(pw.encode()).hexdigest()

def auth_token(handler):
    import time
    auth = handler.headers.get("Authorization", "") or ""
    token = auth.replace("Bearer ", "").strip()
    data = load_db()
    now = time.time()
    for s in data.get("sessions", []):
        if s.get("token") == token and s.get("expires", 0) > now:
            return True
    return False

class Handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        self.send_cors()
        self.send_response(204)
        self.end_headers()

    def send_cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

    def send_json(self, obj, status=200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_cors()
        self.end_headers()
        self.wfile.write(json.dumps(obj, ensure_ascii=False).encode())

    def parse_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if length > 1024 * 1024:
            return {}
        if length:
            return json.loads(self.rfile.read(length).decode())
        return {}

    def log_message(self, format, *args):
        pass

    def is_safe_file(self, p):
        try:
            resolved = p.resolve().as_posix().lower()
            root_path = ROOT.resolve().as_posix().lower()
            if not resolved.startswith(root_path): return False
            if "/server/" in resolved or "/.git/" in resolved or ("/admin/" in resolved and not resolved.endswith("/index.html")): return False
            if any(resolved.endswith(ext) for ext in [".json", ".bat", ".ps1", ".py", ".md", ".jks"]): return False
            return True
        except:
            return False

    def log_message(self, format, *args):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/content":
            self.send_json(load_db()["content"])
        elif path == "/api/admin/stats" and auth_token(self):
            v = load_db().get("visitors", [])
            import datetime
            today = datetime.datetime.now().strftime("%Y-%m-%d")
            week_ago = datetime.datetime.now().timestamp() - 7*86400
            def parse_date(d):
                try:
                    s = (d or "")[:19].replace("Z", "")
                    return datetime.datetime.strptime(s, "%Y-%m-%dT%H:%M:%S").timestamp()
                except:
                    return 0
            self.send_json({
                "total": len(v),
                "today": sum(1 for x in v if (x.get("date", "") or "")[:10] == today),
                "week": sum(1 for x in v if parse_date(x.get("date")) > week_ago),
                "recent": list(reversed(v[-50:]))
            })
        elif path == "/admin" or path == "/admin/":
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            with open(ROOT / "admin" / "index.html", encoding="utf-8") as f:
                self.wfile.write(f.read().encode())
        elif path == "/" or (not "." in path and not path.startswith("/api")):
            p = ROOT / "index.html" if path == "/" else ROOT / path.lstrip("/")
            if p.exists() and p.is_file() and getattr(self, "is_safe_file", lambda x: True)(p):
                ext = p.suffix
                ct = {"html": "text/html", "css": "text/css", "js": "application/javascript", "json": "application/json", "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "ico": "image/x-icon"}.get(ext.lower(), "application/octet-stream")
                self.send_response(200)
                self.send_header("Content-Type", ct)
                self.send_cors()
                self.end_headers()
                self.wfile.write(p.read_bytes())
            else:
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                self.end_headers()
                self.wfile.write((ROOT / "index.html").read_bytes())
        else:
            file_path = ROOT / path.lstrip("/")
            if file_path.exists() and file_path.is_file() and getattr(self, "is_safe_file", lambda x: True)(file_path):
                ext = file_path.suffix
                ct = {"html": "text/html", "css": "text/css", "js": "application/javascript", "jpg": "image/jpeg", "png": "image/png"}.get(ext.lower(), "application/octet-stream")
                self.send_response(200)
                self.send_header("Content-Type", ct)
                self.send_cors()
                self.end_headers()
                self.wfile.write(file_path.read_bytes())
            else:
                self.send_response(404)
                self.end_headers()

    def do_POST(self):
        path = self.path.split("?")[0]
        body = self.parse_body()
        data = load_db()
        if path == "/api/visit":
            v = {"id": int(__import__("time").time()*1000), "ip": self.client_address[0], "page": body.get("page", "/"), "referrer": body.get("referrer", ""), "userAgent": (body.get("userAgent", ""))[:200], "date": __import__("datetime").datetime.now().isoformat()}
            data["visitors"] = data.get("visitors", []) + [v]
            if len(data["visitors"]) > 10000:
                data["visitors"] = data["visitors"][-5000:]
            save_db(data)
            self.send_json({"ok": True})
        elif path == "/api/admin/login":
            pw = body.get("password", "")
            h = data.get("admin", {}).get("passwordHash") or hash_password(DEFAULT_PASSWORD)
            if not data.get("admin", {}).get("passwordHash"):
                data["admin"] = {"passwordHash": h}
                save_db(data)
            if check_password(pw, h):
                token = secrets.token_hex(32)
                data["sessions"] = data.get("sessions", []) + [{"token": token, "expires": __import__("time").time() + 7*86400}]
                save_db(data)
                self.send_json({"token": token})
            else:
                self.send_json({"error": "Mot de passe incorrect"}, 401)
        elif path == "/api/admin/password" and auth_token(self):
            np = body.get("newPassword", "")
            if len(np) < 6:
                self.send_json({"error": "Mot de passe trop court"}, 400)
            else:
                data["admin"]["passwordHash"] = hash_password(np)
                save_db(data)
                self.send_json({"ok": True})
        else:
            self.send_response(404)
            self.end_headers()

    def do_PUT(self):
        path = self.path.split("?")[0]
        if path == "/api/admin/content" and auth_token(self):
            body = self.parse_body()
            data = load_db()
            c = data["content"]
            if "hero" in body: c["hero"].update(body["hero"])
            if "about" in body: c["about"].update(body["about"])
            if "projects" in body: c["projects"] = body["projects"]
            if "skills" in body: c["skills"] = body["skills"]
            if "contact" in body: c["contact"].update(body["contact"])
            if "formspreeId" in body: c["formspreeId"] = body["formspreeId"]
            save_db(data)
            self.send_json(c)
        else:
            self.send_response(404)
            self.end_headers()

if __name__ == "__main__":
    load_db()
    if INITIAL_ADMIN_CREATED:
        print("\n=============================================================")
        if DEFAULT_PASSWORD_GENERATED:
            print("  MOT DE PASSE ADMIN TEMPORAIRE GÉNÉRÉ")
            print(f"  Mot de passe: {DEFAULT_PASSWORD}")
            print("  Connectez-vous puis changez-le immédiatement dans l'admin.")
        else:
            print("  Mot de passe admin initial créé depuis ADMIN_DEFAULT_PASSWORD.")
            print("  Changez-le après la première connexion.")
        print("=============================================================\n")
    print(f"  Portfolio Ir Frumence\n  Site:  http://localhost:{PORT}\n  Admin: http://localhost:{PORT}/admin\n")
    HTTPServer(("", PORT), Handler).serve_forever()
