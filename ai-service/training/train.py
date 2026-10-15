"""Train a YOLOv8 model on the SPIMS dataset.

    python training/train.py                       # sensible defaults
    python training/train.py --model yolov8s.pt --epochs 150 --imgsz 960

The best weights end up in runs/spims/<name>/weights/best.pt — copy that file
to ai-service/models/best.pt and restart the service.
"""
import argparse
import shutil
from pathlib import Path

from ultralytics import YOLO


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="training/data.yaml")
    ap.add_argument("--model", default="yolov8n.pt", help="start from a pretrained checkpoint")
    ap.add_argument("--epochs", type=int, default=100)
    ap.add_argument("--imgsz", type=int, default=640, help="raise for small objects")
    ap.add_argument("--batch", type=int, default=16)
    ap.add_argument("--name", default="exp")
    ap.add_argument("--install", action="store_true", help="copy best.pt into models/ when done")
    args = ap.parse_args()

    model = YOLO(args.model)
    model.train(
        data=args.data, epochs=args.epochs, imgsz=args.imgsz, batch=args.batch,
        project="runs/spims", name=args.name, patience=25,
    )
    metrics = model.val()
    print(f"\nmAP50: {metrics.box.map50:.3f}   mAP50-95: {metrics.box.map:.3f}")

    best = Path("runs/spims") / args.name / "weights" / "best.pt"
    if args.install and best.exists():
        Path("models").mkdir(exist_ok=True)
        shutil.copy(best, "models/best.pt")
        print("Installed -> models/best.pt")


if __name__ == "__main__":
    main()
