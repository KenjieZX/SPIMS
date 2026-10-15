"""SPIMS AI counting service.

POST /count   one or more photos in, per-photo detections + annotated previews out
GET  /health  readiness + which model is loaded
"""
import os
from collections import Counter
from contextlib import asynccontextmanager

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, Query, UploadFile

from .annotate import annotate, to_data_url
from .detector import Detector, load_detector

MAX_FILES = 10
MAX_BYTES = 12 * 1024 * 1024


def _env_float(key: str, default: float) -> float:
    return float(os.getenv(key, default))


@asynccontextmanager
async def lifespan(app: FastAPI):
    if getattr(app.state, "detector", None) is None:  # tests inject their own
        app.state.detector = load_detector(
            os.getenv("MODEL_PATH", "models/best.pt"),
            iou=_env_float("IOU_THRESHOLD", 0.5),
            imgsz=int(os.getenv("IMG_SIZE", 640)),
        )
    yield


app = FastAPI(title="SPIMS AI Counting Service", lifespan=lifespan)


def _detector() -> Detector:
    return app.state.detector


@app.get("/health")
def health():
    d = _detector()
    return {"status": "ok", "model": d.name, "demo": d.is_demo}


@app.post("/count")
async def count(
    files: list[UploadFile] = File(...),
    conf: float = Query(default=None, ge=0.01, le=0.99),
):
    if not files:
        raise HTTPException(400, "Upload at least one image")
    if len(files) > MAX_FILES:
        raise HTTPException(400, f"At most {MAX_FILES} images per request")

    threshold = conf if conf is not None else _env_float("CONF_THRESHOLD", 0.25)
    detector = _detector()

    images, total = [], Counter()
    for f in files:
        raw = await f.read()
        if len(raw) > MAX_BYTES:
            raise HTTPException(413, f"{f.filename} is larger than 12 MB")
        img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            raise HTTPException(400, f"{f.filename} is not a readable image")

        detections = detector.predict(img, threshold)
        by_class = Counter(d.label for d in detections)
        total.update(by_class)

        images.append({
            "filename": f.filename,
            "count": len(detections),
            "countsByClass": dict(by_class),
            "detections": [
                {"x1": d.x1, "y1": d.y1, "x2": d.x2, "y2": d.y2,
                 "confidence": round(d.confidence, 4), "label": d.label}
                for d in detections
            ],
            "annotated": to_data_url(annotate(img, detections, detector.is_demo)),
        })

    return {
        "model": detector.name,
        "demo": detector.is_demo,
        "confidence": threshold,
        "totalCount": sum(total.values()),
        "countsByClass": dict(total),
        "images": images,
    }
