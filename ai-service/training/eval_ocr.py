"""Score the label reader against your hand-typed truth sheet.

    cd ai-service
    python -m training.eval_ocr --crops <folder of label crops> --truth <truth_template.csv>

Prints per-field accuracy (exact match) and writes ocr_eval.csv so you can
look at the misses. Rows with a blank value in the truth sheet are skipped for
that field.
"""
import argparse
import csv
from pathlib import Path

import cv2

from app.labelreader import make_engine, read_label


IMG_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def num(s):
    s = (s or "").strip()
    return float(s) if s else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--crops", required=True)
    ap.add_argument("--truth", required=True)
    ap.add_argument("--engine", default=None, help="easyocr (default), tesseract, deepseek or claude")
    ap.add_argument("--out", default="ocr_eval.csv")
    a = ap.parse_args()

    folder = Path(a.crops)
    if not folder.is_dir():
        raise SystemExit(f"Crops folder not found: {folder}")
    # match by file name without extension, any case, searching sub-folders too
    files = {f.stem.lower(): f for f in folder.rglob("*") if f.suffix.lower() in IMG_EXT}
    if not files:
        raise SystemExit(f"No images (.jpg/.jpeg/.png) found in {folder} or its sub-folders")
    ocr = make_engine(a.engine)
    hit = {"size": [0, 0], "kg": [0, 0], "ekor": [0, 0]}
    rows_hist, rows_out, all_ok, missing = {}, [], [0, 0], []
    for t in csv.DictReader(open(a.truth, encoding="utf-8-sig")):
        path = files.get(Path(t["crop"].strip()).stem.lower())
        img = cv2.imread(str(path)) if path else None
        if img is None:
            missing.append(t["crop"])
            continue
        gross = num(t.get("gross weight"))
        r = read_label(img, ocr, gross)
        rows_hist[r.rows_found] = rows_hist.get(r.rows_found, 0) + 1
        ok_all, have_all = True, False
        rec = {"crop": t["crop"], "rows": r.rows_found, "flags": "; ".join(r.flags)}
        for f in ("size", "kg", "ekor"):
            truth = num(t[f])
            got = getattr(r, f)
            rec[f"{f}_truth"], rec[f"{f}_read"], rec[f"{f}_raw"] = truth, got, r.raw.get(f)
            if truth is None:
                continue
            have_all = True
            hit[f][1] += 1
            good = got is not None and abs(got - truth) < 1e-6
            hit[f][0] += good
            ok_all &= good
        if have_all:
            all_ok[1] += 1
            all_ok[0] += ok_all
        rows_out.append(rec)

    if missing:
        print(f"{len(missing)} truth rows have no image in the folder, e.g. {missing[:3]}")
        print(f"the folder has {len(files)} images, e.g. {[f.name for f in list(files.values())[:3]]}")
    if not rows_out:
        raise SystemExit("Nothing scored: the image names in the CSV do not match the folder. See above.")
    print(f"engine: {ocr.name}   crops scored: {len(rows_out)}")
    print("handwritten rows found per label:", dict(sorted(rows_hist.items())))
    for f, (g, n) in hit.items():
        print(f"{f:5s} exact match: {g}/{n}" + (f" = {100 * g / n:.0f}%" if n else ""))
    if all_ok[1]:
        print(f"all three correct: {all_ok[0]}/{all_ok[1]} = {100 * all_ok[0] / all_ok[1]:.0f}%")
    with open(a.out, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows_out[0].keys()))
        w.writeheader()
        w.writerows(rows_out)
    print("details ->", a.out)


if __name__ == "__main__":
    main()
