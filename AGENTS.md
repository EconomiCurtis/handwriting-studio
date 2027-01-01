# Instructions for AI agents

Read this file first. Then read only the task file that you need. Do the steps in order. Do not skip the checks.

## Purpose

This project turns handwriting samples (SVG) into style files, and puts the styles into a one-file web app. The app exports centerline SVG.

## Select a task

| The user wants to | Read |
|---|---|
| Check completed sheets | [agents/1-check-samples.md](agents/1-check-samples.md) |
| Build or update the app with their handwriting | Do task 1, then [agents/2-build.md](agents/2-build.md) |
| Correct a problem | [agents/3-fix-problems.md](agents/3-fix-problems.md) |
| Change the code | [agents/4-change-code.md](agents/4-change-code.md) |
| Collect samples | Send them to [01-sample-collection/README.md](01-sample-collection/README.md). You cannot do this for them. |

## Rules

1. **Handwriting is private.** Do not upload, print, or copy the files in `my-handwriting/` to a different folder. Do not put them in a commit. Do not use `git add -f`.
2. Do not change the user's sample files. If a sample is bad, tell the user to write it again.
3. Do not invent samples to replace missing letters.
4. Do not use demo files as the user's handwriting.
5. Each folder in `my-handwriting/samples/` is one style, and the folder name is the style name. Do not mix handwriting and cursive in one folder. Do not rename a sheet.
6. Do not install packages. The tools use only standard Python.
7. Run all commands from the main folder of the project.
8. Use the last line that a tool prints as the result. `RESULT: OK` is a pass. Other results are a failure.
9. Do not read these files. They are very large: `*.style.json`, `*.html` in `demo/` and `my-handwriting/`, and all completed SVG sheets.

## Requirements

- Python 3.9 or later. Check with `python3 --version`. On Windows, use `py`.
- Node.js only for the app tests. Users do not need it.
- No network, no GPU, and no API key.

## Files

| Path | Function |
|---|---|
| `01-sample-collection/make_sheets.py` | Makes the blank sheets, `sheets.json`, and the PDFs |
| `01-sample-collection/sheets.json` | Position and label of each box |
| `02-model/build_model.py` | Checks samples. Builds the style files. |
| `03-app/src/` | Source of the app |
| `03-app/build_app.py` | Puts the app and the style files into one HTML file |
| `my-handwriting/samples/<style name>/` | Input: completed sheets for one style |
| `my-handwriting/styles/` | Output: one `.style.json` file for each style |
