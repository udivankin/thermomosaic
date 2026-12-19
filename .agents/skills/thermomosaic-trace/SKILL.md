---
name: thermomosaic-trace
description: Recover accurate, editable PYSSLA bead patterns from reference screenshots, grid charts or photos. Use when tracing new thermomosaic designs, comparing an existing PNG to a reference, or correcting bead placement and color.
---

# Trace a bead pattern

Work from the highest-resolution reference available. Identify the exact design and match its position to a file in `patterns/patterns.json`. Keep working files outside `patterns/` because the manifest builder indexes every PNG in its subfolders.

## Measure the grid

- Count columns and rows independently. Include intentional holes. Measure between bead centers several intervals apart and divide by the number of intervals. A row of 17 beads spans 16 pitches. On charts measure cell centers between grid lines.
- Estimate the four corner **cell centers** in original image pixels. Extrapolate from occupied cells when a corner is empty. For a straight grid with first center (x,y), the last center is (x + (width − 1) × pitchX, y + (height − 1) × pitchY). Preserve fractional values. For a photo follow each sloping edge separately.
- Calibrate each motif separately. A half-bead offset between adjacent designs can erase an eye or add a shadow column. For a rotated square pegboard follow its two bead axes. Staggered and circular boards need manual adaptation. Document any change in orientation, spacing or silhouette.

## Extract and compare

Use [scripts/trace.py](scripts/trace.py) from the editor root with Python 3, Pillow, NumPy and opencv-python-headless. If needed, install dependencies in a temporary environment. Set `skill` to the directory containing this file.

This worked example uses the upper-left snowflake in the 1626 × 1332 gallery screenshot. Its arguments are specific to that image. For other motifs replace the source, dimensions, corners and samples. Each sample is a label followed by zero-based column and row. Include every visible color. Give empty space the label `.` and sample both clear background and shadows. Include white beads explicitly.

```sh
skill=.agents/skills/thermomosaic-trace
work=$(mktemp -d)
ref="references/Screenshot 2026-12-19 at 11.17.13.png"
python3 "$skill/scripts/trace.py" "$ref" "$work/draft" \
  --size 17 17 --corners 68 42 196 42 196 169 68 169 \
  --samples .:0,0 .:12,10 B:8,0 B:4,8 W:8,8
```

The script straightens the grid, samples each bead rim and compares the center contrast and texture to the examples. It writes into a fresh directory. The snowflake should have 89 beads, including one white center at (8,8).

1. Open `review.png`. On the left, check that each bead falls between the pink corner marks at the top, middle and bottom. A steady shift calls for moving all four points. Increasing drift calls for correcting pitch, dimensions or perspective. Refit before patching individual cells.
2. Compare the right panel row by row. Pink boxes mark ambiguous or distant matches listed in `review.txt`. A missing color can still give a confident wrong match. Check unmarked cells too. Compare outline runs, gaps, facial features, color changes, feet and thin connectors. If errors repeat, add sample cells from the affected area and rerun into another fresh directory.
3. Edit `rows.txt` for individual corrections. Keep one character per cell and preserve leading and trailing dots. Mirror only visibly symmetric parts. Pad each half to the same width first and count an odd center column once. Keep asymmetric details such as scarf ends and highlights.
4. Render corrected rows with the same geometry and inspect the new comparison. The rows mode trusts manual labels and skips uncertainty scoring.

```sh
python3 "$skill/scripts/trace.py" "$ref" "$work/reviewed" \
  --size 17 17 --corners 68 42 196 42 196 169 68 169 \
  --rows "$work/draft/rows.txt"
```

The color letters follow `index.html` and `patterns/pyssla.gpl` in order.

| Code | Color | Code | Color | Code | Color |
|---|---|---|---|---|---|
| W | white | K | black | S | gray |
| R | red | P | pink | O | orange |
| Y | yellow | T | beige | Q | light brown |
| N | brown | E | lime | G | green |
| L | light blue | B | blue | V | purple |

## Publish the reviewed grid

- Check the reported four-neighbor component sizes. One piece normally has one component. Inspect isolated beads and diagonal contacts against the source. Preserve deliberate separation. Describe any bridges added for ironing and any guesses caused by occlusion or palette limits.
- Copy only the reviewed `pattern.png` into the intended gallery path. It stores one pixel per bead with transparent empty cells. Preserve the existing filename, title, group and order. For additions run `node tools/build-patterns.mjs`, then check the new Russian titles and groups.
- Open the editor over HTTP, select the pattern and compare its bead count and thumbnail to the review. The editor adds one blank cell of padding per edge when opening a preset. Judge exact alignment against the PNG. Report unresolved deviations separately from successful format checks.
