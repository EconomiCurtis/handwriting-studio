# Step 2. Build your style

This tool changes your samples into a **style**. A style contains your letter shapes and how often you use each shape. Each style is one file.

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

## Build the style files

```bash
python3 02-model/build_model.py my-handwriting/samples --out my-handwriting/styles
```

Each folder in `samples` becomes one style file with the same name:

| Your samples | Style file |
|---|---|
| `samples/My handwriting/` | `styles/My handwriting.style.json` |
| `samples/My cursive/` | `styles/My cursive.style.json` |

To change the name of a style, change the name of its samples folder. Build again. Then delete the old style file.

## Handwriting and cursive

- Each style has handwriting sheets or cursive sheets, never both.
- Each style has its own samples, forms, and letter size. The app never mixes styles.
- If a style does not have a character, the app uses the plain backup alphabet.
- Cursive is optional.

## What is in a style file

The file is JSON text. You can open it in a text editor, but it is large.

| Part | Contents |
|---|---|
| `name` | The name in the **Style** menu |
| `kind` | `handwriting` or `cursive` |
| `id` | A code that changes when the letter shapes change |
| `counts` | The number of samples for each letter and combo |
| `glyphs` | For each letter and combo: its forms. For each form: its samples, as lists of points. |

Read [Share a style](../README.md#share-a-style) to send a style to a different person.

## Options

| Option | Result |
|---|---|
| `--check` | Prints the report. Does not write files. |
| `--out FOLDER` | Writes the style files to this folder. |
| `--keep-lead-ins` | Keeps the long first tail of cursive letters. Without this option, the app removes it. |

## Errors

| Message | Correction |
|---|---|
| `the file name has no sheet name` | Put the sheet name in the file name. It is at the bottom of the page. |
| `the page shape changed` | Export the full page. Do not crop it. |
| `the ink is filled shapes, not lines` | Use a pen tool that makes vector strokes. Write the sheet again. |
| `no pen strokes found` | Make sure that the handwriting layer is visible. Do not write in the `guides` layer. |
| `the ink goes too far out of the box` | This is a warning. The tool does not use that sample. |
| `put this file in a folder` | Make a folder with the name of your style. Put the sheet in it. |
| `has handwriting sheets and cursive sheets` | Put the cursive sheets in a different folder. |
| `no samples for: ...` | This is a warning. The app uses a plain backup letter. |

## How the tool builds a style

1. It reads the pen strokes from each SVG file. It ignores the printed guides.
2. It uses the center of each stroke to find the correct box.
3. It does the next steps one time for each style.
4. It changes all samples to one scale. The height of a small letter is 1.
5. It puts the same number of points on each matching stroke.
6. It compares the samples and puts similar shapes into groups. Each group is a form.
7. It counts the samples in each form.

Read [How sampling works](../docs/how-sampling-works.md) for a full example.
