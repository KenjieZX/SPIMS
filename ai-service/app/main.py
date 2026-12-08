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
from .labelreader import make_engine, read_label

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


def _ocr():
    if getattr(app.state, "ocr", None) is None:
        app.state.ocr = make_engine()
    return app.state.ocr


@app.post("/read")
async def read_sacks(
    files: list[UploadFile] = File(...),
    conf: float = Query(default=None, ge=0.01, le=0.99),
):
    """Per-sack reading: find each label, read size / kg / ekor from it.

    One row per detected label. Every value is a suggestion for Staff to confirm;
    unreadable or implausible values come back as null with a flag.
    """
    if not files:
        raise HTTPException(400, "Upload at least one image")
    if len(files) > MAX_FILES:
        raise HTTPException(400, f"At most {MAX_FILES} images per request")

    threshold = conf if conf is not None else _env_float("CONF_THRESHOLD", 0.25)
    detector, ocr = _detector(), _ocr()
    photos, tot_sacks, tot_ekor, tot_kg = [], 0, 0, 0.0

    for f in files:
        raw = await f.read()
        if len(raw) > MAX_BYTES:
            raise HTTPException(413, f"{f.filename} is larger than 12 MB")
        img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            raise HTTPException(400, f"{f.filename} is not a readable image")

        dets = detector.predict(img, threshold)
        sacks = [d for d in dets if d.label.lower() == "sack"]
        labels = sorted((d for d in dets if d.label.lower() == "label"), key=lambda d: (d.y1, d.x1))
        H, W = img.shape[:2]
        rows = []
        for d in labels:
            mx, my = 0.04 * (d.x2 - d.x1), 0.04 * (d.y2 - d.y1)
            crop = img[max(int(d.y1 - my), 0): int(d.y2 + my), max(int(d.x1 - mx), 0): int(d.x2 + mx)]
            if crop.size == 0:
                continue
            reading = read_label(crop, ocr).as_dict()
            reading.update({
                "box": [d.x1, d.y1, d.x2, d.y2],
                "detectionConfidence": round(d.confidence, 4),
                "crop": to_data_url(cv2.resize(crop, None, fx=360 / max(crop.shape[1], 1), fy=360 / max(crop.shape[1], 1))),
            })
            rows.append(reading)
            tot_ekor += reading["ekor"] or 0
            tot_kg += reading["kg"] or 0.0
        tot_sacks += len(rows)
        photos.append({
            "filename": f.filename,
            "sackCount": len(sacks),
            "labelCount": len(labels),
            "sacks": rows,
            "annotated": to_data_url(annotate(img, dets, detector.is_demo)),
        })

    return {
        "model": detector.name,
        "demo": detector.is_demo,
        "ocr": ocr.name,
        "confidence": threshold,
        "totals": {"sacks": tot_sacks, "ekor": tot_ekor, "kg": round(tot_kg, 2)},
        "photos": photos,
    }
