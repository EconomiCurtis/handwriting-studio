# Task 4. Change the code

## Rules

- Use only the Python standard library in the tools.
- Do not add a build system, a framework, or a network request to the app.
- Letters must stay centerlines: open paths with `fill="none"`. Do not convert them to outlines.
- Use only demo data in tests, screenshots, and documents.
- Write documents in simple technical English: short sentences, one instruction in each step.

- Keep styles apart. Never use samples from one style to fill a gap in a different style.

## Where to make a change

| Change | File |
|---|---|
| Characters, combos, or page layout | `01-sample-collection/make_sheets.py` |
| How samples are read or grouped | `02-model/build_model.py` |
| Controls, text, and **?** help boxes in the app | `03-app/src/index.html` |
| Layout, editor, and export | `03-app/src/studio.js` |
| Diagrams | `docs/make_figures.py`. For the stroke variation picture, `node docs/make_variation_figure.cjs` |

## Coordinates

- Sheets: 816 x 1056 units for 8.5 x 11 inches. The origin is at the top left.
- Style file: the height of a small letter is 1. The baseline is y = 0. Negative y is up.
- App: millimeters.

## Style file format

Each style is one file: `<name>.style.json`. `build_app.py` puts all files in `window.HANDWRITING_STYLES`, a list.

```text
{
  type: "handwriting-studio-style", version: 1,
  name,                                   the name in the Style menu, from the samples folder
  kind,                                   "handwriting" or "cursive"
  id,                                     a code made from the letter shapes
  samples, labels, forms, trimLeadIns,
  counts: { "a": 12 },
  glyphs: { "a": [ {                      one entry for each form, most common first
    n: 8,                                 number of samples
    medoid: 2,                            index of the most typical sample
    samples: [ [ [ [x, y], ... ] ] ]      samples > strokes > points
  } ] }
}
```

The app reads files from other people. `readStyle` in `studio.js` checks each file. If you change the format, change `readStyle` too.

All samples in one form must have the same number of strokes. Matching strokes must have the same number of points.

## After a change

1. If you changed the sheets, run `python3 01-sample-collection/make_sheets.py --pdf`. Tell the user that old completed sheets will not match a new layout.
2. Build the demo again. The commands are in [demo/README.md](../demo/README.md).
3. Run all tests:

   ```bash
   python3 -m unittest discover tests
   node tests/test_app.cjs
   ```

4. Open the demo app and look at it.
