from __future__ import annotations

from app.config import ADMIN_EMAIL, ADMIN_PASSWORD


def test_admin_analytics_access_and_tracking(client):
    # Track anonymous visitor + signup
    t1 = client.post("/api/track", json={"visitor_id": "v_guest_99", "event_name": "page_visit", "page": "boot"})
    assert t1.status_code == 200

    s_res = client.post(
        "/api/auth/signup",
        json={"name": "WhatsApp User", "email": "wa@example.com", "password": "password123", "visitor_id": "v_guest_99"},
    )
    assert s_res.status_code == 200

    # Trader MUST be blocked from /api/admin/analytics
    blocked = client.get("/api/admin/analytics")
    assert blocked.status_code == 403

    # Log in as Admin
    client.post("/api/auth/logout")
    adm = client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert adm.status_code == 200
    assert adm.json()["user"]["role"] == "admin"

    analytics = client.get("/api/admin/analytics")
    assert analytics.status_code == 200
    data = analytics.json()
    assert data["summary"]["total_visitors"] >= 1
    assert data["summary"]["total_signups"] >= 2  # Demo + WhatsApp User
    assert any(ev["event_name"] == "signup_completed" for ev in data["top_events"])
