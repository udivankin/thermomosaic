"""Sample a planar square bead grid and inspect edits in source coordinates."""
import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageOps

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
parser.add_argument("out", type=Path, help="fresh scratch directory")
parser.add_argument("--size", nargs=2, type=int, required=True, metavar=("COLS","ROWS"))
parser.add_argument("--corners", nargs=8, type=float, required=True,
                    help="x y pairs at corner cell centers, clockwise from upper left")
parser.add_argument("--samples", nargs="+", help="labeled cells, e.g. .:0,0 R:3,2 W:5,6")
parser.add_argument("--rows", type=Path, help="reviewed text grid instead of classification")
parser.add_argument("--palette", type=Path, default=Path("patterns/pyssla.gpl"))
args = parser.parse_args()
w, h = args.size
if not (2 <= w <= 120 and 2 <= h <= 120):
    parser.error("Use 2 to 120 cells per axis")
keys = "WKSRPOYTQNEGLBV"
colors = [tuple(map(int, row.split()[:3])) for row in args.palette.read_text().splitlines()
          if row.strip() and row.strip()[0].isdigit()]
if len(colors) != len(keys):
    parser.error("Expected the editor's 15-color PYSSLA palette")
palette = dict(zip(keys, colors))
source = np.asarray(ImageOps.exif_transpose(Image.open(args.source)).convert("RGB"))
corners = np.array(args.corners, np.float32).reshape(4, 2)
if not cv2.isContourConvex(corners) or cv2.contourArea(corners, oriented=True) <= 0:
    parser.error("Use clockwise corners TL TR BR BL in image coordinates")
if (corners < 0).any() or (corners >= source.shape[1::-1]).any():
    parser.error("Corner centers must lie inside the reference")
s = 24
target = (np.float32([[0,0], [w-1,0], [w-1,h-1], [0,h-1]]) + .5) * s
transform = cv2.getPerspectiveTransform(corners, target)
rectified = cv2.warpPerspective(source, transform, (w*s, h*s), borderMode=cv2.BORDER_REPLICATE)
tiles = rectified.reshape(h,s,w,s,3).transpose(0,2,1,3,4).astype(float)
yy, xx = np.mgrid[:s,:s]
radius = np.hypot(xx-s/2, yy-s/2)/s
rim = tiles[:, :, (radius >= .21) & (radius <= .37)]
center = tiles[:, :, radius < .13]
rgb = np.median(rim, axis=2)
contrast = rgb.mean(2) - center.mean((2,3))
texture = rim.std(2).mean(2)
features = np.dstack((rgb, contrast*1.6, texture))
uncertain = np.zeros((h,w), bool)
if args.rows:
    rows = args.rows.read_text().splitlines()
    if len(rows) != h or any(len(row) != w or set(row)-set(keys+".") for row in rows):
        parser.error("Check row count, row widths and palette letters")
else:
    samples = {}
    for entry in args.samples or []:
        try:
            key, point = entry.split(":")
            x, y = map(int, point.split(","))
            if key not in [*keys, "."] or not (0 <= x < w and 0 <= y < h):
                raise ValueError
        except ValueError:
            parser.error(f"Invalid sample {entry}. Use code:x,y with zero-based cells")
        samples.setdefault(key, []).append(features[y,x])
    if len(samples) < 2:
        parser.error("Pass --rows or at least two different sample labels")
    distances = np.stack([np.min([np.linalg.norm(features-f, axis=2) for f in group], axis=0)
                          for group in samples.values()], axis=2)
    labels = np.array(list(samples))[distances.argmin(2)]
    best, second = np.sort(distances, axis=2)[:,:,:2].transpose(2,0,1)
    uncertain = (best > 40) | (second-best < 10)
    rows = ["".join(row) for row in labels]

pattern = Image.new("RGBA", (w,h))
board = Image.new("RGB", (2*w*s+12,h*s), "#393844")
board.paste(Image.fromarray(rectified))
draw = ImageDraw.Draw(board)
occupied = np.zeros((h,w), np.uint8)
for y, row in enumerate(rows):
    for x, key in enumerate(row):
        u, v = x*s, y*s
        draw.line((u,v,u+4,v), fill="#ff00aa")
        draw.line((u,v,u,v+4), fill="#ff00aa")
        u += w*s+12
        if key != ".":
            occupied[y,x] = 1
            pattern.putpixel((x,y), (*palette[key],255))
            draw.ellipse((u+1,v+1,u+s-1,v+s-1), fill=palette[key])
            draw.ellipse((u+9,v+9,u+15,v+15), fill="#393844")
        if uncertain[y,x]:
            draw.rectangle((u,v,u+s-1,v+s-1), outline="#ff00aa", width=2)
if not occupied.any():
    parser.error("No beads detected")
n, _, stats, _ = cv2.connectedComponentsWithStats(occupied, connectivity=4)
args.out.mkdir(parents=True, exist_ok=False)
pattern.save(args.out/"pattern.png")
board.save(args.out/"review.png")
(args.out/"rows.txt").write_text("\n".join(rows)+"\n")
points = [f"{x},{y} {rows[y][x]}" for y,x in np.argwhere(uncertain)]
(args.out/"review.txt").write_text("\n".join(points))
print(f"{int(occupied.sum())} beads, {len(points)} uncertain, component sizes {stats[1:,4].tolist()}")
