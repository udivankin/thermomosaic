# Businka · Бусинка

[Open the editor](https://udivankin.github.io/thermomosaic/)

Design fuse bead mosaics with a 15-color palette, a library of 112 patterns and printable A4 sheets. Import a screenshot or photo to detect the bead grid, adjust its corners and dimensions, and correct the preview before applying it.

Use **EN / RU** to change languages. The interface, pattern library and PDF labels follow your choice. Custom names stay as written. The app processes images locally and saves the current design, sheet layout and language in browser storage on the current site.

The editor restores the project and recent undo steps when reopened in the same browser profile. **Library → + → Create project** replaces the drawing and sheets after confirmation. Clearing site data removes local saves.

## Printing at bead size

Choose **Print** for direct A4 printing or **Export PDF** for a file with the outer margins trimmed to 201.6 × 285.12 mm. This smaller page fits a 96% A4 printable area without changing the bead spacing. Use A4 paper and actual size when available. Leave bead spacing at the physical peg distance (usually 5 mm).

If the driver always applies a fixed reduction even to smaller pages, **Advanced print settings** lets you enter that percentage. This restores full A4 margins and compensates for the reduction. The editor remembers the setting for print and PDF.

Measure the 100 mm ruler on the first print. If it differs, multiply the current editor percentage by the measured length in millimetres and divide by 100. Enter the result in the custom scale field and regenerate the output with the same printer settings.

## Local development

Use Bun 1.5.0. Run the following commands and open the URL printed by the server. Refresh after source edits.

```sh
bun install --frozen-lockfile
bunx playwright install chromium --only-shell
bun run dev
```

| Command | Purpose |
| --- | --- |
| `bun lint src tests tools` | Lint with Bun |
| `bun fmt src tests tools` | Format source and tests |
| `bun test` | Run detector tests and Playwright in headless Chromium |
| `bun run test:e2e` | Exercise the production app under the Pages subpath |
| `bun run build` | Bundle React and copy the library into `dist/` |
| `bun run verify` | Check lint, formatting, tests and build |

GitHub Actions verifies pull requests and publishes successful builds from main to GitHub Pages.

## Patterns

Each PNG under `patterns/` represents one bead per pixel. Transparent pixels leave empty spaces. Run `bun tools/build-patterns.mjs` to refresh the manifest and add English translations to `src/names.json`.

The [tracing skill](.agents/skills/thermomosaic-trace/SKILL.md) describes the reference workflow. Supply your own images locally in `references/`. Source photos and screenshots are excluded from Git.
