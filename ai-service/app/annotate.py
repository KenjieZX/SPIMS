import base64

import cv2
import numpy as np

from .detector import Detection

ICE = (224, 208, 63)   # BGR of SPIMS ice-cyan #3FD0E0
NAVY = (76, 27, 15)    # BGR of #0F1B4C


def annotate(image: np.ndarray, detections: list[Detection], demo: bool) -> np.ndarray:
    """Draw boxes + running index on a copy, downscaled to a sane web size."""
    out = image.copy()
    thickness = max(2, round(min(out.shape[:2]) / 300))
    for i, d in enumerate(detections, start=1):
        p1, p2 = (int(d.x1), int(d.y1)), (int(d.x2), int(d.y2))
        cv2.rectangle(out, p1, p2, ICE, thickness)
        cv2.putText(out, str(i), (p1[0] + 3, p1[1] + 18 * thickness // 2 + 8),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.35 * thickness, NAVY, thickness + 1, cv2.LINE_AA)
        cv2.putText(out, str(i), (p1[0] + 3, p1[1] + 18 * thickness // 2 + 8),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.35 * thickness, (255, 255, 255), thickness - 1, cv2.LINE_AA)
    if demo:
        cv2.putText(out, "DEMO - NO MODEL LOADED", (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 255), 2, cv2.LINE_AA)

    h, w = out.shape[:2]
    if w > 1280:
        out = cv2.resize(out, (1280, int(h * 1280 / w)), interpolation=cv2.INTER_AREA)
    return out


def to_data_url(image: np.ndarray) -> str:
    ok, buf = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 82])
    if not ok:
        raise ValueError("Could not encode image")
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode()
