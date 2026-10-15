"""Measure how good the *counts* are — the number SPIMS actually relies on.

mAP says how well boxes match; a warehouse cares whether the total is right.
Give it a folder of test photos and a CSV of manual (ground-truth) counts:

    filename,true_count
    tray_01.jpg,24
    tray_02.jpg,31

    python training/eval_counts.py --images datasets/spims/images/test --truth truth.csv

Reports mean absolute error, mean absolute percentage error, and the share of
photos counted exactly right or within ±1 — useful numbers for the FYP report.
"""
import argparse
import csv
from pathlib import Path

import cv2

from app.detector import load_detector


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True)
    ap.add_argument("--truth", required=True)
    ap.add_argument("--model", default="models/best.pt")
    ap.add_argument("--conf", type=float, default=0.25)
    ap.add_argument("--imgsz", type=int, default=640)
    args = ap.parse_args()

    detector = load_detector(args.model, iou=0.5, imgsz=args.imgsz)
    if detector.is_demo:
        raise SystemExit(f"No model at {args.model} — train one first.")

    rows = []
    with open(args.truth, newline="") as f:
        for r in csv.DictReader(f):
            path = Path(args.images) / r["filename"]
            img = cv2.imread(str(path))
            if img is None:
                print(f"skip (unreadable): {path}")
                continue
            truth = int(r["true_count"])
            pred = len(detector.predict(img, args.conf))
            rows.append((r["filename"], truth, pred))
            print(f"{r['filename']:<28} true={truth:<4} predicted={pred:<4} error={pred - truth:+d}")

    if not rows:
        raise SystemExit("Nothing evaluated.")

    n = len(rows)
    mae = sum(abs(p - t) for _, t, p in rows) / n
    mape = sum(abs(p - t) / t for _, t, p in rows if t) / max(1, sum(1 for _, t, _ in rows if t)) * 100
    exact = sum(p == t for _, t, p in rows) / n * 100
    within1 = sum(abs(p - t) <= 1 for _, t, p in rows) / n * 100
    print(f"\nImages: {n}\nMAE: {mae:.2f} pieces\nMAPE: {mape:.1f}%\nExact: {exact:.0f}%   Within ±1: {within1:.0f}%")


if __name__ == "__main__":
    main()
