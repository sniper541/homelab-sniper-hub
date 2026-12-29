"""Run in a disposable process with an isolated SQLite database."""
import os
import secrets
import tempfile
import time

from fastapi.testclient import TestClient

tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = f"sqlite:///{tmp.name}/hub.db"
from app.main import app
from app.database import SessionLocal, engine
from app.models import Item
from app.auth import legacy_claims

assert engine.url.database == f"{tmp.name}/hub.db"
url = "https://hub.sniper541.com"
data = {"username": "sample", "password": secrets.token_urlsafe()}
with TestClient(app, base_url=url) as c:
    with SessionLocal() as db:
        db.add_all(Item(owner_id=s, kind="note", title=s) for s in ["old", "other"])
        db.commit()
    assert c.get("/api/items").status_code == 401
    assert c.post("/api/auth/login", json=data).status_code == 403
    c.headers["Origin"] = url
    bad = c.post("/api/auth/login", json={"password": data["password"]})
    assert bad.status_code == 422 and data["password"] not in bad.text
    claims = dict(sub="old", azp="sniper-hub", typ="ID", auth_time=int(time.time()) - 400)
    app.dependency_overrides[legacy_claims] = lambda: claims
    assert c.post("/api/auth/enroll", json=data).status_code == 403
    claims.update(auth_time=int(time.time()), sub="stranger")
    assert c.post("/api/auth/enroll", json=data).status_code == 403
    claims.update(sub="old")
    assert c.post("/api/auth/enroll", json=data).status_code == 204
    assert c.post("/api/auth/enroll", json=data).status_code == 409
    app.dependency_overrides.clear()
    assert c.post("/api/auth/logout").status_code == 204
    assert c.get("/api/auth/session").status_code == 401
    assert c.post("/api/auth/login", json=data).status_code == 204
    assert c.get("/api/auth/session").status_code == 204
    assert [x["title"] for x in c.get("/api/items").json()] == ["old"]
    assert c.post("/api/auth/logout").status_code == 204
    assert c.get("/api/items").status_code == 401
    assert c.post("/api/auth/login", json=dict(data, password="wrong")).status_code == 401
print("Hub authentication checks passed")
