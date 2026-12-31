# Step 2. The model

The model is one file. It contains your letter shapes and how often you use each shape.

It is not a neural network. The tool measures your samples and puts similar shapes into groups. This takes a few seconds on a usual laptop.

## Requirements

- Python 3.9 or later
- No other packages
- No GPU and no network

To check your Python version, run `python3 --version`.

## Check the samples

```bash
python3 02-model/build_model.py my-handwriting/samples --check
```

The tool writes one line for each sheet. The last line is `RESULT: OK` or `RESULT: FAILED`.

## Build the model

```bash
python3 02-model/build_model.py my-handwriting/samples --out my-handwriting/handwriting-model.js --name "My handwriting"
```

The command reads the `handwriting` and `cursive` folders. One model file can contain both styles.

## Handwriting and cursive

The model keeps the two styles apart. Each style has its own samples, forms, and letter size.

- The sheet name sets the style. All `cursive-...` sheets are cursive. All other sheets are handwriting.
- The app uses one style at a time. It never uses a cursive letter in handwriting, or a handwriting letter in cursive.
- If a style does not have a character, the app uses the plain backup alphabet.
- Cursive is optional.

## Options

| Option | Result |
|---|---|
| `--check` | Prints the report. Does not write a model. |
| `--out FILE` | Writes the model to this file. |
| `--name TEXT` | Sets the name that the app shows. |
| `--keep-lead-ins` | Keeps the long first tail of cursive letters. Without this option, the app removes it. |

## Errors

| Message | Correction |
|---|---|
| `the file name has no sheet name` | Put the sheet name in the file name. It is at the bottom of the page. |
| `the page shape changed` | Export the full page. Do not crop it. |
| `the ink is filled shapes, not lines` | Use a pen tool that makes vector strokes. Write the sheet again. |
| `no pen strokes found` | Make sure that the handwriting layer is visible. Do not write in the `guides` layer. |
| `the ink goes too far out of the box` | This is a warning. The tool does not use that sample. |
| `No handwriting samples for: ...` or `No cursive samples for: ...` | This is a warning. The app uses a plain backup letter. |

## How the tool builds the model

1. It reads the pen strokes from each SVG file. It ignores the printed guides.
2. It uses the center of each stroke to find the correct box.
3. It puts handwriting and cursive samples into separate sets. It does the next steps one time for each set.
4. It changes all samples to one scale. The height of a small letter is 1.
5. It puts the same number of points on each matching stroke.
6. It compares the samples and puts similar shapes into groups. Each group is a form.
7. It counts the samples in each form.

Read [How sampling works](../docs/how-sampling-works.md) for a full example.
