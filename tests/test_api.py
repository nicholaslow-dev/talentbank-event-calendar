from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_get_events_list():
    response = client.get("/api/events")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) > 0


def test_get_stats():
    response = client.get("/api/stats")
    assert response.status_code == 200
    stats = response.json()
    assert "total_events" in stats
    assert "detected_schedule_clashes" in stats


def test_ai_command_endpoint():
    response = client.post("/api/ai/command", json={"command": "Check clashes for Sunway Pyramid"})
    assert response.status_code == 200
    res = response.json()
    assert "action" in res
