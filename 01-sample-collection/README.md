# Step 1. Sample collection

You will write letters on blank sheets with a tablet and a pen. The model will learn from these samples.

## Before you start

You need a tablet, a pen, and a vector drawing app. The app must open SVG or PDF files, and it must export SVG files.

Set up your pen tool:

| Setting | Value |
|---|---|
| Tool | Pen or pencil that makes **vector strokes** |
| Color | Black |
| Fill | None |
| Width | Thin and constant, 1 to 2 pt |
| Pressure | Off |
| Smoothing | Low |

Do not use a brush that makes filled shapes. The model needs lines, not shapes.

## Name your style

Each style has its own folder in `my-handwriting/samples/`. **The folder name is the name of your style.** You see this name in the app, and the style file gets the same name.

1. Make a folder in `my-handwriting/samples/`. Examples: `My handwriting`, `Anna print`, `Anna cursive`.
2. Put all the sheets for that style in the folder.

Use a different folder for each style:

```text
my-handwriting/samples/
  Anna print/          handwriting sheets
  Anna cursive/        cursive sheets
```

Do not put handwriting sheets and cursive sheets in the same folder.

## The sheets

Each sheet is one page, 8.5 x 11 inches. Each page is one SVG file. Each folder also has one PDF with all its pages.

| Folder | Pages | Contents | Boxes for each item |
|---|---|---|---|
| [`handwriting/1-letters`](sheets/handwriting/1-letters) | 10 | All letters, numbers, and keyboard symbols | 12 |
| [`handwriting/2-letter-combos`](sheets/handwriting/2-letter-combos) | 4 | Common pairs, such as *th* and *in* | 8 |
| [`handwriting/3-letter-combos`](sheets/handwriting/3-letter-combos) | 3 | Common groups, such as *ing* and *the* | 6 |
| [`handwriting/4-letter-combos`](sheets/handwriting/4-letter-combos) | 2 | Common groups, such as *tion* and *ings* | 5 |
| [`cursive`](sheets/cursive) | 6 | Single cursive letters | 8 |

Start with `1-letters`. The combos are optional, but they make words look more natural.

**Use the SVG files if you can.** Use a PDF only if your app cannot open the SVG. You must export SVG in both cases.

## The lines in each box

| Line | Color | Use |
|---|---|---|
| Top line | Gray | The top of tall letters (b, d, l) and capital letters |
| Midline | Orange | The top of small letters (a, c, e) |
| Baseline | Blue | The bottom of most letters |

Letters such as g, p, and y go below the baseline.

Each sheet has an instruction panel:

| Color | Meaning |
|---|---|
| Green: **Do this** | Correct samples |
| Yellow: **Risky** | Small letters, or letters that are not on the baseline |
| Red: **Do not do this** | Samples that the model cannot use correctly |

**About risky samples:** change the usual position or size only if it is always part of the style that you want to copy. For example, some styles have very small letters. If only a few samples are different, the app can make uneven words.

## Do the handwriting sheets

1. Open one sheet in your drawing app.
2. Lock the `guides` layer if you can.
3. Write in the `handwriting` layer. If you do not see this layer, make a new layer.
4. Write the item one time in each box.
5. Write as you usually write. If you write a letter in two ways, use both ways.
6. Keep all ink inside the box. Undo a mistake and write the letter again.
7. Export the **full page** as SVG. Do not crop it.
8. Keep the sheet name in the file name. Example: `letters-lower-1.svg`.
9. Put the file in the folder of your style, for example `my-handwriting/samples/My handwriting/`.

**Check your first sheet before you do more.** Run this command in the main folder:

```bash
python3 02-model/build_model.py my-handwriting/samples --check
```

### Add more samples

You can do a sheet again. Add `-r2` to the file name. Example: `letters-lower-1-r2.svg`. The model uses both files.

More samples give more variation. Write them on different days for the best result.

## Do the cursive sheets

![A blank cursive sheet](../docs/images/sheet-cursive.png)

In cursive, small lines connect the letters. These lines are the **tails**. People write tails in different ways. This diagram shows three ways:

![Three ways to write cursive samples: short tails, long tails, and no tails](../docs/images/cursive-ways.svg)

**Use way A, short tails.** Use the same way for all sheets.

### Where the tails go

Most letters stop near the baseline. The letters **b, o, v, and w** stop near the midline.

![A low join after the letter a, and a high join after the letter o](../docs/images/cursive-joins.svg)

The small letter sheets have marks in each box:

- The **blue mark** on the left shows the height where the first tail starts.
- The **orange mark** on the right shows the height where the last tail stops.

The marks show only the height. A short tail does not touch the side of the box.

### Steps

1. Open `sheets/cursive/cursive-lower-1.svg`.
2. Start at the height of the blue mark.
3. Write the tail, the letter, and the last tail. Do not lift the pen, but add dots and crosses after.
4. Stop at the height of the orange mark.
5. Do the capital letter sheets. Write each capital letter in your usual cursive style.
6. Export each full page as SVG.
7. Put the files in their own folder, for example `my-handwriting/samples/My cursive/`.

Do not write cursive combos now. The project does not have sheets for them yet.

> **Do not write cursive on the handwriting sheets.** The tool uses the sheet name to know if the samples are handwriting or cursive. The app never mixes styles.

## Change the sheets

You can change the characters and combos in [`make_sheets.py`](make_sheets.py). Then run it. Do not change the sheets after you start to write on them.
