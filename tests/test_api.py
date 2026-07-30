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


def test_export_events_csv():
    response = client.get("/api/export/csv")
    assert response.status_code == 200
    assert response.headers["content-type"] == "text/csv; charset=utf-8"
    assert "Title,Track,Category" in response.text


def test_export_event_ics():
    events_res = client.get("/api/events")
    event_id = events_res.json()[0]["id"]
    response = client.get(f"/api/events/{event_id}/ics")
    assert response.status_code == 200
    assert response.headers["content-type"] == "text/calendar; charset=utf-8"
    assert "BEGIN:VCALENDAR" in response.text
    assert "BEGIN:VEVENT" in response.text


def test_event_registration():
    events_res = client.get("/api/events")
    event_id = events_res.json()[0]["id"]
    payload = {
        "event_id": event_id,
        "full_name": "Low Horng Jiun",
        "email": "low.h.jiun@gmail.com",
        "registration_type": "CANDIDATE",
        "phone_number": "+60 123397541",
        "age": "29",
        "profile_type": "Already Graduated (Looking for Job)",
        "field_of_study": "Computing: Computer Science",
        "experience_level": "Fresh Graduate",
        "arrival_time": "Approximately 9:00 AM",
        "linkedin_url": "https://linkedin.com/in/lowhorngjiun",
        "source": "Website",
        "organization_or_university": "Already Graduated (Looking for Job) (Computing: Computer Science)"
    }
    response = client.post(f"/api/events/{event_id}/register", json=payload)
    assert response.status_code == 200
    res = response.json()
    assert res["full_name"] == "Low Horng Jiun"
    assert res["phone_number"] == "+60 123397541"
    assert res["age"] == "29"
    assert res["field_of_study"] == "Computing: Computer Science"
    assert "id" in res
    assert "ticket_id" in res
    assert res["ticket_id"].startswith("TB-2026-")


def test_get_clashes_endpoint():
    response = client.get("/api/clashes")
    assert response.status_code == 200
    data = response.json()
    assert "count" in data
    assert "clashes" in data
    assert isinstance(data["clashes"], list)
