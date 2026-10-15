"""Detectors: the thing that turns an image into a list of boxes.

`YoloDetector` runs a trained YOLOv8 model. `DemoDetector` exists so SPIMS can
be developed and demonstrated before weights are trained — it is always
flagged as demo in API responses and in the web UI, and never presented as a
real count.
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

import cv2
import numpy as np


@dataclass
class Detection:
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: float
    label: str


class Detector(Protocol):
    name: str
    is_demo: bool

    def predict(self, image: np.ndarray, conf: float) -> list[Detection]: ...


class YoloDetector:
    is_demo = False

    def __init__(self, model_path: str, iou: float = 0.5, imgsz: int = 640):
        # Imported lazily so demo mode / tests don't require PyTorch.
        from ultralytics import YOLO

        self.model = YOLO(model_path)
        self.name = Path(model_path).name
        self.iou = iou
        self.imgsz = imgsz

    def predict(self, image: np.ndarray, conf: float) -> list[Detection]:
        result = self.model.predict(
            image, conf=conf, iou=self.iou, imgsz=self.imgsz, verbose=False
        )[0]
        names = result.names
        detections: list[Detection] = []
        for box in result.boxes:
            x1, y1, x2, y2 = (float(v) for v in box.xyxy[0].tolist())
            detections.append(
                Detection(x1, y1, x2, y2, float(box.conf[0]), names[int(box.cls[0])])
            )
        return detections


class DemoDetector:
    """Deterministic fake: the same image always yields the same 'count'."""

    name = "demo (no model loaded)"
    is_demo = True

    def predict(self, image: np.ndarray, conf: float) -> list[Detection]:
        digest = hashlib.sha256(image.tobytes()[:65536]).digest()
        count = 8 + digest[0] % 32
        h, w = image.shape[:2]
        cols = max(1, int(np.ceil(np.sqrt(count * w / h))))
        rows = int(np.ceil(count / cols))
        cw, ch = w / cols, h / rows
        out = []
        for i in range(count):
            r, c = divmod(i, cols)
            out.append(
                Detection(
                    c * cw + cw * 0.1, r * ch + ch * 0.1,
                    (c + 1) * cw - cw * 0.1, (r + 1) * ch - ch * 0.1,
                    0.99, "demo",
                )
            )
        return out


def load_detector(model_path: str, iou: float, imgsz: int) -> Detector:
    if Path(model_path).is_file():
        return YoloDetector(model_path, iou=iou, imgsz=imgsz)
    return DemoDetector()
