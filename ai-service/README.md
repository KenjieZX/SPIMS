# SPIMS AI Counting Service

A small FastAPI service that counts frozen poultry products in photos with
YOLOv8. The Node backend calls it; the browser never talks to it directly.

## Run

```bash
cd ai-service
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --port 8000 --reload
```

Check it: http://localhost:8000/health

- **No `models/best.pt`** → starts in **demo mode**. Counts are fake (deterministic per photo) and every response/UI is clearly flagged. This lets the rest of SPIMS be built and demonstrated before a model exists.
- **`models/best.pt` present** → real YOLOv8 detection.

> Environment variables are read from the shell. Either export them, or run
> `uvicorn app.main:app --env-file .env`.

## Getting real weights

Accuracy comes entirely from the training data. A model trained on generic
photos will not count frozen duck/chicken in *your* trays reliably.

1. **Photograph** the real thing: your freezer trays/pallets, the real lighting
   and camera angle you'll use in operation, full and partly-full trays,
   different sizes. Start with ~150–300 photos per product type; more varied is
   better than more identical.
2. **Annotate** one box per piece in [Roboflow](https://roboflow.com),
   [CVAT](https://www.cvat.ai) or LabelImg and export as **YOLOv8** format.
3. **Place** the export in `datasets/spims/` (see `training/data.yaml`) and
   edit the class names there.
4. **Train** — a free Google Colab GPU is plenty:
   ```bash
   pip install ultralytics
   python training/train.py --epochs 100 --install
   ```
5. **Measure the counts** (not just mAP) on photos the model never saw:
   ```bash
   python training/eval_counts.py --images datasets/spims/images/test --truth truth.csv
   ```
   Report MAE / MAPE in your FYP — it's the number a warehouse cares about.

Tips: if pieces are small in the photo raise `--imgsz` (960 or 1280) and
`IMG_SIZE`; if densely stacked items get merged, annotate those cases
carefully and lower `IOU_THRESHOLD`.

## API

`POST /count?conf=0.25` — multipart, field `files` (1–10 images, ≤12 MB each)

```json
{
  "model": "best.pt", "demo": false, "confidence": 0.25,
  "totalCount": 48, "countsByClass": { "duck": 48 },
  "images": [{
    "filename": "tray1.jpg", "count": 24, "countsByClass": { "duck": 24 },
    "detections": [{ "x1": 0, "y1": 0, "x2": 0, "y2": 0, "confidence": 0.93, "label": "duck" }],
    "annotated": "data:image/jpeg;base64,..."
  }]
}
```

## Tests

```bash
pytest -q tests
```
