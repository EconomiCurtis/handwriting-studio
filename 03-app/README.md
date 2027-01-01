# Step 3. The app

The app changes typed text into handwriting. It is one HTML file. It does not need a server or a network. It does need at least one style file, based on your handwriting samples. 

## Make the app

```bash
python3 03-app/build_app.py --styles my-handwriting/styles --out my-handwriting/handwriting-studio.html
```

The app contains all the style files in the `styles` folder. Double-click the HTML file to open it.

Click **?** next to a control to read what it does.

## The parts of the app

![The app with numbers on its main parts](../docs/images/app-overview.png)

Parts 4 to 8 are in the left panel. Scroll down to see them.

### 1. Style

<img src="../docs/images/app-style.png" width="320" alt="The Style section"> <img src="../docs/images/app-cursive-page.png" width="420" alt="The same text in the demo cursive">

Select a style in the menu. Each style is one style file.

| Button | Function |
|---|---|
| Add style | Opens one or more style files, for example from a different person. The browser keeps them for this app file. |
| Save style file | Saves the selected style as a file that you can send. It includes your letter edits. |
| Remove this style | Removes a style that you added. You see this button only for added styles. |

- The full page uses one style. The app never mixes them.
- When you switch, your text and settings stay. The app draws the page again.
- **Undo** goes back to the style before.
- If you add a style with a name that is already in the menu, it replaces the first one.
- Cursive has no number or symbol sheets. The app draws these characters with the plain backup alphabet.
- The app does not join cursive letters yet (getting to it soon, hopefully).

### 2. Text

<img src="../docs/images/app-text.png" width="320" alt="The Text section">

Type or paste your text here. There is no limit. The app keeps your line breaks.

To select words, highlight them here and click **Select highlighted words**. You can also click words on the page.

### 3. Letter and line sizes

<img src="../docs/images/app-lines.png" width="320" alt="The Letter size and lines section"> <img src="../docs/images/app-lined-page.png" width="320" alt="Text on ruled lines">

| Control | Function |
|---|---|
| Letter size | The height of a small letter such as *x*, in millimeters |
| Distance between lines | The space from one baseline to the next baseline |
| First line from top | The position of the first printed line on your paper |
| Start from left | The position where the writing starts |

**To write on lined paper:**

1. Measure 10 lines on your paper. Divide the result by 10.
2. Select a ruled paper type, or select **Exact distance**.
3. Set **First line from top** and **Start from left**.

The blue and red lines are only a preview. The app does not export them.

### 4. Pen width

<img src="../docs/images/app-pen.png" width="320" alt="The Pen width section">

Set this to the width of your real pen. This control does not move the letters, but if you know your pen width and page size, it means the app offers a preview that's likely to be more accurate to what your pen-plotter prints out.

### 5. Writing area

<img src="../docs/images/app-area.png" width="320" alt="The Writing area section"> <img src="../docs/images/app-shape-page.png" width="420" alt="Text inside a five-sided shape">

| Control | Function |
|---|---|
| Page size | Sets a standard paper size |
| Boundary shape | Sets a rectangle, an ellipse, or a custom shape |
| Width and Height | Set the page size in millimeters |
| Margin | Sets the empty space at the edges |
| Shrink letters to fit one page | Makes the letters smaller if the text is too long |
| Customize rectangle points | Lets you drag corners and add points to make a shape |

If the text does not fit, the app continues on a new page.

### 6. Handwriting

<img src="../docs/images/app-handwriting.png" width="320" alt="The Handwriting section">

| Control | Function |
|---|---|
| Sample variety | How many of the style's samples the app uses. 100% uses all of them. Lower values make letters more alike. |
| Stroke variation | Bends the lines of each letter a little, so no two look exactly the same. It starts at 0%. Increase it until it looks correct to you. |
| Alternative forms | 0% uses only the most common form of each letter. 100% mixes the forms as often as they appear in the style's samples. |
| Lowercase height | Corrects small letters that are too tall or too short. (I appear to write very inconsistently. This control seemed to fix that issue and make the app's output look a little more realistic.) |
| Use letter combinations | Uses the 2, 3, and 4-letter combos in the style |

### 7. Spacing

<img src="../docs/images/app-spacing.png" width="320" alt="The Spacing section">

**Word spacing** changes the space between words. **Letter tracking** changes the space between letters. The letters do not touch.

### 8. Explore learned forms

<img src="../docs/images/app-forms.png" width="320" alt="The Explore learned forms section">

Select a letter or combo to see its forms. The app shows how often you used each form.

Click **Edit** to correct a form:

<img src="../docs/images/app-editor.png" width="640" alt="The letter editor">

1. Look at all versions at the bottom. Click the version with the problem.
2. To remove a piece of a line, click **Cut**. Point at the piece. It becomes red. Click it.
3. To change a shape, click **Move points**. Drag a dot.
4. Click **Save letter**.

**Restore original** removes your changes. Your samples do not change.

The browser keeps your edits for this style. Click **Save edits to file** to make a copy. If you build the style again with other samples, the old edits do not apply to it.

### 9. Page tools

<img src="../docs/images/app-page-tools.png" width="640" alt="The page tools, with selected and locked words">

| Button | Function |
|---|---|
| Rewrite selection | Writes the selected words again. Other words do not move. |
| Regenerate all | Writes all words again |
| Lock / unlock | Keeps the selected words. Regenerate all does not change them. |
| Clear selection | Removes the selection |

Selected words are green. Locked words are gold.

### 10. The page

The page shows the result at the correct proportions. Click a word to select it. Below the page, the app shows the number of words, the letter size, and the distance between lines.

### 11. Output

<img src="../docs/images/app-output.png" width="640" alt="The Output bar">

| Control | Function |
|---|---|
| Include writing boundary | Adds the page outline as a separate layer. Clear it if you use a plotter. |
| Undo and Redo | Go back or forward one step |
| Export SVG | Saves the page that you see |

## The SVG file

- The size is in millimeters.
- Each pen stroke is one open path with no fill.
- The strokes are in a layer with the name `Handwriting`.
- Each word is one group.

Do a test on one page before you plot a large job.

## Saved work

The browser saves your text, settings, and page. They come back when you open the app again. They belong to this app file, in this folder. If you move the file or change its name, the app starts with a new page. If you clear the browser data, you lose them. Export the pages that you want to keep.
