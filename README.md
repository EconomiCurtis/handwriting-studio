# Handwriting Studio 

Make a digital copy of your handwriting style. Provide samples of your handwriting, and a model will then map them to a handwriting style, which you can tweak. Then type any text and get a SVG file that looks like you wrote it.

![The app shows typed text in the demo handwriting](docs/images/app-overview.png)

- The app is not a font. A font repeats the same letter shape. This app uses many real samples of each letter, so each letter is a little different.
- Output to a .svg file. 
- The SVG contains **centerline** paths of your "handwritten" text. Perfect for a pen plotter like AxiDraw. 
- This repo includes a webapp to help you customize your "handwritten" text, placing it on a custom size-&-shape page, adjusting pen-size, line-size, letter-size, handwriting style variations and variability. 

**Try it now:** download [the demo app](demo/handwriting-studio-demo.html) and double-click it. The demo handwriting is invented. No person wrote it.

Please send feedback. Create a [pull request](/pulls) or reach out to me ([GitHub](https://github.com/EconomiCurtis), [LinkedIn](https://www.linkedin.com/in/curtiskephart/), [Contact directly](https://forms.gle/LSnZgRYr5yHG3AhR8))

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
2. **Modeling**. A model groups samples with similar shapes. Each group represents a distinct form. Together, these forms capture your personal handwriting style.
3. **Form selection**. The more often you use a particular form, the more likely the app is to select it. You can adjust these in the webapp. 
4. **Letter generation**. The app blends similar samples to create a new letter (or letter combo, i.e., "form"), introducing natural-looking variation. The more varied your samples, the more varied the app’s output.
5. **Word assembly**. The app combines letters and multi-character combinations into words, introducing some randomness in how it squishes letters together to mimic natural handwriting. You can adjust the spacing and re-randomize individual words.

Read [How sampling works](docs/how-sampling-works.md) for the details.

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
5. Put the file in `my-handwriting/samples/handwriting/`.

Do only one sheet first. Do step 2 to check it. Then complete the other sheets.

Read the [sample collection guide](01-sample-collection/README.md). It also tells you how to collect cursive samples. Cursive is optional.

### Step 2. Build the model

Open a terminal in this folder. Check your samples:

```bash
python3 02-model/build_model.py my-handwriting/samples --check
```

The report must end with `RESULT: OK`. Then build the model:

```bash
python3 02-model/build_model.py my-handwriting/samples --out my-handwriting/handwriting-model.js --name "My handwriting"
```

On Windows, use `py` instead of `python3`. Read the [model guide](02-model/README.md) if you get an error.

### Step 3. Make and use the app

```bash
python3 03-app/build_app.py --model my-handwriting/handwriting-model.js --out my-handwriting/handwriting-studio.html
```

Double-click `my-handwriting/handwriting-studio.html`. Type your text. Change the size, the lines, and the page.

If you collected cursive samples, you can switch between **Handwriting** and **Cursive**. The app starts with handwriting. It never mixes the two styles.

If a letter looks wrong, correct it in the app. Read the [app guide](03-app/README.md). It explains each part of the app.

### Step 4. Export the SVG

1. Clear **Include writing boundary** if you use a plotter.
2. Click **Export SVG**.
3. If the text has more than one page, export each page.

See an [example SVG](demo/example-output.svg).

## Use an AI agent

This project has instructions for AI coding agents. They are short and exact, so a small, low-cost model can follow them.

1. Complete your sheets. An agent cannot do this step for you.
2. Open this folder in your agent.
3. Give the agent this text:

> Read AGENTS.md. Build my handwriting app from the sheets in my-handwriting/samples.

## Privacy

- Your samples, model, and app stay on your computer. The tools do not use a network.
- Git ignores the files in `my-handwriting/`. Keep all your handwriting sample files there.
- The model and the app contain your letter shapes. Do not share them if you want to keep them private.
- Use only your own handwriting, or handwriting that you have permission to use.

## Files

| Folder | Contents |
|---|---|
| [`01-sample-collection`](01-sample-collection) | Blank sheets and instructions |
| [`02-model`](02-model) | The tool that checks samples and builds the model |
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
