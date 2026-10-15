import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.detector import Detection, DemoDetector
from app.main import app


def png(w=320, h=240, seed=0):
    rng = np.random.default_rng(seed)
    ok, buf = cv2.imencode(".png", rng.integers(0, 255, (h, w, 3), dtype=np.uint8))
    assert ok
    return buf.tobytes()


class FakeYolo:
    """Stands in for a trained model: finds 3 ducks and 2 chickens."""
    name, is_demo = "fake.pt", False

    def predict(self, image, conf):
        d = [Detection(10 * i, 10, 10 * i + 8, 40, 0.9, "duck") for i in range(3)]
        d += [Detection(10 * i, 60, 10 * i + 8, 90, 0.8, "chicken") for i in range(2)]
        return [x for x in d if x.confidence >= conf]


def client(detector):
    app.state.detector = detector
    return TestClient(app)


def test_health_reports_demo():
    r = client(DemoDetector()).get("/health")
    assert r.json() == {"status": "ok", "model": "demo (no model loaded)", "demo": True}


def test_demo_is_deterministic_and_flagged():
    c = client(DemoDetector())
    body = lambda: c.post("/count", files=[("files", ("a.png", png(seed=1), "image/png"))]).json()
    a, b = body(), body()
    assert a["demo"] is True
    assert a["totalCount"] == b["totalCount"] > 0
    assert a["images"][0]["annotated"].startswith("data:image/jpeg;base64,")


def test_counts_sum_across_images_and_split_by_class():
    c = client(FakeYolo())
    files = [("files", (f"{i}.png", png(seed=i), "image/png")) for i in range(2)]
    r = c.post("/count", files=files).json()
    assert r["demo"] is False
    assert r["totalCount"] == 10
    assert r["countsByClass"] == {"duck": 6, "chicken": 4}
    assert [i["count"] for i in r["images"]] == [5, 5]


def test_confidence_threshold_filters():
    c = client(FakeYolo())
    r = c.post("/count?conf=0.85", files=[("files", ("a.png", png(), "image/png"))]).json()
    assert r["countsByClass"] == {"duck": 3}


def test_rejects_non_images_and_empty():
    c = client(FakeYolo())
    assert c.post("/count", files=[("files", ("x.txt", b"hello", "text/plain"))]).status_code == 400
    assert c.post("/count").status_code == 422
