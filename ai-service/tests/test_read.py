import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.detector import Detection
from app.main import app
from app.labelreader import OcrEngine


class FakeLabelModel:
    name, is_demo = "fake.pt", False

    def predict(self, image, conf):
        h, w = image.shape[:2]
        return [Detection(0, 0, w, h, 0.9, "label"), Detection(0, 0, w, h, 0.95, "sack")]


class FakeOcr(OcrEngine):
    name = "fake"

    def __init__(self):
        self.answers = iter([("0.9", 0.9), ("24.16", 0.9), ("25", 0.9)])

    def read(self, img):
        return next(self.answers, ("", 0.0))


def test_read_returns_one_row_per_label():
    ok, buf = cv2.imencode(".png", np.full((600, 800, 3), 255, np.uint8))
    with TestClient(app) as c:
        app.state.detector, app.state.ocr = FakeLabelModel(), FakeOcr()
        r = c.post("/read", files={"files": ("a.png", buf.tobytes(), "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["totals"]["sacks"] == 1 and body["photos"][0]["sackCount"] == 1
    row = body["photos"][0]["sacks"][0]
    assert row["flags"]  # blank image: no handwriting rows found, so it is flagged for Staff
