# Handwriting Studio 

Make a digital copy of your handwriting style. Provide samples of your handwriting, and a model will then map them to a handwriting style, which you can tweak. Then type any text and get a SVG file that looks like you wrote it.

![The app shows typed text in the demo handwriting](docs/images/app-overview.png)

- The app is not a font. A font repeats the same letter shape. This app uses many real samples of each letter, so each letter is a little different.
- Output to a .svg file. 
- The SVG contains **centerline** paths of your "handwritten" text. Perfect for a pen plotter like AxiDraw. 
- This repo includes a webapp to help you customize your "handwritten" text, placing it on a custom size-&-shape page, adjusting pen-size, line-size, letter-size, handwriting style variations and variability. 

**Try it now:** open the [online demo](https://handwriting.economicurtis.com), or download [the demo app](demo/handwriting-studio-demo.html) and double-click it. The demo handwriting is invented. No person wrote it.

Please send feedback. Create a [pull request](https://github.com/EconomiCurtis/handwriting-studio/pulls) or reach out to me ([GitHub](https://github.com/EconomiCurtis), [LinkedIn](https://www.linkedin.com/in/curtiskephart/), [Contact directly](https://forms.gle/LSnZgRYr5yHG3AhR8))

## How it works

```mermaid
flowchart LR
    A["1. Collect samples<br/>Write on the sheets"] --> B["2. Build the model<br/>Find the shapes"]
    B --> C["3. Use the app<br/>Type, adjust, correct"]
    C --> D["4. Export<br/>Centerline SVG"]
    C -. "Letters are missing or bad" .-> A
```

![Samples become forms, forms become new letters, and letters become words](docs/images/how-sampling-works.svg)

1. **Sample collection**. You write each letter and multi-character combination many times.
2. **Modeling**. A model groups samples with similar shapes. Each group represents a distinct form. Together, these forms capture your personal handwriting style. The result is a style: one file you can use in the app, or send to someone else.
3. **Form selection**. The more often you use a particular form, the more likely the app is to select it. You can adjust these in the webapp. 
4. **Letter generation**. The app picks one of the samples of that form. You can also add stroke variation, which tweaks the lines a little so no two letters look exactly the same. The more varied the samples, the more varied the app's output.
5. **Word assembly**. The app combines letters and multi-character combinations into words, introducing some randomness in how it squishes letters together to mimic natural handwriting. You can adjust the spacing and re-randomize individual words.

### What is a handwriting style?

A style is one person's way of writing, saved as one file. It has three levels:

- **Sample**: one letter, written once.
- **Form**: a group of samples that look alike. If a person writes *y* in two ways, *y* has two forms.
- **Style**: all the forms of all the letters, symbols, and letter combos, and how often each form is used.

![Forms in the demo handwriting and the demo cursive](docs/images/what-is-a-style.svg)

The picture shows a small part of the two demo styles. In the demo handwriting, 7 of the 12 samples of *y* have one shape and 5 have a different shape. Thus *y* has two forms. In the demo cursive, each letter has one form.

Handwriting and cursive are always separate styles. You select a style in the **Style** menu of the app. You do not select a form. The app picks a form for each letter, and it picks your common forms more often. You can see all the forms in **Explore learned forms**.

### From samples to a style

`02-model/build_model.py` makes the style. It is not a neural network. It measures shapes and puts similar shapes into groups.

1. It reads the pen strokes from each sheet. The position of a stroke tells it which box, and thus which letter or combo, the stroke is for.
2. It changes all samples to one scale. The height of a small letter is 1, and the baseline is 0.
3. It puts the same number of points on matching strokes. Then it can compare two samples point by point.
4. It measures the average distance between the points of each two samples. Samples that are near each other go into the same form. Samples with a different number of strokes always go into different forms.
5. It counts the samples in each form, and finds the most typical one.
6. It writes one style file for each style. Combos such as *th* and *ing* get the same steps as single letters.

### From a style to text

The app (`03-app/src/studio.js`) does these steps for each word that you type:

1. **Divide the word.** It divides the word into letters and combos in the style. For example, *station* can become `st` + `at` + `ion`. The choice is random, but longer pieces are more likely.
2. **Pick a form.** For each piece, it picks a form at random. If 7 of 12 samples have form 1, it picks form 1 about 58% of the time.
3. **Pick a sample.** It picks one sample from that form at random.
4. **Change the strokes.** If **Stroke variation** is more than 0%, it bends the strokes a little. See below.
5. **Correct the height.** It makes very tall or very short small letters more usual.
6. **Put the pieces together.** It moves each piece to the left until it almost touches the piece before it.
7. **Put the words on the page.** It fills each line, and then starts a new line or a new page.
8. **Export.** It writes each stroke as an open centerline path in a SVG file.

### Stroke variation

In real handwriting, no two letters look exactly the same. But a style has a limited number of samples, so the same shapes repeat.

Stroke variation fixes this. It bends the lines of each letter a little, so letters based on the same sample look different.

The changes are not random noise. The app measures how the samples of a form differ from each other, and makes new changes of the same type. At 0%, it adds no variation. At 100%, two letters from one sample differ about as much as two real samples do.

![The same letter y at 0%, 50%, and 100% stroke variation](docs/images/stroke-variation.svg)

Read [How sampling works](docs/how-sampling-works.md) for more details.

## What you need

| Item | Requirement |
|---|---|
| Tablet and pen | A drawing tablet with a digital stylus (e.g. an iPad with an Apple Pencil) |
| Drawing app | A vector app that opens SVG or PDF files and exports SVG files |
| Computer | macOS, Windows, or Linux |
| Python | Version 3.9 or later. No other packages are necessary. |
| Browser | A current version of Chrome, Edge, Firefox, or Safari |

**Paper is not supported yet.** Sorry. While the sheets are US Letter sized, so you can print them, the model does not yet support reading a scan or a photo. Use a tablet and a pen. I'll hopefully have a new system for real-handwritten samples soon. 

You do not need a fancy GPU, or even an internet connection (besides downloading this and the requirements). If you run into errors that you struggle to diagnose, it helps to have at least a basic AI tool to help out. 


## Get started

You can do these steps yourself. You can also ask an AI agent to do steps 2 and 3. See [Use an AI agent](#use-an-ai-agent).

### Step 1. Collect samples

![A completed sample sheet](docs/images/sheet-completed.png)

1. Open the folder [`01-sample-collection/sheets`](01-sample-collection/sheets).
2. Open `handwriting/1-letters/letters-lower-1.svg` in your drawing app.
3. Write one letter in each box.
4. Export the full page as SVG.
5. Make a folder in `my-handwriting/samples/`. Its name is the name of your style, for example `My handwriting`.
6. Put the file in that folder.

Do only one sheet first. Do step 2 to check it. Then complete the other sheets.

Read the [sample collection guide](01-sample-collection/README.md). It also tells you how to collect cursive samples. Cursive is optional.

### Step 2. Build your style

Open a terminal in this folder. Check your samples:

```bash
python3 02-model/build_model.py my-handwriting/samples --check
```

The report must end with `RESULT: OK`. Then build the style files:

```bash
python3 02-model/build_model.py my-handwriting/samples --out my-handwriting/styles
```

This makes one file for each style, for example `my-handwriting/styles/My handwriting.style.json`.

On Windows, use `py` instead of `python3`. Read the [model guide](02-model/README.md) if you get an error.

### Step 3. Make and use the app

```bash
python3 03-app/build_app.py --styles my-handwriting/styles --out my-handwriting/handwriting-studio.html
```

Double-click `my-handwriting/handwriting-studio.html`. Type your text. Change the size, the lines, and the page.

The app contains all the styles in `my-handwriting/styles/`. Select one in the **Style** menu. A page uses one style only.

If a letter looks wrong, correct it in the app. Read the [app guide](03-app/README.md). It explains each part of the app.

### Step 4. Export the SVG

1. Clear **Include writing boundary** if you use a plotter.
2. Click **Export SVG**.
3. If the text has more than one page, export each page.

See an [example SVG](demo/example-output.svg).

## Share a style

A style file works like a font file. You can send it to a person, and that person can write with it.

**To send your style:** click **Save style file** in the app. Send the file `<style name>.style.json`. It includes the letters that you corrected in the app.

**To use a style from a different person**, do one of these:

- Click **Add style** in the app, and select the file. This also works in the [online demo](https://handwriting.economicurtis.com). The file stays in your browser. The app does not upload it.
- Put the file in `my-handwriting/styles/` and do step 3 again. The style is then part of your app file.

You can also send the full app, `handwriting-studio.html`. It contains all its styles.

A style file is not a TTF font. A font stores outlines. A style stores pen lines and many samples of each letter, so it works only in this app.

**Anyone with your style file can write in your handwriting.** Send it only to people that you trust.

## Use an AI agent

This project has instructions for AI coding agents. They are short and exact, so a small, low-cost model can follow them.

1. Complete your sheets. An agent cannot do this step for you.
2. Open this folder in your agent.
3. Give the agent this text:

> Read AGENTS.md. Build my handwriting app from the sheets in my-handwriting/samples.

## Privacy

- Your samples, style files, and app stay on your computer. The tools do not use a network.
- Git ignores the files in `my-handwriting/`. Keep all your handwriting sample files there.
- The style files and the app contain your letter shapes. Do not share them if you want to keep them private.
- Use only your own handwriting, or handwriting that you have permission to use.

## Files

| Folder | Contents |
|---|---|
| [`01-sample-collection`](01-sample-collection) | Blank sheets and instructions |
| [`02-model`](02-model) | The tool that checks samples and builds the style files |
| [`03-app`](03-app) | The app and its guide |
| [`agents`](agents) | Instructions for AI agents |
| [`demo`](demo) | Invented handwriting, demo app, and example SVG |
| [`docs`](docs) | Diagrams and details |
| [`my-handwriting`](my-handwriting) | Your private files |
| [`tests`](tests) | Tests for the tools |

## Limits

- The app does not join cursive letters yet.
- Cursive has only single letters. In cursive, the app draws numbers and symbols with the plain backup alphabet.
- The app has samples only for the characters on a US keyboard. It draws other characters with a plain backup alphabet.
- The model copies shape. It does not copy pen pressure or speed.
- While the sheets are US Letter sized, so you can print them, the model does not yet support reading a scan or a photo. Use a tablet and a pen. I'll hopefully have a new system for real-handwritten samples soon. 
