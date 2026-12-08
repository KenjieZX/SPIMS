"""Read the handwritten values on one sack label.

Pipeline for one cropped label photo:
  1. isolate the pen ink (dark / blue strokes that are not the printed red grid)
  2. group the ink into rows, top to bottom   -> ITEM, QTY (KG), QTY (EKOR), BATCH
  3. OCR each of the first three rows with a digits-only alphabet
  4. parse + sanity-check the numbers; anything doubtful is flagged for Staff

BATCH is deliberately not read: SPIMS uses the stock-in date as the batch.
Every value is a *suggestion*: Staff review and correct before anything is saved.
"""
from __future__ import annotations

import os
import re
from dataclasses import dataclass, field

import cv2
import numpy as np

SIZES = (0.8, 0.9)
KG_RANGE = (10.0, 40.0)      # plausible net weight of one sack
EKOR_RANGE = (1, 60)
KG_PER_EKOR_TOLERANCE = 0.15  # |kg/ekor - (size + 0.05)| must stay within this


# ---------------------------------------------------------------- segmentation
def ink_mask(img: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Return (resized image, binary ink mask) with the red print removed."""
    h, w = img.shape[:2]
    s = 1000 / max(h, w)
    im = cv2.resize(img, None, fx=s, fy=s) if s < 1 else img.copy()
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    red = cv2.inRange(hsv, (0, 45, 50), (14, 255, 255)) | cv2.inRange(hsv, (163, 45, 50), (180, 255, 255))
    red = cv2.dilate(red, np.ones((11, 11), np.uint8))
    gray = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (3, 3), 0)
    # black-hat keeps thin dark strokes and ignores the slowly-changing sack background
    bh = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
    _, m = cv2.threshold(bh, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    m[red > 0] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    return im, m


def ink_rows(mask: np.ndarray) -> list[tuple[int, int, int, int]]:
    """Group ink blobs in the right-hand value column into rows; boxes are (x1, y1, x2, y2)."""
    H, W = mask.shape
    n, _, st, _ = cv2.connectedComponentsWithStats(mask)
    blobs = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 40 or h < 10 or h > 0.25 * H or w > 0.5 * W or w > 5 * h or x + w > 0.96 * W:
            continue
        if x < 0.38 * W:  # left column holds the printed captions
            continue
        blobs.append((x, y, w, h))
    blobs.sort(key=lambda b: b[1] + b[3] / 2)
    groups: list[list[tuple[int, int, int, int]]] = []
    centres: list[float] = []
    for b in blobs:
        c = b[1] + b[3] / 2
        if groups and c - centres[-1] < 0.07 * H:
            groups[-1].append(b)
            centres[-1] = float(np.mean([q[1] + q[3] / 2 for q in groups[-1]]))
        else:
            groups.append([b])
            centres.append(c)
    return [
        (min(b[0] for b in g), min(b[1] for b in g), max(b[0] + b[2] for b in g), max(b[1] + b[3] for b in g))
        for g in groups
    ]


def row_image(mask: np.ndarray, box: tuple[int, int, int, int]) -> np.ndarray:
    """Black ink on white, padded and enlarged, ready for OCR."""
    x1, y1, x2, y2 = box
    pad = 8
    c = mask[max(y1 - pad, 0): y2 + pad, max(x1 - pad, 0): x2 + pad]
    c = cv2.dilate(c, np.ones((2, 2), np.uint8))
    c = cv2.resize(255 - c, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    return cv2.copyMakeBorder(c, 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=255)


# ------------------------------------------------------------------------ OCR
class OcrEngine:
    """EasyOCR by default; set OCR_ENGINE=tesseract for pytesseract."""

    def __init__(self, name: str | None = None):
        self.name = (name or os.getenv("OCR_ENGINE", "easyocr")).lower()
        self._reader = None

    def read(self, img: np.ndarray) -> tuple[str, float]:
        if self.name == "tesseract":
            import pytesseract
            text = pytesseract.image_to_string(
                img, config="--psm 7 -c tessedit_char_whitelist=0123456789."
            ).strip()
            return text, 0.5 if text else 0.0
        if self._reader is None:
            import easyocr  # heavy import, loaded on first use
            self._reader = easyocr.Reader(["en"], gpu=False, verbose=False)
        parts = self._reader.readtext(img, allowlist="0123456789.", detail=1, paragraph=False)
        if not parts:
            return "", 0.0
        parts.sort(key=lambda p: p[0][0][0])  # left to right
        return "".join(p[1] for p in parts), float(np.mean([p[2] for p in parts]))


_PROMPT = (
    "This is a photo of the printed label on a sack of frozen chicken. Staff wrote values by hand "
    "in the right-hand column next to the printed captions: ITEM (the size grade, 0.8 or 0.9), "
    "QTY (KG) (net weight, normally two decimals such as 23.76), QTY (EKOR) (a whole number of "
    "chickens, normally 25) and BATCH (ignore it). Read only what is actually written. "
    "Do not guess a digit you cannot see; use null instead. "
    'Reply with ONLY this JSON: {"size": number|null, "kg": number|null, "ekor": integer|null, '
    '"unsure": [names of fields you are not confident about]}'
)


def _jpeg_b64(img: np.ndarray) -> str:
    import base64
    h, w = img.shape[:2]
    s = 1400 / max(h, w)
    if s < 1:
        img = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    if not ok:
        raise ValueError("could not encode the label image")
    return base64.b64encode(buf.tobytes()).decode()


def _parse_json(text: str) -> dict:
    import json
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.M).strip()
    m = re.search(r"\{.*\}", text, re.S)
    return json.loads(m.group(0) if m else text)


class ClaudeVisionEngine:
    """Reads the whole label with a Claude vision model. Needs ANTHROPIC_API_KEY (paid)."""

    name = "claude"
    reads_whole_label = True

    def __init__(self, model: str | None = None):
        self.model = model or os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")
        self._client = None

    def read_whole(self, img: np.ndarray) -> dict:
        if self._client is None:
            import anthropic
            self._client = anthropic.Anthropic()
        msg = self._client.messages.create(
            model=self.model, max_tokens=200,
            messages=[{"role": "user", "content": [
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": _jpeg_b64(img)}},
                {"type": "text", "text": _PROMPT},
            ]}],
        )
        return _parse_json("".join(b.text for b in msg.content if getattr(b, "type", "") == "text"))


class DeepSeekVisionEngine:
    """Reads the whole label with DeepSeek's vision-capable model (OpenAI-compatible API).

    Needs DEEPSEEK_API_KEY. DEEPSEEK_MODEL defaults to deepseek-flash.
    """

    name = "deepseek"
    reads_whole_label = True

    def __init__(self, model: str | None = None):
        self.model = model or os.getenv("DEEPSEEK_MODEL", "deepseek-flash")
        self._client = None

    def read_whole(self, img: np.ndarray) -> dict:
        if self._client is None:
            from openai import OpenAI
            self._client = OpenAI(
                api_key=os.environ["DEEPSEEK_API_KEY"],
                base_url=os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com"),
            )
        content = [
            {"type": "text", "text": _PROMPT},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{_jpeg_b64(img)}"}},
        ]
        last = ""
        for _ in range(2):  # one retry: the model sometimes answers in prose or runs out of tokens
            resp = self._client.chat.completions.create(
                model=self.model, max_tokens=1500, temperature=0,
                response_format={"type": "json_object"},
                messages=[{"role": "user", "content": content}],
            )
            msg = resp.choices[0].message
            last = (msg.content or "").strip() or (getattr(msg, "reasoning_content", "") or "").strip()
            try:
                return _parse_json(last)
            except ValueError:
                continue
        raise ValueError(f"not JSON: {last[:120]!r}")


def make_engine(name: str | None = None):
    name = (name or os.getenv("OCR_ENGINE", "easyocr")).lower()
    if name == "claude":
        return ClaudeVisionEngine()
    if name == "deepseek":
        return DeepSeekVisionEngine()
    return OcrEngine(name)


# -------------------------------------------------------------------- parsing
def parse_size(text: str) -> float | None:
    digits = re.sub(r"\D", "", text)
    if not digits:
        return None
    v = int(digits[-1]) / 10  # "0.9", ".9", "09", "9" all end in the grade digit
    return v if v in SIZES else None


def parse_kg(text: str) -> float | None:
    t = re.sub(r"[^\d.]", "", text).strip(".")
    if not t:
        return None
    if "." in t:
        whole, _, frac = t.partition(".")
        frac = frac.replace(".", "")[:2]
        try:
            v = float(f"{whole or 0}.{frac or 0}")
        except ValueError:
            return None
    elif len(t) == 4:        # "2376" -> 23.76 (decimal point lost)
        v = int(t) / 100
    elif len(t) == 2:        # "24" -> 24 (whole kilos, e.g. "24.00" written as 24)
        v = float(t)
    else:
        return None
    return round(v, 2) if KG_RANGE[0] <= v <= KG_RANGE[1] else None


def parse_ekor(text: str) -> int | None:
    digits = re.sub(r"\D", "", text)
    if not digits:
        return None
    v = int(digits)
    return v if EKOR_RANGE[0] <= v <= EKOR_RANGE[1] else None


@dataclass
class LabelReading:
    size: float | None = None
    kg: float | None = None
    ekor: int | None = None
    raw: dict = field(default_factory=dict)         # what the OCR returned per row
    confidence: dict = field(default_factory=dict)  # OCR confidence per row
    flags: list = field(default_factory=list)       # reasons Staff must check this sack
    rows_found: int = 0

    def as_dict(self) -> dict:
        return {
            "size": self.size, "kg": self.kg, "ekor": self.ekor,
            "raw": self.raw, "confidence": self.confidence,
            "flags": self.flags, "rowsFound": self.rows_found,
        }


def check_plausible(r: LabelReading, gross: float | None = None) -> None:
    """Flag readings that do not fit together. Never changes a value."""
    if r.kg is not None and r.ekor and r.size:
        per = r.kg / r.ekor
        if abs(per - (r.size + 0.05)) > KG_PER_EKOR_TOLERANCE:
            r.flags.append(f"{r.kg} kg for {r.ekor} ekor ({per:.2f} kg each) does not fit size {r.size}")
    if gross is not None and r.kg is not None and not (r.kg < gross <= r.kg + 2.0):
        r.flags.append("gross weight should be slightly above the net kg")


def _read_with_vision(label_bgr: np.ndarray, engine, gross: float | None) -> LabelReading:
    r = LabelReading()
    try:
        data = engine.read_whole(label_bgr)
    except Exception as e:  # network, key, quota, bad JSON: never break the stock-in
        r.flags.append(f"label reader unavailable ({type(e).__name__}: {str(e)[:150]}); type the values")
        return r
    unsure = {str(u).lower() for u in (data.get("unsure") or [])}
    r.raw = {k: data.get(k) for k in ("size", "kg", "ekor")}
    checks = (
        ("size", lambda v: float(v) if float(v) in SIZES else None),
        ("kg", lambda v: round(float(v), 2) if KG_RANGE[0] <= float(v) <= KG_RANGE[1] else None),
        ("ekor", lambda v: int(v) if float(v) == int(float(v)) and EKOR_RANGE[0] <= int(v) <= EKOR_RANGE[1] else None),
    )
    for name, conv in checks:
        raw = data.get(name)
        try:
            value = conv(raw) if raw is not None else None
        except (TypeError, ValueError):
            value = None
        setattr(r, name, value)
        r.confidence[name] = 0.5 if name in unsure else (0.9 if value is not None else 0.0)
        if value is None:
            r.flags.append(f"could not read {name}")
        elif name in unsure:
            r.flags.append(f"{name} may be misread, please check")
    r.rows_found = sum(v is not None for v in (r.size, r.kg, r.ekor))
    check_plausible(r, gross)
    return r


def read_label(label_bgr: np.ndarray, engine, gross: float | None = None) -> LabelReading:
    """Read one label crop (BGR): size, kg and ekor. BATCH is not read (stock-in date is used)."""
    if getattr(engine, "reads_whole_label", False):
        return _read_with_vision(label_bgr, engine, gross)
    r = LabelReading()
    im, mask = ink_mask(label_bgr)
    boxes = ink_rows(mask)
    r.rows_found = len(boxes)
    if len(boxes) < 3:
        r.flags.append(f"only {len(boxes)} handwritten rows found; retake the photo or type the values")
    elif len(boxes) > 4:
        r.flags.append("extra marks on the label; check the rows")
    parsers = (("size", parse_size), ("kg", parse_kg), ("ekor", parse_ekor))
    for (name, parse), box in zip(parsers, boxes[:3]):
        text, conf = engine.read(row_image(mask, box))
        r.raw[name], r.confidence[name] = text, round(conf, 3)
        value = parse(text)
        setattr(r, name, value)
        if value is None:
            r.flags.append(f"could not read {name} (got “{text}”)")
        elif conf < 0.4:
            r.flags.append(f"low confidence reading {name}")
    check_plausible(r, gross)
    return r
